import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ordersAPI } from '../../services/api';
import { formatDateTime, formatCurrency, getProductImageUrl, handleImageError } from '../../utils/helpers';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import StatusBadge from '../../components/common/StatusBadge';
import { CheckCircle, Truck, Package, XCircle, ArrowLeft, Download, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { useRealtime } from '../../context/RealtimeContext';

const OrderDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const { socket } = useRealtime();

  const fetchOrder = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setLoadError('');
    try {
      const res = await ordersAPI.getById(id);
      setOrder(res.data?.data || res.data?.order || res.data);
    } catch (error) {
      setOrder(null);
      setLoadError(error.response?.data?.message || 'Unable to load this order. Please try again.');
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchOrder();
    const refreshOrder = (event) => {
      if (event.orderId === id) fetchOrder(false);
    };
    socket?.on('order:updated', refreshOrder);
    return () => socket?.off('order:updated', refreshOrder);
  }, [fetchOrder, id, socket]);

  const orderStatus = order?.status?.toUpperCase();

  const handleCancelOrder = async () => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    setCancelling(true);
    try {
      await ordersAPI.cancel(id);
      toast.success('Order cancelled successfully');
      setOrder(prev => ({...prev, status: 'cancelled'}));
    } catch (error) {
      toast.error('Failed to cancel order');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!order) {
    return (
      <div className="text-center py-20">
        <p className="font-bold text-gray-900 mb-4">{loadError || 'Order not found'}</p>
        {loadError && (
          <button type="button" onClick={fetchOrder} className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg font-medium hover:bg-blue-100">
            <RefreshCw className="w-4 h-4" /> Retry
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-gray-50 min-h-screen py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link to="/orders" className="inline-flex items-center text-blue-600 font-medium mb-6 hover:underline">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Orders
        </Link>
        
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mb-6">
          <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Order #{order.orderNumber || order._id}</h1>
              <p className="text-gray-500 text-sm mt-1">Placed on {formatDateTime(order.date || order.createdAt)}</p>
            </div>
            <div className="flex items-center space-x-4">
              <StatusBadge status={orderStatus} />
              {orderStatus === 'DELIVERED' && (
                <button onClick={() => navigate(`/invoice/${order._id}`)} className="text-blue-600 bg-blue-50 hover:bg-blue-100 p-2 rounded-lg flex items-center text-sm font-medium transition-colors">
                  <Download className="w-4 h-4 mr-1" /> Invoice
                </button>
              )}
            </div>
          </div>

          {/* Timeline */}
          {orderStatus !== 'CANCELLED' && (
            <div className="p-8 border-b border-gray-100 bg-gray-50">
              <div className="relative">
                <div className="absolute left-8 top-0 h-full w-0.5 bg-gray-200"></div>
                <div className="space-y-8 relative z-10">
                  <div className="flex items-start">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center border-4 border-white ${['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(orderStatus) ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-500'}`}>
                      <Package className="w-6 h-6" />
                    </div>
                    <div className="ml-6 mt-3">
                      <h4 className="font-bold text-gray-900">Order Placed</h4>
                    </div>
                  </div>
                  <div className="flex items-start">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center border-4 border-white ${['CONFIRMED', 'PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(orderStatus) ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-500'}`}>
                      <Truck className="w-6 h-6" />
                    </div>
                    <div className="ml-6 mt-3">
                      <h4 className="font-bold text-gray-900">Processing</h4>
                    </div>
                  </div>
                  <div className="flex items-start">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center border-4 border-white ${orderStatus === 'DELIVERED' ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-500'}`}>
                      <CheckCircle className="w-6 h-6" />
                    </div>
                    <div className="ml-6 mt-3">
                      <h4 className="font-bold text-gray-900">Delivered</h4>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {orderStatus === 'CANCELLED' && (
            <div className="p-8 border-b border-gray-100 bg-red-50 flex items-center">
              <XCircle className="w-10 h-10 text-red-500 mr-4" />
              <div>
                <h3 className="font-bold text-red-800 text-lg">Order Cancelled</h3>
                <p className="text-red-600">This order has been cancelled and will not be processed.</p>
              </div>
            </div>
          )}

          <div className="p-6">
            <h3 className="font-bold text-gray-900 mb-4 text-lg">Items Ordered</h3>
            <div className="space-y-4">
              {order.items?.map((item, idx) => (
                <div key={idx} className="flex flex-col sm:flex-row justify-between items-start sm:items-center border border-gray-100 rounded-lg p-4">
                  <div className="flex items-center mb-4 sm:mb-0">
                    <img 
                      src={getProductImageUrl(item.product && typeof item.product === 'object' ? item.product : { image: item.image })}
                      alt="product" 
                      onError={(e) => handleImageError(e)}
                      className="w-16 h-16 object-cover rounded-lg border border-gray-200 mr-4" 
                    />
                    <div>
                      <h4 className="font-bold text-gray-900">{item.product?.name || item.name || 'Product Details Unavailable'}</h4>
                      <p className="text-sm text-gray-500 mb-1">Sold by: {order.vendor?.storeName || 'Vendor'}</p>
                      <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                    </div>
                  </div>
                  <div className="text-right w-full sm:w-auto">
                    <p className="font-bold text-gray-900 text-lg">{formatCurrency(item.price * item.quantity)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h3 className="font-bold text-gray-900 mb-4">Shipping Information</h3>
            <div className="text-gray-600 space-y-1">
              <p className="font-medium text-gray-900">{order.shippingAddress?.street}</p>
              <p>{order.shippingAddress?.city}, {order.shippingAddress?.state}</p>
              <p>PIN: {order.shippingAddress?.pincode || order.shippingAddress?.zipCode}</p>
              <p className="pt-2">Phone: {order.shippingAddress?.phone || order.shippingAddress?.contactPhone}</p>
            </div>
          </div>
          
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h3 className="font-bold text-gray-900 mb-4">Order Summary</h3>
            <div className="space-y-2 text-gray-600 mb-4 border-b border-gray-100 pb-4">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(order.subtotal ?? order.subTotal)}</span></div>
              <div className="flex justify-between"><span>Shipping</span><span>{(order.deliveryCharge ?? order.shippingFee) === 0 ? 'Free' : formatCurrency(order.deliveryCharge ?? order.shippingFee)}</span></div>
              <div className="flex justify-between"><span>Tax</span><span>{formatCurrency(order.tax)}</span></div>
            </div>
            <div className="flex justify-between items-center mb-4">
              <span className="font-bold text-gray-900 text-lg">Total</span>
              <span className="font-bold text-blue-600 text-xl">{formatCurrency(order.totalAmount)}</span>
            </div>
            <div className="text-sm text-gray-500">
              Payment Method: <span className="font-medium text-gray-900">{order.paymentMethod?.toUpperCase() === 'ONLINE' ? 'Prepaid (Online)' : 'Cash on Delivery'}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-gray-500 mt-2">
              <span>Payment Status</span>
              <StatusBadge status={order.paymentStatus || 'PENDING'} />
            </div>
            {order.estimatedDelivery && (
              <div className="flex justify-between text-sm text-gray-500 mt-2">
                <span>Estimated Delivery</span>
                <span className="font-medium text-gray-900">{formatDateTime(order.estimatedDelivery)}</span>
              </div>
            )}
          </div>
        </div>

        {(orderStatus === 'PENDING' || orderStatus === 'CONFIRMED') && (
          <div className="flex justify-end">
            <button 
              onClick={handleCancelOrder}
              disabled={cancelling}
              className="px-6 py-2 bg-red-50 text-red-600 font-bold rounded-lg hover:bg-red-100 transition-colors"
            >
              {cancelling ? 'Cancelling...' : 'Cancel Order'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default OrderDetailPage;
