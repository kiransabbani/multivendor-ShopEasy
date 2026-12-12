import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { vendorAPI } from '../../services/api';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid } from 'recharts';
import { Package, TrendingUp, AlertTriangle, ShoppingCart, DollarSign } from 'lucide-react';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { formatCurrency, formatDate, getStockStatusColor, getStockStatusLabel } from '../../utils/helpers';
import { useRealtime } from '../../context/RealtimeContext';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444'];

const VendorDashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [productView, setProductView] = useState('recent');
  const { socket } = useRealtime();

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await vendorAPI.getDashboard();
        const raw = res.data?.data;
        if (!raw) throw new Error('Dashboard analytics are unavailable');

        setDashboardData({
          totalSales: raw.totalSales,
          totalRevenue: raw.totalRevenue,
          totalOrders: raw.totalOrders,
          totalProducts: raw.totalProducts,
          lowStockCount: raw.lowStockCount,
          revenueData: Array.isArray(raw.revenueData) ? raw.revenueData : [],
          orderStatusData: Array.isArray(raw.orderStatusData) ? raw.orderStatusData : [],
          topProducts: (raw.bestSellers || []).map(product => ({
            _id: product._id,
            name: product.name,
            sales: product.sold,
            status: product.stock === 0
              ? 'OUT_OF_STOCK'
              : product.stock <= product.minStockLevel
                ? 'LOW_STOCK'
                : 'IN_STOCK'
          })),
          recentProducts: (raw.recentProducts || []).map(product => ({
            _id: product._id,
            name: product.name,
            createdAt: product.createdAt,
            stock: product.stock,
            status: product.stock === 0
              ? 'OUT_OF_STOCK'
              : product.stock <= product.minStockLevel
                ? 'LOW_STOCK'
                : 'IN_STOCK'
          })),
          recentOrders: (raw.recentOrders || []).map(order => ({
            _id: order._id,
            orderNumber: order.orderNumber,
            customer: order.customer?.name || 'Customer',
            status: (order.status || 'pending').toUpperCase()
          }))
        });
        setLastUpdated(new Date());
        setDashboardError('');
      } catch (error) {
        setDashboardError(error.response?.data?.message || error.message || 'Failed to load dashboard analytics');
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
    const interval = setInterval(fetchDashboard, 15000);
    socket?.on('order:created', fetchDashboard);
    socket?.on('order:updated', fetchDashboard);
    socket?.on('inventory:updated', fetchDashboard);
    return () => {
      clearInterval(interval);
      socket?.off('order:created', fetchDashboard);
      socket?.off('order:updated', fetchDashboard);
      socket?.off('inventory:updated', fetchDashboard);
    };
  }, [socket]);

  if (loading) return <LoadingSpinner />;

  const metrics = [
    { label: 'Total Orders', value: dashboardData?.totalOrders ?? '—', Icon: ShoppingCart, color: 'bg-green-100 text-green-600' },
    { label: 'Product Revenue', value: dashboardData ? formatCurrency(dashboardData.totalRevenue) : '—', Icon: DollarSign, color: 'bg-blue-100 text-blue-600' },
    { label: 'Units Sold', value: dashboardData?.totalSales ?? '—', Icon: TrendingUp, color: 'bg-indigo-100 text-indigo-600' },
    { label: 'Total Products', value: dashboardData?.totalProducts ?? '—', Icon: Package, color: 'bg-purple-100 text-purple-600' },
    { label: 'Low Stock Items', value: dashboardData?.lowStockCount ?? '—', Icon: AlertTriangle, color: 'bg-amber-100 text-amber-600' }
  ];
  const displayedProducts = productView === 'recent'
    ? dashboardData?.recentProducts || []
    : dashboardData?.topProducts || [];

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 mb-1">Business overview</p>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-gray-900">Dashboard Overview</h1>
          <p className="text-sm text-gray-500 mt-1">Monitor your store performance and take action quickly.</p>
        </div>
        <div className="text-xs text-gray-500 bg-white border border-gray-200 rounded-full px-3 py-1.5 shadow-sm">
          {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Analytics not yet available'}
        </div>
      </div>

      {dashboardError && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {dashboardError}{dashboardData ? ' Showing the last successfully loaded analytics.' : ''}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 sm:gap-5">
        {metrics.map(({ label, value, Icon, color }) => (
          <div key={label} className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-5 flex items-center hover:shadow-md transition-shadow">
            <div className={`w-12 h-12 rounded-lg flex items-center justify-center mr-4 ${color}`}>
              <Icon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">{label}</p>
              <p className="text-2xl font-bold text-gray-900">{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Current revenue and order status */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-6">Revenue (Last 30 Days)</h2>
          <div className="h-72">
            {dashboardData?.revenueData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dashboardData.revenueData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tickFormatter={date => date.slice(5)} />
                  <YAxis tickFormatter={formatCurrency} width={90} />
                  <Tooltip formatter={value => formatCurrency(value)} />
                  <Line type="monotone" dataKey="value" name="Revenue" stroke="#3b82f6" strokeWidth={3} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-gray-500">
                {dashboardData ? 'No revenue recorded in the last 30 days.' : 'Revenue data is unavailable.'}
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-6">Order Status</h2>
          <div className="h-72">
            {dashboardData?.orderStatusData.length ? (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={dashboardData.orderStatusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {dashboardData.orderStatusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex justify-center flex-wrap mt-4 gap-3">
                  {dashboardData.orderStatusData.map((entry, index) => (
                    <div key={entry.name} className="flex items-center text-xs">
                      <span className="w-3 h-3 rounded-full mr-1" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                      {entry.name}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-gray-500">
                {dashboardData ? 'No orders recorded yet.' : 'Order status data is unavailable.'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex justify-between items-center">
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {productView === 'recent' ? 'Recently Added Products' : 'Top Performing Products'}
              </h2>
              <div className="flex gap-3 mt-2">
                <button
                  type="button"
                  onClick={() => setProductView('top')}
                  aria-pressed={productView === 'top'}
                  className={`text-xs font-semibold ${productView === 'top' ? 'text-blue-700' : 'text-gray-500 hover:text-gray-800'}`}
                >
                  Top Sellers
                </button>
                <button
                  type="button"
                  onClick={() => setProductView('recent')}
                  aria-pressed={productView === 'recent'}
                  className={`text-xs font-semibold ${productView === 'recent' ? 'text-blue-700' : 'text-gray-500 hover:text-gray-800'}`}
                >
                  Recently Added
                </button>
              </div>
            </div>
            <Link to="/vendor/products" className="text-sm text-blue-600 hover:underline">View All</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase font-medium">
                <tr>
                  <th className="px-6 py-3">Product</th>
                  <th className="px-6 py-3">{productView === 'recent' ? 'Added' : 'Sales'}</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {displayedProducts.map((product) => (
                  <tr key={product._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 font-medium text-gray-900">{product.name}</td>
                    <td className="px-6 py-4 text-gray-500">
                      {productView === 'recent' ? formatDate(product.createdAt) : product.sales}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`${getStockStatusColor(product.status)}`}>{getStockStatusLabel(product.status)}</span>
                    </td>
                  </tr>
                ))}
                {dashboardData && displayedProducts.length === 0 && (
                  <tr><td colSpan="3" className="px-6 py-6 text-center text-sm text-gray-500">
                    {productView === 'recent' ? 'No products have been added yet.' : 'No product sales recorded yet.'}
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex justify-between items-center">
            <h2 className="text-lg font-bold text-gray-900">Recent Orders</h2>
            <Link to="/vendor/orders" className="text-sm text-blue-600 hover:underline">View All</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase font-medium">
                <tr>
                  <th className="px-6 py-3">Order ID</th>
                  <th className="px-6 py-3">Customer</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {dashboardData?.recentOrders.map((order) => (
                  <tr key={order._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 font-medium text-gray-900">{order.orderNumber || order._id}</td>
                    <td className="px-6 py-4 text-gray-500">{order.customer}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                        order.status === 'DELIVERED' ? 'bg-green-100 text-green-800' :
                        order.status === 'PROCESSING' ? 'bg-blue-100 text-blue-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>{order.status}</span>
                    </td>
                  </tr>
                ))}
                {dashboardData && dashboardData.recentOrders.length === 0 && (
                  <tr><td colSpan="3" className="px-6 py-6 text-center text-sm text-gray-500">No recent orders.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VendorDashboard;
