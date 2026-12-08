import React, { useState, useEffect, useCallback } from 'react';
import { adminAPI } from '../../services/api';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { BarChart3, Users, Store, RefreshCw } from 'lucide-react';
import { CardSkeleton } from '../../components/common/SkeletonLoader';

const EMPTY_ANALYTICS = {
  buyers: 0,
  vendors: 0,
  userGrowth: []
};

const AdminAnalytics = () => {
  const [data, setData] = useState(EMPTY_ANALYTICS);
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminAPI.getAnalytics();
      const result = res.data?.data || res.data || {};
      setData({
        buyers: result.totalUsers ?? 0,
        vendors: result.totalVendors ?? 0,
        userGrowth: result.userGrowth || []
      });
    } catch {
      setData(EMPTY_ANALYTICS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  if (loading) return <CardSkeleton />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
            <BarChart3 className="w-7 h-7 text-red-600" /> Platform Operations Analytics
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Customer, merchant, and marketplace activity without financial estimates.
          </p>
        </div>
        <button
          onClick={fetchAnalytics}
          className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-600"
          title="Refresh Data"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">Registered Buyers</span>
            <div className="p-2 rounded-xl bg-purple-50 text-purple-600"><Users className="w-5 h-5" /></div>
          </div>
          <p className="text-2xl font-bold text-gray-900 mt-2">{data.buyers.toLocaleString()}</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">Registered Merchants</span>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-600"><Store className="w-5 h-5" /></div>
          </div>
          <p className="text-2xl font-bold text-gray-900 mt-2">{data.vendors.toLocaleString()}</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200/80">
        <h2 className="text-base font-bold text-gray-900">User and Merchant Growth</h2>
        <p className="text-xs text-gray-500 mt-0.5">Monthly account activity from available data</p>
        <div className="h-72 mt-6">
          {data.userGrowth.length === 0 ? (
            <p className="h-full flex items-center justify-center text-sm text-gray-400">No growth data available.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.userGrowth}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="month" stroke="#94a3b8" tick={{ fontSize: 12 }} />
                <YAxis stroke="#94a3b8" tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="users" name="Buyers" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="vendors" name="Merchants" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminAnalytics;
