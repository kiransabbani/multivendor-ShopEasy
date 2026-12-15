import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingCart } from 'lucide-react';
import StarRating from '../common/StarRating';
import { useCart } from '../../context/CartContext';
import { wishlistAPI } from '../../services/api';
import toast from 'react-hot-toast';
import { formatCurrency, getProductImageUrl, handleImageError, isPersistedProductId } from '../../utils/helpers';
import { useRealtime } from '../../context/RealtimeContext';
import { getDiscountedPrice, hasProductDiscount } from '../../utils/productPricing';

const ProductCard = ({ product }) => {
  const { addToCart } = useCart();
  const [inWishlist, setInWishlist] = React.useState(false);
  const [stock, setStock] = useState(product.stock ?? 0);
  const { socket } = useRealtime();
  const isPersistedProduct = isPersistedProductId(product._id);
  const isDiscounted = hasProductDiscount(product);
  const displayPrice = getDiscountedPrice(product);
  const comparePrice = isDiscounted ? product.price : product.comparePrice;

  useEffect(() => setStock(product.stock ?? 0), [product.stock]);

  useEffect(() => {
    const handleInventoryUpdate = ({ action, products: updates = [] }) => {
      const update = updates.find(item => item.productId === String(product._id));
      if (update) setStock(action === 'deleted' ? 0 : update.stock);
    };

    socket?.on('inventory:updated', handleInventoryUpdate);
    return () => socket?.off('inventory:updated', handleInventoryUpdate);
  }, [product._id, socket]);

  const toggleWishlist = async (e) => {
    e.preventDefault();
    if (!isPersistedProduct) {
      toast.error('This product is not currently available');
      return;
    }

    try {
      if (inWishlist) {
        await wishlistAPI.removeItem(product._id);
        toast.success('Removed from wishlist');
      } else {
        await wishlistAPI.addItem({ productId: product._id });
        toast.success('Added to wishlist');
      }
      setInWishlist(!inWishlist);
    } catch (error) {
      toast.error('Please login to manage wishlist');
    }
  };

  const handleAddToCart = (e) => {
    e.preventDefault();
    if (!isPersistedProduct) {
      toast.error('This product is not currently available');
      return;
    }

    addToCart(product, 1, product.price);
  };

  return (
    <Link to={isPersistedProduct ? `/product/${product._id}` : '/browse'} className="group bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden hover:-translate-y-1 hover:shadow-xl transition-all duration-300 flex flex-col justify-between">
      <div className="relative h-52 bg-gray-100 flex items-center justify-center overflow-hidden">
        <img 
          src={getProductImageUrl(product)} 
          alt={product.name} 
          onError={(e) => handleImageError(e)}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        {isDiscounted ? (
          <div className="absolute top-2 left-2 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded">
            {product.discount}% OFF
          </div>
        ) : product.comparePrice > product.price && (
          <div className="absolute top-2 left-2 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded">
            {Math.round(((product.comparePrice - product.price) / product.comparePrice) * 100)}% OFF
          </div>
        )}
        <button 
          onClick={toggleWishlist}
          aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute top-3 right-3 p-2 bg-white/95 backdrop-blur-sm rounded-full text-gray-400 hover:text-red-500 shadow-sm transition-all hover:scale-110"
        >
          <Heart className={`w-5 h-5 ${inWishlist ? 'fill-red-500 text-red-500' : ''}`} />
        </button>
      </div>
      
      <div className="p-4">
        <h3 className="text-gray-900 font-semibold truncate mb-1">{product.name}</h3>
        <p className="text-gray-500 text-xs mb-2 truncate">Sold by: {product.vendor?.storeName || 'Unknown Vendor'}</p>
        
        <div className="mb-3">
          <StarRating rating={product.rating || 0} count={product.numReviews || 0} />
        </div>
        
        <div className="flex items-center justify-between mt-auto">
          <div>
            <span className="text-lg font-bold text-gray-900">{formatCurrency(displayPrice)}</span>
            {comparePrice > displayPrice && (
              <span className="text-sm text-gray-500 line-through ml-2">{formatCurrency(comparePrice)}</span>
            )}
          </div>
          <button 
            onClick={handleAddToCart}
            disabled={!isPersistedProduct || stock <= 0}
            aria-label={`Add ${product.name} to cart`}
            className="p-2.5 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white transition-all hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-blue-50 disabled:hover:text-blue-600 disabled:hover:scale-100"
          >
            <ShoppingCart className="w-5 h-5" />
          </button>
        </div>
      </div>
    </Link>
  );
};

export default ProductCard;
