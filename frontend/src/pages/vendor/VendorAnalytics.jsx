import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { ShoppingCart, TrendingUp, DollarSign, Package, RefreshCw } from 'lucide-react';
import { analyticsAPI, usersAPI } from '../../services/api';
import { CardSkeleton } from '../../components/common/SkeletonLoader';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { formatCurrency } from '../../utils/helpers';

const COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#06b6d4'];

const VendorAnalytics = () => {
  const { loading: authLoading, isAuthenticated } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState('');
  const [timeRange, setTimeRange] = useState('30d');
  const [preferencesReady, setPreferencesReady] = useState(false);
  const lastSavedRange = React.useRef('30d');

  useEffect(() => {
    if (authLoading) return undefined;
    if (!isAuthenticated) {
      setPreferencesReady(true);
      return undefined;
    }

    setPreferencesReady(false);
    lastSavedRange.current = '30d';
    setTimeRange('30d');

    let cancelled = false;
    usersAPI.getPreferences()
      .then((res) => {
        if (cancelled) return;
        const range = res.data?.data?.vendorAnalytics?.range || '30d';
        lastSavedRange.current = range;
        setTimeRange(range);
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(error.response?.data?.message || 'Could not load your analytics preferences');
        }
      })
      .finally(() => {
        if (!cancelled) setPreferencesReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, isAuthenticated]);

  useEffect(() => {
    if (!preferencesReady || authLoading || !isAuthenticated || timeRange === lastSavedRange.current) return undefined;

    const timeout = setTimeout(() => {
      usersAPI.updatePreferences({ vendorAnalytics: { range: timeRange } })
        .then(() => {
          lastSavedRange.current = timeRange;
        })
        .catch((error) => {
          toast.error(error.response?.data?.message || 'Could not save your analytics preferences');
        });
    }, 300);
    return () => clearTimeout(timeout);
  }, [authLoading, isAuthenticated, preferencesReady, timeRange]);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setAnalyticsError('');
    try {
      const res = await analyticsAPI.getVendorAnalytics({ range: timeRange });
      const result = res.data?.data;
      if (!result) throw new Error('Analytics data is unavailable');

      setData({
        salesSummary: result.salesSummary,
        revenueSummary: result.revenueSummary,
        ordersCount: result.ordersCount,
        avgOrderValue: result.avgOrderValue,
        salesTrend: Array.isArray(result.salesTrend) ? result.salesTrend : [],
        categoryWiseSales: Array.isArray(result.categoryWiseSales) ? result.categoryWiseSales : [],
        bestSellingProducts: Array.isArray(result.bestSellingProducts) ? result.bestSellingProducts : []
      });
    } catch (error) {
      setData(null);
      setAnalyticsError(error.response?.data?.message || error.message || 'Failed to load current analytics');
    } finally {
      setLoading(false);
    }
  }, [timeRange]);

  useEffect(() => {
    if (!preferencesReady) return;
    fetchAnalytics();
  }, [fetchAnalytics, preferencesReady]);

  if (loading) return <CardSkeleton />;

  const rangeLabel = timeRange === '7d' ? 'Last 7 Days' : timeRange === '30d' ? 'Last 30 Days' : 'This Year';
  const metrics = [
    { label: `${rangeLabel} Orders`, value: data?.ordersCount?.total ?? '—', Icon: ShoppingCart, color: 'text-indigo-600' },
    { label: 'Units Sold', value: data?.salesSummary?.total ?? '—', Icon: Package, color: 'text-blue-600' },
    { label: 'Product Revenue', value: data ? formatCurrency(data.revenueSummary.total) : '—', Icon: DollarSign, color: 'text-emerald-600' },
    { label: 'Average Order Value', value: data ? formatCurrency(data.avgOrderValue) : '—', Icon: TrendingUp, color: 'text-purple-600' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Store Operations Analytics</h1>
          <p className="text-sm text-gray-500 mt-1">
            Orders, product movement, demand, and inventory-related performance.
          </p>
        </div>
        <div className="flex items-center space-x-2 bg-white p-1.5 rounded-xl border border-gray-200/80 shadow-sm">
          {['7d', '30d', '1y'].map((range) => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                timeRange === range ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {range === '7d' ? 'Last 7 Days' : range === '30d' ? 'Last 30 Days' : 'This Year'}
            </button>
          ))}
          <button onClick={fetchAnalytics} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg" title="Refresh">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {analyticsError && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {analyticsError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6">
        {metrics.map(({ label, value, Icon, color }) => (
          <div key={label} className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500 uppercase">{label}</span>
              <Icon className={`w-5 h-5 ${color}`} />
            </div>
            <p className="text-2xl font-bold text-gray-900 mt-2">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-200/80 p-6">
          <h2 className="text-base font-bold text-gray-900">
            Units Sold by {timeRange === '1y' ? 'Month' : 'Day'}
          </h2>
          <div className="h-72 mt-6">
            {!data || data.salesTrend.length === 0 ? (
              <p className="h-full flex items-center justify-center text-sm text-gray-400">
                {data ? 'No orders in this period.' : 'Sales data is unavailable.'}
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.salesTrend} margin={{ bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12 }}
                    stroke="#94a3b8"
                    interval={timeRange === '7d' ? 0 : 'preserveStartEnd'}
                    angle={timeRange === '30d' ? -35 : 0}
                    textAnchor={timeRange === '30d' ? 'end' : 'middle'}
                    height={timeRange === '30d' ? 55 : 30}
                  />
                  <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <Tooltip labelFormatter={label => label} />
                  <Bar dataKey="sales" fill="#3b82f6" name="Units Sold" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-6">
          <h2 className="text-base font-bold text-gray-900 mb-1">Sales by Category</h2>
          <p className="text-xs text-gray-500 mb-4">Units sold during {rangeLabel.toLowerCase()}</p>
          <div className="h-52">
            {!data || data.categoryWiseSales.length === 0 ? (
              <p className="h-full flex items-center justify-center text-sm text-gray-400">
                {data ? 'No category sales in this period.' : 'Category data is unavailable.'}
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.categoryWiseSales} innerRadius={50} outerRadius={80} paddingAngle={4} dataKey="value">
                    {data.categoryWiseSales.map((entry, index) => (
                      <Cell key={entry.name || index} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-6">
        <h2 className="text-base font-bold text-gray-900">Top Products by Units Sold</h2>
        <div className="overflow-x-auto mt-4">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/80 text-gray-500 text-xs font-semibold uppercase tracking-wider border-b border-gray-100">
                <th className="px-4 py-3">Rank & Product Name</th>
                <th className="px-4 py-3">Units Sold</th>
                <th className="px-4 py-3">Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {data?.bestSellingProducts.map((product, index) => (
                <tr key={product._id || product.name || index} className="hover:bg-gray-50/50">
                  <td className="px-4 py-3 font-semibold text-gray-900">#{index + 1} {product.name}</td>
                  <td className="px-4 py-3 text-gray-600 font-medium">{product.sold ?? 0} units</td>
                  <td className="px-4 py-3 text-amber-700">
                    {product.rating ? `★ ${Number(product.rating).toFixed(1)}` : 'Not rated'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {(!data || data.bestSellingProducts.length === 0) && (
            <p className="py-8 text-center text-sm text-gray-400">
              {data ? 'No products sold in this period.' : 'Product sales data is unavailable.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default VendorAnalytics;
