import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ordersAPI } from '../../services/api';
import { formatDate, formatCurrency, getProductImageUrl, handleImageError } from '../../utils/helpers';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import StatusBadge from '../../components/common/StatusBadge';
import { Package, ChevronRight, Search, RefreshCw } from 'lucide-react';
import { useRealtime } from '../../context/RealtimeContext';

const ORDER_STATUSES = ['ALL', 'PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'RETURNED'];

const OrderHistoryPage = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const { socket } = useRealtime();

  const fetchOrders = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setLoadError('');
    try {
      const res = await ordersAPI.getMyOrders();
      const data = res.data?.data ?? res.data?.orders ?? [];
      setOrders(Array.isArray(data) ? data : []);
    } catch (error) {
      setOrders([]);
      setLoadError(error.response?.data?.message || 'Unable to load your orders. Please try again.');
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
    const refreshOrders = () => fetchOrders(false);
    socket?.on('order:created', refreshOrders);
    socket?.on('order:updated', refreshOrders);
    return () => {
      socket?.off('order:created', refreshOrders);
      socket?.off('order:updated', refreshOrders);
    };
  }, [fetchOrders, socket]);

  if (loading) return <LoadingSpinner />;

  const query = searchQuery.trim().toLowerCase();
  const filteredOrders = orders.filter(order => {
    const matchesStatus = activeTab === 'ALL' || order.status?.toUpperCase() === activeTab;
    const matchesSearch = !query ||
      String(order.orderNumber || '').toLowerCase().includes(query) ||
      String(order._id || '').toLowerCase().includes(query) ||
      (order.items || []).some(item => (item.product?.name || item.name || '').toLowerCase().includes(query));
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-gray-50 py-10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-8 flex items-center">
          <Package className="w-8 h-8 mr-3 text-blue-600" /> My Orders
        </h1>

        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
            <label htmlFor="order-search" className="sr-only">Search orders</label>
            <input
              id="order-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by order number or product"
              className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="button"
            onClick={fetchOrders}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-100"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>

        {/* Status Filters */}
        <div className="flex space-x-2 border-b border-gray-200 mb-8 overflow-x-auto pb-2">
          {ORDER_STATUSES.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap transition-colors ${
                activeTab === tab
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {tab.split('_').map(word => word.charAt(0) + word.slice(1).toLowerCase()).join(' ')}
            </button>
          ))}
        </div>

        {/* Orders List */}
        {loadError ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-red-100 shadow-sm" role="alert">
            <p className="text-red-700 mb-4">{loadError}</p>
            <button type="button" onClick={fetchOrders} className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg font-medium hover:bg-blue-100">
              <RefreshCw className="w-4 h-4" /> Retry
            </button>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-gray-100 shadow-sm">
            <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-gray-900 mb-1">{orders.length ? 'No matching orders' : 'No orders yet'}</h3>
            <p className="text-gray-500 mb-6">{orders.length ? 'Try another search or status filter.' : 'Your purchases will appear here after checkout.'}</p>
            {orders.length ? (
              <button type="button" onClick={() => { setSearchQuery(''); setActiveTab('ALL'); }} className="btn-primary inline-flex">Clear Filters</button>
            ) : (
              <Link to="/browse" className="btn-primary inline-flex">Start Shopping</Link>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {filteredOrders.map((order) => (
              <div key={order._id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                <div className="bg-gray-50/70 px-6 py-4 border-b border-gray-100 flex flex-wrap justify-between items-center gap-4">
                  <div className="flex flex-wrap items-center gap-6">
                    <div>
                      <p className="text-xs text-gray-500 uppercase font-semibold">Order Placed</p>
                      <p className="text-sm font-bold text-gray-900">{formatDate(order.date || order.createdAt)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase font-semibold">Total Amount</p>
                      <p className="text-sm font-bold text-gray-900">{formatCurrency(order.totalAmount)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase font-semibold">Order ID</p>
                      <p className="text-sm font-bold text-gray-900">{order.orderNumber || order._id}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-4">
                    <StatusBadge status={order.status} />
                    <StatusBadge status={order.paymentStatus || 'PENDING'} />
                    <Link to={`/orders/${order._id}`} className="text-sm text-blue-600 hover:text-blue-800 font-medium flex items-center">
                      Details <ChevronRight className="w-4 h-4 ml-0.5" />
                    </Link>
                  </div>
                </div>
                
                <div className="p-6">
                  {order.items?.map((item, idx) => (
                    <div key={idx} className="flex items-center py-4 border-b border-gray-50 last:border-0 last:pb-0">
                      <img 
                        src={getProductImageUrl(item.product && typeof item.product === 'object' ? item.product : { image: item.image })}
                        alt="product" 
                        onError={(e) => handleImageError(e)}
                        className="w-16 h-16 object-cover rounded-lg border border-gray-200 mr-4" 
                      />
                      <div className="flex-1">
                        <h4 className="font-bold text-gray-900">{item.product?.name || item.name || 'Product Details Unavailable'}</h4>
                        <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                      </div>
                      {(item.product?._id || typeof item.product === 'string') && (
                        <Link to={`/product/${typeof item.product === 'string' ? item.product : item.product._id}`} className="text-blue-600 text-sm font-medium hover:underline hidden sm:block">View Product</Link>
                      )}
                    </div>
                  ))}
                  
                  <div className="mt-6 flex justify-end space-x-4">
                    {order.status?.toUpperCase() === 'DELIVERED' && (
                      <Link to={`/invoice/${order._id}`} className="px-4 py-2 text-sm font-medium border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">View Invoice</Link>
                    )}
                    <Link to={`/orders/${order._id}`} className="px-4 py-2 text-sm font-medium bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 flex items-center">
                      Order Details <ChevronRight className="w-4 h-4 ml-1" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default OrderHistoryPage;
