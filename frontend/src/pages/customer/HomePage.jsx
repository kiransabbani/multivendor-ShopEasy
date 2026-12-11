import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../../components/product/ProductCard';
import ProductGrid from '../../components/product/ProductGrid';
import { productsAPI } from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { Star, Sparkles } from 'lucide-react';
import { handleImageError } from '../../utils/helpers';

const categories = [
  { name: 'Electronics', icon: '💻' },
  { name: 'Fashion', icon: '👕' },
  { name: 'Home', icon: '🏠' },
  { name: 'Beauty', icon: '💄' },
  { name: 'Sports', icon: '⚽' },
  { name: 'Toys', icon: '🧸' },
  { name: 'Books', icon: '📚' },
  { name: 'Groceries', icon: '🛒' },
];

const HomePage = () => {
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [trendingProducts, setTrendingProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [featuredRes, trendingRes] = await Promise.all([
          productsAPI.getFeatured().catch(() => ({ data: [] })),
          productsAPI.getTrending().catch(() => ({ data: [] }))
        ]);
        
        const featuredData = featuredRes.data?.data || [];
        const trendingData = trendingRes.data?.data || [];

        setFeaturedProducts(featuredData);
        setTrendingProducts(trendingData);
      } catch (error) {
        setFeaturedProducts([]);
        setTrendingProducts([]);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-r from-blue-900 via-indigo-900 to-purple-900 text-white py-16 md:py-24 px-4 sm:px-6 lg:px-8">
        {/* Subtle background glow */}
        <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-12 relative z-10">
          <div className="md:w-1/2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-blue-200 text-xs font-semibold mb-6">
              <Sparkles className="w-3.5 h-3.5 text-yellow-300" /> India&apos;s Premier Multi-Vendor AI Marketplace
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold mb-6 leading-tight tracking-tight">
              Shop Directly from <br />
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-200 via-sky-300 to-indigo-200">
                India&apos;s Best Vendors
              </span>
            </h1>
            <p className="text-lg md:text-xl text-blue-100/90 mb-8 max-w-lg leading-relaxed">
              AI-driven demand forecasting, authentic artisan & factory direct products, instant vendor payouts, and express delivery.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <Link to="/browse" className="bg-white text-blue-900 px-8 py-3.5 rounded-xl font-bold text-base hover:bg-blue-50 transition-all text-center shadow-lg hover:shadow-xl transform hover:-translate-y-0.5">
                Explore Marketplace
              </Link>
              <Link to="/vendor/register" className="bg-white/10 hover:bg-white/20 border border-white/30 text-white px-8 py-3.5 rounded-xl font-bold text-base transition-all text-center backdrop-blur-sm">
                Become a Vendor
              </Link>
            </div>
          </div>

          {/* Floating Product Preview Showcase */}
          <div className="md:w-1/2 relative hidden md:flex items-center justify-center min-h-[400px]">
            {/* Main Product Card */}
            <div className="bg-white text-gray-900 p-4 rounded-2xl shadow-2xl w-72 transform -rotate-3 hover:rotate-0 transition-transform duration-500 border border-white/40 backdrop-blur-md">
              <div className="relative h-44 rounded-xl overflow-hidden mb-3 bg-gray-100">
                <img 
                  src="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format&fit=crop&q=80" 
                  alt="Sony Headphones" 
                  className="w-full h-full object-cover"
                  onError={(e) => handleImageError(e)}
                />
                <span className="absolute top-2 left-2 bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                  20% OFF
                </span>
                <span className="absolute bottom-2 right-2 bg-gray-900/80 backdrop-blur-sm text-white text-[10px] px-2 py-0.5 rounded-md font-semibold flex items-center">
                  <Star className="w-3 h-3 text-yellow-400 mr-1 fill-yellow-400" /> 4.8
                </span>
              </div>
              <div className="text-xs text-blue-600 font-bold uppercase tracking-wider">Featured Product</div>
              <h3 className="font-bold text-sm text-gray-900 truncate mt-0.5">Sony WH-1000XM4 ANC</h3>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100">
                <span className="text-lg font-extrabold text-gray-900">₹19,990</span>
                <span className="text-xs text-gray-400 line-through">₹24,990</span>
              </div>
            </div>

            {/* Overlapping Secondary Card */}
            <div className="absolute top-4 right-4 bg-white/95 text-gray-900 p-4 rounded-2xl shadow-2xl w-64 transform rotate-6 hover:rotate-0 transition-transform duration-500 border border-white/60">
              <div className="relative h-36 rounded-xl overflow-hidden mb-3 bg-gray-100">
                <img 
                  src="https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&auto=format&fit=crop&q=80" 
                  alt="Minimalist Chrono Watch" 
                  className="w-full h-full object-cover"
                  onError={(e) => handleImageError(e)}
                />
                <span className="absolute top-2 left-2 bg-blue-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Trending
                </span>
              </div>
              <div className="text-xs text-purple-600 font-bold uppercase tracking-wider">Trending Product</div>
              <h3 className="font-bold text-sm text-gray-900 truncate mt-0.5">Minimalist Chrono Watch</h3>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100">
                <span className="text-lg font-extrabold text-gray-900">₹4,999</span>
                <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">In Stock</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Strip */}
      <div className="bg-white shadow-sm border-b border-gray-100 sticky top-16 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex space-x-6 overflow-x-auto pb-1 scrollbar-hide">
            {categories.map((cat, i) => (
              <Link 
                key={i} 
                to={`/browse?category=${cat.name.toLowerCase()}`}
                className="flex flex-col items-center min-w-fit flex-shrink-0 group py-1 px-2 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <div className="w-12 h-12 bg-gray-100 group-hover:bg-blue-50 group-hover:scale-105 rounded-full flex items-center justify-center text-xl transition-all mb-1.5 shadow-sm">
                  {cat.icon}
                </div>
                <span className="text-xs font-semibold text-gray-700 group-hover:text-blue-600 transition-colors">{cat.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Featured Products */}
        <ProductGrid title="Curated Featured Products" viewAllLink="/browse">
          {featuredProducts.slice(0, 8).map(product => (
            <ProductCard key={product._id} product={product} />
          ))}
        </ProductGrid>

        {/* Trending Now */}
        <ProductGrid title="Trending Now 🔥" viewAllLink="/browse?sort=trending">
          {trendingProducts.slice(0, 8).map(product => (
            <ProductCard key={product._id} product={product} />
          ))}
        </ProductGrid>

        {/* Why Choose Us Trust Indicators */}
        <div className="py-12 mb-8 border-t border-gray-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: '🚚', title: 'Free Express Shipping', desc: 'Complimentary shipping on qualifying orders over ₹999' },
              { icon: '🔄', title: '7-Day Return Guarantee', desc: 'No questions asked hassle-free doorstep pickup' },
              { icon: '🔎', title: 'Easy Product Discovery', desc: 'Find products by category, price, rating and availability' },
              { icon: '🎧', title: '24/7 Dedicated Support', desc: 'Priority customer care and dispute escalation' }
            ].map((feature, i) => (
              <div key={i} className="bg-white p-6 rounded-2xl text-center border border-gray-100 shadow-sm hover:border-gray-200 transition-all">
                <div className="text-3xl mb-3">{feature.icon}</div>
                <h4 className="font-bold text-gray-900 mb-1.5">{feature.title}</h4>
                <p className="text-gray-500 text-xs leading-relaxed">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};

export default HomePage;
