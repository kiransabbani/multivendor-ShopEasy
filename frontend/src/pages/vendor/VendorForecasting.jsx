import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { AlertTriangle, TrendingUp, Box, RefreshCw, CheckCircle, TrendingDown, Factory } from 'lucide-react';
import { productsAPI, forecastingAPI } from '../../services/api';
import toast from 'react-hot-toast';

const formatDate = (date) => new Date(date).toLocaleDateString('en-IN', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC'
});

const VendorForecasting = () => {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [forecast, setForecast] = useState(null);
  const [productsLoading, setProductsLoading] = useState(true);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [isForecasting, setIsForecasting] = useState(false);
  const [productsError, setProductsError] = useState('');
  const [forecastError, setForecastError] = useState('');

  const fetchProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError('');
    try {
      const response = await productsAPI.getVendorProducts();
      const list = response.data?.data || response.data?.products || response.data || [];
      if (!Array.isArray(list)) throw new Error('The server returned an invalid product list.');
      setProducts(list);
      setSelectedProductId(current => list.some(product => product._id === current)
        ? current
        : list[0]?._id || '');
    } catch (error) {
      const message = error.response?.data?.message || error.response?.data?.error || error.message || 'Failed to load products';
      setProductsError(message);
      toast.error(message);
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    if (!selectedProductId) {
      setForecast(null);
      setForecastError('');
      return undefined;
    }

    let active = true;
    setForecast(null);
    setForecastError('');
    setForecastLoading(true);
    forecastingAPI.getForecast(selectedProductId)
      .then(response => {
        if (active) setForecast(response.data?.data || null);
      })
      .catch(error => {
        if (!active) return;
        if (error.response?.status !== 404) {
          setForecastError(error.response?.data?.message || error.response?.data?.error || 'Failed to load the saved forecast');
        }
      })
      .finally(() => {
        if (active) setForecastLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedProductId]);

  const currentProduct = products.find(product => product._id === selectedProductId);
  const chartData = useMemo(() => {
    if (!forecast) return [];
    const history = (forecast.historicalSales || []).slice(-30).map(day => ({
      day: formatDate(day.date),
      actual: day.quantity
    }));
    const predicted = (forecast.dailyForecasts || []).map(day => ({
      day: formatDate(day.date),
      predicted: day.predicted
    }));
    return [...history, ...predicted];
  }, [forecast]);

  const currentStock = Number(currentProduct?.stock) || 0;
  const safetyStock = Number(currentProduct?.safetyStock ?? 20);
  const leadTime = Number(currentProduct?.leadTime) || 7;
  const averageDailyDemand = Number(forecast?.avgDailyDemand) || 0;
  const daysUntilStockout = averageDailyDemand > 0
    ? Math.ceil(currentStock / averageDailyDemand)
    : null;
  const stockoutRisk = !forecast
    ? 'NO FORECAST'
    : averageDailyDemand === 0
      ? 'NO RECENT SALES'
      : daysUntilStockout <= leadTime
        ? 'HIGH'
        : daysUntilStockout <= leadTime + 7
          ? 'MODERATE'
          : 'LOW';
  const recommendation = forecast
    ? Math.max(0, Math.ceil(Number(forecast.monthlyForecast || 0) + safetyStock - currentStock))
    : null;
  const trendText = forecast?.trendChangePercent === null || forecast?.trendChangePercent === undefined
    ? forecast?.trend === 'up' ? 'New demand in recent orders' : 'Not enough prior orders to compare'
    : `${forecast.trendChangePercent > 0 ? '+' : ''}${forecast.trendChangePercent}% vs previous 30 days`;

  const handleRunForecast = async () => {
    if (!selectedProductId) return;
    setIsForecasting(true);
    setForecastError('');
    try {
      const response = await forecastingAPI.runForecast(selectedProductId);
      const result = response.data?.data;
      if (!result) throw new Error('The server did not return a forecast.');
      setForecast(result);
      toast.success('Forecast calculated from actual orders');
    } catch (error) {
      const message = error.response?.data?.message || error.response?.data?.error || error.message || 'Failed to run forecast';
      setForecastError(message);
      toast.error(message);
    } finally {
      setIsForecasting(false);
    }
  };

  if (productsLoading) {
    return <div className="flex min-h-64 items-center justify-center text-sm text-gray-500">Loading products...</div>;
  }

  if (productsError) {
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-white p-8 text-center">
        <p className="text-sm text-red-700">{productsError}</p>
        <button onClick={fetchProducts} className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white">
          Try again
        </button>
      </div>
    );
  }

  if (!currentProduct) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-gray-900">No products available</h1>
        <p className="mt-2 text-sm text-gray-500">Add a product before running a demand forecast.</p>
        <button onClick={() => navigate('/vendor/products')} className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white">
          Manage Products
        </button>
      </div>
    );
  }

  const isHighRisk = stockoutRisk === 'HIGH';
  const trendIcon = forecast?.trend === 'down' ? TrendingDown : TrendingUp;
  const TrendIcon = trendIcon;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Order-Based Demand Forecast</h1>
          <p className="text-sm text-gray-500 mt-1">
            Estimate future demand from actual product orders in the last 90 days.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center space-x-2 bg-white px-3 py-2 rounded-xl border border-gray-200 shadow-sm">
            <label htmlFor="forecast-product" className="text-xs text-gray-500 font-semibold uppercase">Product:</label>
            <select
              id="forecast-product"
              value={selectedProductId}
              onChange={event => setSelectedProductId(event.target.value)}
              className="border-none bg-transparent font-semibold text-sm text-blue-600 focus:ring-0 outline-none max-w-xs truncate"
            >
              {products.map(product => (
                <option key={product._id} value={product._id}>{product.name}</option>
              ))}
            </select>
          </div>

          <button
            onClick={handleRunForecast}
            disabled={isForecasting || forecastLoading}
            className="px-3.5 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isForecasting ? 'animate-spin' : ''}`} />
            {isForecasting ? 'Calculating...' : 'Run Forecast'}
          </button>
        </div>
      </div>

      {forecastError && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {forecastError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10"><Box className="w-16 h-16" /></div>
          <p className="text-gray-500 text-xs font-semibold uppercase tracking-wider">Current On-Hand</p>
          <p className="text-3xl font-bold mt-2 text-gray-900">{currentStock} units</p>
          <p className={`text-xs mt-2 flex items-center font-medium ${currentStock <= safetyStock ? 'text-rose-600' : 'text-emerald-600'}`}>
            {currentStock <= safetyStock
              ? <><TrendingDown className="w-4 h-4 mr-1" /> At or below safety stock</>
              : <><CheckCircle className="w-4 h-4 mr-1" /> Above safety stock</>}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10"><TrendingUp className="w-16 h-16" /></div>
          <p className="text-gray-500 text-xs font-semibold uppercase tracking-wider">30-Day Order Forecast</p>
          <p className="text-3xl font-bold mt-2 text-blue-600">{forecast ? `${forecast.monthlyForecast} units` : '—'}</p>
          <p className="text-xs text-gray-500 mt-2 flex items-center font-medium">
            {forecast ? <><TrendIcon className="w-4 h-4 mr-1" /> {trendText}</> : 'Run a forecast to see order-based demand'}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10"><AlertTriangle className="w-16 h-16" /></div>
          <p className="text-gray-500 text-xs font-semibold uppercase tracking-wider">Stockout Risk</p>
          <p className={`text-2xl font-bold mt-2 ${
            isHighRisk ? 'text-rose-600' : stockoutRisk === 'MODERATE' ? 'text-amber-500' : 'text-gray-700'
          }`}>
            {stockoutRisk}
          </p>
          <p className="text-xs mt-2 font-medium text-gray-500">
            {daysUntilStockout === null
              ? 'Based on recorded order velocity'
              : daysUntilStockout === 0
                ? 'Current stock is depleted'
                : `Estimated from recent orders: ${daysUntilStockout} days`}
          </p>
        </div>

        <div className="p-5 rounded-2xl shadow-md relative overflow-hidden bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex flex-col justify-between">
          <div className="absolute top-0 right-0 p-4 opacity-20"><Factory className="w-16 h-16" /></div>
          <div>
            <p className="text-blue-100 text-xs font-semibold uppercase tracking-wider">Replenishment Recommendation</p>
            <p className="text-3xl font-black mt-2">{recommendation === null ? '—' : `${recommendation} units`}</p>
          </div>
          <p className="text-xs text-blue-100 mt-2 font-medium">
            {forecast ? 'Forecast demand + safety stock − current inventory' : 'Run a forecast using actual orders'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="border-b border-gray-100 px-6 py-4">
            <h2 className="text-lg font-bold text-gray-900">Orders and Demand Forecast</h2>
            <p className="text-xs text-gray-500 mt-1">Daily actual units ordered and projected demand</p>
          </div>
          <div className="p-6 h-96">
            {forecastLoading || isForecasting ? (
              <div className="h-full flex items-center justify-center text-sm text-gray-500">Loading order data...</div>
            ) : forecast && chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} stroke="#94a3b8" interval="preserveStartEnd" />
                  <YAxis stroke="#94a3b8" allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }} />
                  <Line type="monotone" dataKey="actual" name="Actual Orders" stroke="#3b82f6" strokeWidth={2.5} dot={false} connectNulls={false} />
                  <Line type="monotone" dataKey="predicted" name="Order-Based Forecast" stroke="#10b981" strokeWidth={3} strokeDasharray="5 5" dot={false} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center">
                <Box className="w-10 h-10 text-gray-300 mb-3" />
                <p className="font-semibold text-gray-700">No order-based forecast yet</p>
                <p className="text-sm text-gray-500 mt-1">
                  Run a forecast after this product has orders on at least 7 different days.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-6">
            <div className="flex items-center mb-4">
              <TrendingUp className="w-6 h-6 text-blue-600 mr-2" />
              <h3 className="font-bold text-gray-900">Forecast Basis</h3>
            </div>
            <div className="space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Source</span>
                <span className="font-medium text-gray-900">Placed product orders</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">History window</span>
                <span className="font-medium text-gray-900">{forecast ? `${forecast.historyDays} days` : '90 days'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Days with orders</span>
                <span className="font-medium text-gray-900">{forecast?.orderDays ?? '—'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Units ordered in history</span>
                <span className="font-medium text-gray-900">{forecast?.historicalUnits ?? '—'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Trend</span>
                <span className="font-medium capitalize text-gray-900">{forecast?.trend || '—'}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-6">
            <h3 className="font-bold text-gray-900 mb-4">Replenishment Plan</h3>
            <div className="space-y-3 mb-6">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Forecasted Demand (30d):</span>
                <span className="font-semibold text-gray-900">{forecast ? `${forecast.monthlyForecast} units` : '—'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Safety Stock:</span>
                <span className="font-semibold text-gray-900">{safetyStock} units</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Current On-Hand:</span>
                <span className="font-semibold text-gray-900">{currentStock} units</span>
              </div>
              <div className="border-t border-gray-100 pt-3 flex justify-between items-center">
                <span className="font-bold text-sm text-gray-900">Recommended Production:</span>
                <span className="font-black text-lg text-blue-600">{recommendation === null ? '—' : `${recommendation} units`}</span>
              </div>
            </div>
            <button
              onClick={() => navigate('/vendor/production')}
              className="w-full py-2.5 bg-blue-600 text-white rounded-xl font-medium text-sm hover:bg-blue-700 shadow-sm hover:shadow transition-all flex justify-center items-center"
            >
              Review Production Queue <Factory className="w-4 h-4 ml-2" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VendorForecasting;
