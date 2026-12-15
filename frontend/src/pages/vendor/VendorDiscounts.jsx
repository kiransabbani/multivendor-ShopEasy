import React, { useCallback, useEffect, useState } from 'react';
import { Tag } from 'lucide-react';
import { productsAPI } from '../../services/api';
import { formatCurrency, getProductImageUrl, handleImageError } from '../../utils/helpers';
import { getDiscountedPrice, hasProductDiscount } from '../../utils/productPricing';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import toast from 'react-hot-toast';

const VendorDiscounts = () => {
  const [products, setProducts] = useState([]);
  const [discountValues, setDiscountValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingProductId, setSavingProductId] = useState(null);
  const [loadError, setLoadError] = useState('');

  const fetchProducts = useCallback(async () => {
    setLoadError('');
    try {
      const response = await productsAPI.getVendorProducts();
      const list = response.data?.data || [];
      setProducts(list);
      setDiscountValues(Object.fromEntries(
        list.map(product => [product._id, String(product.discount || 0)])
      ));
    } catch (error) {
      const message = error.response?.data?.message || error.response?.data?.error || 'Failed to load your products';
      setLoadError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const saveDiscount = async (product) => {
    const rawDiscount = discountValues[product._id];
    const discount = Number(rawDiscount);
    if (rawDiscount === '' || !Number.isFinite(discount) || discount < 0 || discount > 100) {
      toast.error('Enter a discount from 0 to 100 percent');
      return;
    }

    setSavingProductId(product._id);
    try {
      const response = await productsAPI.update(product._id, { discount });
      const savedProduct = response.data?.data;
      if (!savedProduct?._id) throw new Error('The server did not return the updated product.');
      setProducts(current => current.map(item => item._id === savedProduct._id ? savedProduct : item));
      setDiscountValues(current => ({ ...current, [savedProduct._id]: String(savedProduct.discount || 0) }));
      toast.success(discount ? 'Product discount updated' : 'Product discount removed');
    } catch (error) {
      toast.error(error.response?.data?.message || error.response?.data?.error || error.message || 'Failed to update discount');
    } finally {
      setSavingProductId(null);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Product Discounts</h1>
        <p className="text-sm text-gray-500 mt-1">
          Set a percentage discount for your products. Customers will see the reduced price and an OFF badge.
        </p>
      </div>

      {loadError ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p>{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              fetchProducts();
            }}
            className="mt-3 font-semibold underline"
          >
            Try again
          </button>
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          icon={Tag}
          title="No products to discount"
          description="Add products to your catalog before creating discounts."
        />
      ) : (
        <div className="space-y-4">
          {products.map(product => {
            const discounted = hasProductDiscount(product);
            return (
              <article key={product._id} className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6 flex flex-col md:flex-row md:items-center gap-4">
                <img
                  src={getProductImageUrl(product)}
                  alt={product.name}
                  onError={handleImageError}
                  className="w-20 h-20 rounded-xl object-cover border border-gray-100"
                />
                <div className="flex-1 min-w-0">
                  <h2 className="font-semibold text-gray-900 truncate">{product.name}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className={discounted ? 'text-gray-500 line-through' : 'font-semibold text-gray-900'}>
                      {formatCurrency(product.price)}
                    </span>
                    {discounted && (
                      <>
                        <span className="font-bold text-emerald-700">{formatCurrency(getDiscountedPrice(product))}</span>
                        <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-red-600">
                          {product.discount}% OFF
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                  <label className="text-xs font-medium text-gray-600">
                    Discount (%)
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={discountValues[product._id] ?? '0'}
                      onChange={event => setDiscountValues(current => ({
                        ...current,
                        [product._id]: event.target.value
                      }))}
                      className="mt-1 block w-full sm:w-28 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => saveDiscount(product)}
                    disabled={savingProductId === product._id}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {savingProductId === product._id ? 'Saving...' : 'Save Discount'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default VendorDiscounts;
