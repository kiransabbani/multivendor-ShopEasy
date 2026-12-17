import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductCard from '../../components/product/ProductCard';
import ProductGrid from '../../components/product/ProductGrid';
import { productsAPI, categoriesAPI, usersAPI } from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { Filter, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { useRealtime } from '../../context/RealtimeContext';

const DEFAULT_BROWSE_PREFERENCES = {
  category: '',
  minPrice: '0',
  maxPrice: '100000',
  rating: 0,
  inStockOnly: false,
  sortBy: 'recommended'
};

const CATEGORY_ALIASES = {
  fashion: ['clothing'],
  clothing: ['fashion'],
  home: ['home-&-living', 'home-living', 'home-and-garden'],
  'home-&-garden': ['home-&-living', 'home-living', 'home'],
  'home-and-garden': ['home-&-living', 'home-living', 'home'],
  'beauty-&-health': ['beauty']
};

const resolveCategorySlug = (category, availableCategories) => {
  if (!category) return '';

  const candidates = [category, ...(CATEGORY_ALIASES[category.toLowerCase()] || [])];
  const match = availableCategories.find(({ slug, name }) =>
    candidates.some(candidate =>
      candidate.toLowerCase() === slug?.toLowerCase() ||
      candidate.toLowerCase() === name?.toLowerCase()
    )
  );
  return match?.slug || category;
};

const BrowsePage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, loading: authLoading, isAuthenticated } = useAuth();
  const { socket } = useRealtime();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoriesReady, setCategoriesReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [catalogVersion, setCatalogVersion] = useState(0);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [preferencesReady, setPreferencesReady] = useState(false);
  const initialUrlPreferences = useRef({
    category: searchParams.get('category') || '',
    sortBy: searchParams.get('sort') || ''
  });
  const lastSavedPreferences = useRef(null);

  // Filters state
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || '');
  const [priceRange, setPriceRange] = useState({
    min: DEFAULT_BROWSE_PREFERENCES.minPrice,
    max: DEFAULT_BROWSE_PREFERENCES.maxPrice
  });
  const [selectedRating, setSelectedRating] = useState(0);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'recommended');

  const searchQuery = searchParams.get('search') || '';
  const urlCategory = searchParams.get('category') || '';
  const activeCategory = urlCategory || selectedCategory;
  const categoryFilter = searchQuery && !urlCategory
    ? ''
    : resolveCategorySlug(activeCategory, categories);

  useEffect(() => {
    if (urlCategory !== selectedCategory) setSelectedCategory(urlCategory);
  }, [urlCategory, selectedCategory]);

  useEffect(() => {
    if (authLoading) return undefined;

    if (!isAuthenticated) {
      lastSavedPreferences.current = { ...DEFAULT_BROWSE_PREFERENCES };
      setSelectedCategory(initialUrlPreferences.current.category);
      setPriceRange({
        min: DEFAULT_BROWSE_PREFERENCES.minPrice,
        max: DEFAULT_BROWSE_PREFERENCES.maxPrice
      });
      setSelectedRating(0);
      setInStockOnly(false);
      setSortBy(initialUrlPreferences.current.sortBy || DEFAULT_BROWSE_PREFERENCES.sortBy);
      setPreferencesReady(true);
      return undefined;
    }

    setPreferencesReady(false);
    setSelectedCategory(initialUrlPreferences.current.category);
    setPriceRange({
      min: DEFAULT_BROWSE_PREFERENCES.minPrice,
      max: DEFAULT_BROWSE_PREFERENCES.maxPrice
    });
    setSelectedRating(DEFAULT_BROWSE_PREFERENCES.rating);
    setInStockOnly(DEFAULT_BROWSE_PREFERENCES.inStockOnly);
    setSortBy(initialUrlPreferences.current.sortBy || DEFAULT_BROWSE_PREFERENCES.sortBy);

    let cancelled = false;
    usersAPI.getPreferences()
      .then((res) => {
        if (cancelled) return;
        const saved = { ...DEFAULT_BROWSE_PREFERENCES, ...(res.data?.data?.browse || {}) };
        lastSavedPreferences.current = { ...saved };
        setSelectedCategory(initialUrlPreferences.current.category || saved.category);
        setPriceRange({ min: saved.minPrice, max: saved.maxPrice });
        setSelectedRating(saved.rating);
        setInStockOnly(saved.inStockOnly);
        setSortBy(initialUrlPreferences.current.sortBy || saved.sortBy);
      })
      .catch((error) => {
        if (!cancelled) {
          lastSavedPreferences.current = { ...DEFAULT_BROWSE_PREFERENCES };
          toast.error(error.response?.data?.message || 'Could not load your saved browse preferences');
        }
      })
      .finally(() => {
        if (!cancelled) setPreferencesReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, isAuthenticated, user?._id]);

  useEffect(() => {
    if (!preferencesReady || authLoading || !isAuthenticated) return undefined;

    const preferences = {
      category: selectedCategory,
      minPrice: String(priceRange.min),
      maxPrice: String(priceRange.max),
      rating: selectedRating,
      inStockOnly,
      sortBy
    };
    if (JSON.stringify(preferences) === JSON.stringify(lastSavedPreferences.current)) return undefined;

    const timeout = setTimeout(() => {
      usersAPI.updatePreferences({ browse: preferences })
        .then(() => {
          lastSavedPreferences.current = preferences;
        })
        .catch((error) => {
          toast.error(error.response?.data?.message || 'Could not save your browse preferences');
        });
    }, 500);

    return () => clearTimeout(timeout);
  }, [
    authLoading,
    inStockOnly,
    isAuthenticated,
    preferencesReady,
    priceRange,
    selectedCategory,
    selectedRating,
    sortBy
  ]);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await categoriesAPI.getAll();
        setCategories(Array.isArray(res.data?.data) ? res.data.data : []);
      } catch (error) {
        // Fallback categories
        setCategories([
          { _id: '1', name: 'Electronics', slug: 'electronics' },
          { _id: '2', name: 'Fashion', slug: 'clothing' },
          { _id: '3', name: 'Home & Garden', slug: 'home-&-living' },
          { _id: '4', name: 'Beauty & Health', slug: 'beauty' }
        ]);
      } finally {
        setCategoriesReady(true);
      }
    };
    fetchCategories();
  }, []);

  useEffect(() => {
    if (!preferencesReady || !categoriesReady) return undefined;

    const fetchProducts = async () => {
      setLoading(true);
      try {
        const params = {
          search: searchQuery,
          category: categoryFilter,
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
    return undefined;
  }, [preferencesReady, categoriesReady, searchQuery, categoryFilter, priceRange, selectedRating, inStockOnly, sortBy, catalogVersion]);

  useEffect(() => {
    const handleInventoryUpdate = ({ action, products: updates = [] }) => {
      const updatesById = new Map(updates.map(update => [update.productId, update]));
      if (action === 'deleted') {
        setProducts(prev => prev.filter(product => !updatesById.has(String(product._id))));
      } else {
        setProducts(prev => prev.map(product => {
          const update = updatesById.get(String(product._id));
          return update ? { ...product, stock: update.stock, sold: update.sold ?? product.sold } : product;
        }));
      }

      if (action === 'created' || action === 'deleted') {
        setCatalogVersion(version => version + 1);
      }
    };

    socket?.on('inventory:updated', handleInventoryUpdate);
    return () => socket?.off('inventory:updated', handleInventoryUpdate);
  }, [socket]);

  const handleCategoryChange = (slug) => {
    setSelectedCategory(categoryFilter === slug ? '' : slug);
    if (categoryFilter === slug) {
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
                checked={categoryFilter === cat.slug}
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
                  searchParams.delete('category');
                  setSearchParams(searchParams);
                  setPriceRange({
                    min: DEFAULT_BROWSE_PREFERENCES.minPrice,
                    max: DEFAULT_BROWSE_PREFERENCES.maxPrice
                  });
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
