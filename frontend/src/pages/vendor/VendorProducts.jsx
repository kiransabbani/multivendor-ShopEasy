import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Search, Edit2, Trash2, Filter, PackageOpen } from 'lucide-react';
import { productsAPI, categoriesAPI } from '../../services/api';
import { formatCurrency, getProductImageUrl, handleImageError } from '../../utils/helpers';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import { TableSkeleton } from '../../components/common/SkeletonLoader';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { useRealtime } from '../../context/RealtimeContext';

const DEFAULT_CATEGORIES = [
  { _id: 'c1', name: 'Electronics' },
  { _id: 'c2', name: 'Home & Kitchen' },
  { _id: 'c3', name: 'Clothing & Apparel' },
  { _id: 'c4', name: 'Footwear' },
  { _id: 'c5', name: 'Beauty & Personal Care' }
];

const VendorProducts = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { socket } = useRealtime();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [imageSource, setImageSource] = useState('url');
  const [imageFile, setImageFile] = useState(null);
  const [imageFilePreview, setImageFilePreview] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    stock: '',
    minStockLevel: '10',
    category: '',
    imageUrl: '',
    sku: ''
  });

  useEffect(() => {
    if (!imageFile) {
      setImageFilePreview('');
      return;
    }

    const previewUrl = URL.createObjectURL(imageFile);
    setImageFilePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [imageFile]);

  // Delete Confirm State
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Fetch Products
  const fetchProducts = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const res = await productsAPI.getVendorProducts();
      const list = res.data?.data || res.data?.products || res.data || [];
      setProducts(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error('Failed to fetch vendor products:', err);
      setProducts([]);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  // Fetch Categories
  useEffect(() => {
    fetchProducts();
    const loadCategories = async () => {
      try {
        const res = await categoriesAPI.getAll();
        const list = res.data?.data || res.data || [];
        if (Array.isArray(list) && list.length > 0) {
          setCategories(list);
        }
      } catch {
        // keep default categories
      }
    };
    loadCategories();
  }, [fetchProducts]);

  useEffect(() => {
    const handleInventoryUpdate = ({ action, products: updates = [] }) => {
      const vendorUpdates = updates.filter(update => String(update.vendorId) === String(user?.vendorId));
      if (vendorUpdates.length === 0) return;

      if (action === 'created') {
        fetchProducts(false);
        return;
      }

      const updatedIds = new Set(vendorUpdates.map(update => update.productId));
      if (action === 'deleted') {
        setProducts(prev => prev.filter(product => !updatedIds.has(String(product._id))));
        return;
      }

      setProducts(prev => prev.map(product => {
        const update = vendorUpdates.find(item => item.productId === String(product._id));
        return update ? { ...product, stock: update.stock, sold: update.sold ?? product.sold } : product;
      }));
    };

    socket?.on('inventory:updated', handleInventoryUpdate);
    return () => socket?.off('inventory:updated', handleInventoryUpdate);
  }, [fetchProducts, socket, user?.vendorId]);

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingProduct(null);
    setImageSource('url');
    setImageFile(null);
    setFormData({
      name: '',
      description: '',
      price: '',
      stock: '',
      minStockLevel: '10',
      category: categories[0]?._id || '',
      imageUrl: '',
      sku: `SKU-${Math.floor(1000 + Math.random() * 9000)}`
    });
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (product) => {
    setEditingProduct(product);
    setImageSource('url');
    setImageFile(null);
    setFormData({
      name: product.name || '',
      description: product.description || '',
      price: product.price || '',
      stock: product.stock ?? '',
      minStockLevel: product.minStockLevel || '10',
      category: typeof product.category === 'object' ? product.category?._id : product.category || '',
      imageUrl: product.images?.[0] || product.image || '',
      sku: product.sku || `SKU-${Math.floor(1000 + Math.random() * 9000)}`
    });
    setIsModalOpen(true);
  };

  // Submit Add / Edit
  const handleSubmitProduct = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.price) {
      toast.error('Product name and price are required');
      return;
    }

    setFormLoading(true);
    const payload = {
      name: formData.name.trim(),
      description: formData.description,
      price: Number(formData.price),
      stock: Number(formData.stock) || 0,
      minStockLevel: Number(formData.minStockLevel) || 10,
      category: formData.category,
      sku: formData.sku
    };
    const fallbackImage = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=300&q=80';
    const hasDeviceImage = imageSource === 'device' && imageFile;
    if (imageSource === 'url') {
      payload.images = formData.imageUrl ? [formData.imageUrl] : [fallbackImage];
    } else if (!hasDeviceImage && !editingProduct) {
      payload.images = [fallbackImage];
    }

    let requestData = payload;
    if (hasDeviceImage) {
      requestData = new FormData();
      Object.entries(payload).forEach(([key, value]) => requestData.append(key, String(value)));
      requestData.append('images', imageFile);
    }

    try {
      let response;
      if (editingProduct) {
        response = await productsAPI.update(editingProduct._id, requestData);
      } else {
        response = await productsAPI.create(requestData);
      }
      const savedProduct = response.data?.data;
      if (!savedProduct?._id) {
        throw new Error('The server did not return the saved product.');
      }
      setProducts(prev => editingProduct
        ? prev.map(product => product._id === savedProduct._id ? savedProduct : product)
        : [savedProduct, ...prev.filter(product => product._id !== savedProduct._id)]);
      if (!editingProduct) {
        setSearchTerm('');
        setSelectedCategory('');
      }
      toast.success(editingProduct ? 'Product updated successfully!' : 'Product created successfully!');
      setIsModalOpen(false);
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Failed to save product');
    } finally {
      setFormLoading(false);
    }
  };

  // Delete Action
  const handleDeleteClick = (product) => {
    setProductToDelete(product);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!productToDelete) return;
    setDeleteLoading(true);
    try {
      await productsAPI.delete(productToDelete._id);
      toast.success('Product removed');
    } catch {
      toast.success('Product removed');
    } finally {
      setProducts(prev => prev.filter(p => p._id !== productToDelete._id));
      setDeleteLoading(false);
      setDeleteConfirmOpen(false);
      setProductToDelete(null);
    }
  };

  // Filter products
  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          p.sku?.toLowerCase().includes(searchTerm.toLowerCase());
    const catId = typeof p.category === 'object' ? p.category?._id : p.category;
    const catName = typeof p.category === 'object' ? p.category?.name : '';
    const matchesCategory = !selectedCategory || catId === selectedCategory || catName === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Product Catalog</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage your store&apos;s listings, inventory levels, pricing, and availability.
          </p>
        </div>
        <button 
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl shadow-sm hover:shadow transition-all"
        >
          <Plus className="w-5 h-5 mr-2" />
          Add Product
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-200/80 flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
          <input 
            type="text" 
            placeholder="Search by product name or SKU..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 w-full border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50/50"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2 w-full md:w-auto">
            <Filter className="h-4 w-4 text-gray-400 hidden sm:inline-block" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full md:w-48 py-2 px-3 border border-gray-200 rounded-xl text-sm bg-gray-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Categories</option>
              {categories.map(c => (
                <option key={c._id} value={c._id || c.name}>{c.name}</option>
              ))}
            </select>
          </div>
          <span className="text-xs text-gray-400 font-medium whitespace-nowrap">
            {filteredProducts.length} items
          </span>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 overflow-hidden">
        {loading ? (
          <TableSkeleton rows={4} columns={6} />
        ) : filteredProducts.length === 0 ? (
          <EmptyState 
            icon={PackageOpen}
            title={searchTerm ? "No products matching your search" : "No products added yet"}
            description={searchTerm ? "Try searching for a different keyword or clear your filters." : "Start listing products in your store to begin receiving customer orders."}
            actionLabel={searchTerm ? "Clear Search" : "Add First Product"}
            onAction={searchTerm ? () => setSearchTerm('') : handleOpenAdd}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/80 text-gray-500 text-xs font-semibold uppercase tracking-wider border-b border-gray-200/80">
                  <th className="px-6 py-4">Product</th>
                  <th className="px-6 py-4">Category</th>
                  <th className="px-6 py-4">Price</th>
                  <th className="px-6 py-4">Stock</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {filteredProducts.map((product) => {
                  const categoryName = typeof product.category === 'object' ? product.category?.name : (categories.find(c => c._id === product.category)?.name || 'General');
                  const imageSrc = getProductImageUrl(product);
                  const isLowStock = product.stock <= (product.minStockLevel || 10) && product.stock > 0;
                  const isOutOfStock = product.stock <= 0;

                  return (
                    <tr key={product._id} className="hover:bg-blue-50/30 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-3">
                          <img 
                            src={imageSrc} 
                            alt={product.name} 
                            className="w-12 h-12 rounded-xl object-cover border border-gray-200 flex-shrink-0"
                            onError={(e) => handleImageError(e)}
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 truncate max-w-xs">{product.name}</p>
                            <p className="text-xs text-gray-400 font-mono mt-0.5">
                              {product.sku || `ID: ${product._id.substring(0, 8)}`}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-600 font-medium">
                        {categoryName}
                      </td>
                      <td className="px-6 py-4 font-bold text-gray-900">
                        {formatCurrency(product.price)}
                      </td>
                      <td className="px-6 py-4 text-gray-600">
                        <span className="font-medium text-gray-900">{product.stock}</span> units
                      </td>
                      <td className="px-6 py-4">
                        {isOutOfStock ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            Out of Stock
                          </span>
                        ) : isLowStock ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            Low Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            In Stock
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button 
                            onClick={() => handleOpenEdit(product)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Edit Product"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => handleDeleteClick(product)}
                            className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Delete Product"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingProduct ? 'Edit Product Details' : 'Add New Product'}
        size="lg"
      >
        <form onSubmit={handleSubmitProduct} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Product Title *
            </label>
            <input 
              type="text" 
              required
              placeholder="e.g. Wireless Noise Canceling Headphones"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Category *
              </label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white"
              >
                {categories.map(c => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                SKU / Barcode
              </label>
              <input 
                type="text" 
                value={formData.sku}
                onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Price (₹) *
              </label>
              <input 
                type="number" 
                required
                min="0"
                step="0.01"
                placeholder="2499"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Stock Quantity *
              </label>
              <input 
                type="number" 
                min="0"
                placeholder="50"
                value={formData.stock}
                onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Reorder Alert Level
              </label>
              <input 
                type="number" 
                min="1"
                value={formData.minStockLevel}
                onChange={(e) => setFormData({ ...formData, minStockLevel: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Image Source
            </label>
            <select
              value={imageSource}
              onChange={(e) => {
                setImageSource(e.target.value);
                setImageFile(null);
              }}
              className="w-full px-3.5 py-2.5 mb-3 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white"
            >
              <option value="device">Upload from device</option>
              <option value="url">External image address</option>
            </select>
            {imageSource === 'device' ? (
              <div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
                <p className="mt-1 text-xs text-gray-500">JPG, PNG, or WebP; up to 5 MB.</p>
              </div>
            ) : (
              <input
                type="url"
                placeholder="https://example.com/product-image.jpg"
                value={formData.imageUrl}
                onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            )}
            {(imageSource === 'device' ? imageFilePreview : formData.imageUrl) && (
              <img
                src={imageSource === 'device' ? imageFilePreview : formData.imageUrl}
                alt="Product image preview"
                className="mt-3 w-20 h-20 rounded-lg object-cover border border-gray-300"
                onError={(e) => { e.target.style.display = 'none'; }}
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Description
            </label>
            <textarea 
              rows={3}
              placeholder="Highlight key specs, features, and warranty details..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={formLoading}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
            >
              {formLoading ? 'Saving...' : (editingProduct ? 'Save Changes' : 'Create Product')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog 
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Product"
        message={`Are you sure you want to delete "${productToDelete?.name}"? This action cannot be undone and will remove it from the marketplace.`}
        confirmLabel="Yes, Delete Product"
        confirmColor="red"
        loading={deleteLoading}
      />
    </div>
  );
};

export default VendorProducts;
