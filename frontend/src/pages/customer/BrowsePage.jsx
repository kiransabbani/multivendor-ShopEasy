import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductCard from '../../components/product/ProductCard';
import ProductGrid from '../../components/product/ProductGrid';
import { productsAPI, categoriesAPI } from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { Filter, X } from 'lucide-react';

const BrowsePage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Filters state
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || '');
  const [priceRange, setPriceRange] = useState({ min: 0, max: 100000 });
  const [selectedRating, setSelectedRating] = useState(0);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'recommended');

  const searchQuery = searchParams.get('search') || '';

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await categoriesAPI.getAll();
        setCategories(Array.isArray(res.data?.data) ? res.data.data : []);
      } catch (error) {
        // Fallback categories
        setCategories([
          { _id: '1', name: 'Electronics', slug: 'electronics' },
          { _id: '2', name: 'Fashion', slug: 'fashion' },
          { _id: '3', name: 'Home & Garden', slug: 'home' },
          { _id: '4', name: 'Beauty', slug: 'beauty' }
        ]);
      }
    };
    fetchCategories();
  }, []);

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      try {
        const params = {
          search: searchQuery,
          category: selectedCategory,
          minPrice: priceRange.min,
          maxPrice: priceRange.max,
          rating: selectedRating,
          ...(inStockOnly ? { inStock: true } : {}),
          sortBy,
          minRating: selectedRating
        };
        const res = await productsAPI.getAll(params);
        setProducts(Array.isArray(res.data?.data) ? res.data.data : []);
      } catch (error) {
        setProducts([]);
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, [searchQuery, selectedCategory, priceRange, selectedRating, inStockOnly, sortBy]);

  const handleCategoryChange = (slug) => {
    setSelectedCategory(selectedCategory === slug ? '' : slug);
    if (selectedCategory === slug) {
      searchParams.delete('category');
    } else {
      searchParams.set('category', slug);
    }
    setSearchParams(searchParams);
  };

  const FilterSidebar = () => (
    <div className="space-y-8">
      <div>
        <h3 className="font-bold text-gray-900 mb-4">Categories</h3>
        <div className="space-y-2">
          {categories.map(cat => (
            <label key={cat._id} className="flex items-center">
              <input 
                type="checkbox" 
                checked={selectedCategory === cat.slug}
                onChange={() => handleCategoryChange(cat.slug)}
                className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4"
              />
              <span className="ml-2 text-gray-700">{cat.name}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <h3 className="font-bold text-gray-900 mb-4">Price Range</h3>
        <div className="flex items-center space-x-2">
          <input 
            type="number" 
            value={priceRange.min}
            onChange={(e) => setPriceRange({...priceRange, min: e.target.value})}
            className="w-full border border-gray-300 rounded px-2 py-1"
            placeholder="Min"
          />
          <span className="text-gray-500">-</span>
          <input 
            type="number" 
            value={priceRange.max}
            onChange={(e) => setPriceRange({...priceRange, max: e.target.value})}
            className="w-full border border-gray-300 rounded px-2 py-1"
            placeholder="Max"
          />
        </div>
      </div>

      <div>
        <h3 className="font-bold text-gray-900 mb-4">Rating</h3>
        <div className="space-y-2">
          {[4, 3, 2, 1].map(rating => (
            <label key={rating} className="flex items-center">
              <input 
                type="radio" 
                name="rating"
                checked={selectedRating === rating}
                onChange={() => setSelectedRating(rating)}
                className="text-blue-600 focus:ring-blue-500 h-4 w-4"
              />
              <span className="ml-2 text-gray-700">{rating}+ Stars</span>
            </label>
          ))}
          <label className="flex items-center">
            <input 
              type="radio" 
              name="rating"
              checked={selectedRating === 0}
              onChange={() => setSelectedRating(0)}
              className="text-blue-600 focus:ring-blue-500 h-4 w-4"
            />
            <span className="ml-2 text-gray-700">Any Rating</span>
          </label>
        </div>
      </div>

      <div>
        <h3 className="font-bold text-gray-900 mb-4">Availability</h3>
        <label className="flex items-center">
          <input 
            type="checkbox" 
            checked={inStockOnly}
            onChange={() => setInStockOnly(!inStockOnly)}
            className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4"
          />
          <span className="ml-2 text-gray-700">In Stock Only</span>
        </label>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {searchQuery && (
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Search results for &quot;{searchQuery}&quot;</h1>
          <p className="text-gray-500">{products.length} items found</p>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Desktop Sidebar */}
        <div className="hidden lg:block w-64 flex-shrink-0">
          <FilterSidebar />
        </div>

        {/* Mobile Filter Button */}
        <div className="lg:hidden flex justify-between items-center mb-4">
          <button 
            onClick={() => setShowMobileFilters(true)}
            className="flex items-center bg-white border border-gray-300 px-4 py-2 rounded-lg"
          >
            <Filter className="w-5 h-5 mr-2" />
            Filters
          </button>
          
          {/* Mobile Sort */}
          <select 
            value={sortBy} 
            onChange={(e) => setSortBy(e.target.value)}
            className="border border-gray-300 rounded-lg px-4 py-2 bg-white"
          >
            <option value="recommended">Recommended</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="newest">Newest Arrivals</option>
          </select>
        </div>

        {/* Mobile Filters Drawer */}
        {showMobileFilters && (
          <div className="fixed inset-0 z-50 flex">
            <div className="fixed inset-0 bg-black bg-opacity-25" onClick={() => setShowMobileFilters(false)}></div>
            <div className="relative flex-1 flex flex-col max-w-xs w-full bg-white shadow-xl h-full overflow-y-auto">
              <div className="flex items-center justify-between px-4 py-4 border-b">
                <h2 className="text-lg font-bold">Filters</h2>
                <button onClick={() => setShowMobileFilters(false)} className="text-gray-500 hover:text-gray-700">
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="p-4">
                <FilterSidebar />
              </div>
              <div className="mt-auto p-4 border-t">
                <button 
                  onClick={() => setShowMobileFilters(false)}
                  className="w-full bg-blue-600 text-white py-3 rounded-lg font-bold"
                >
                  Apply Filters
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="flex-1">
          {/* Desktop Top Bar */}
          <div className="hidden lg:flex justify-between items-center bg-white p-4 rounded-xl border border-gray-100 shadow-sm mb-6">
            <span className="text-gray-600">Showing {products.length} products</span>
            <div className="flex items-center">
              <span className="mr-3 text-gray-600">Sort by:</span>
              <select 
                value={sortBy} 
                onChange={(e) => setSortBy(e.target.value)}
                className="border-none bg-gray-50 rounded-lg px-4 py-2 font-medium focus:ring-0"
              >
                <option value="recommended">Recommended</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="newest">Newest Arrivals</option>
                <option value="rating">Top Rated</option>
              </select>
            </div>
          </div>

          {loading ? (
            <LoadingSpinner />
          ) : products.length > 0 ? (
            <ProductGrid>
              {products.map(product => (
                <ProductCard key={product._id} product={product} />
              ))}
            </ProductGrid>
          ) : (
            <div className="text-center py-20 bg-white rounded-xl border border-gray-100">
              <div className="text-gray-400 mb-4 flex justify-center">
                <Filter className="w-16 h-16" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">No products found</h3>
              <p className="text-gray-500">Try adjusting your filters or search query.</p>
              <button 
                onClick={() => {
                  setSelectedCategory('');
                  setPriceRange({ min: 0, max: 100000 });
                  setSelectedRating(0);
                  setInStockOnly(false);
                }}
                className="mt-6 text-blue-600 font-medium hover:underline"
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BrowsePage;
