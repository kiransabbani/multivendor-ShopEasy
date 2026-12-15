import React, { useState, useEffect, useCallback } from 'react';
import { Factory, CheckCircle2, Play } from 'lucide-react';
import { productionAPI } from '../../services/api';
import Modal from '../../components/common/Modal';
import EmptyState from '../../components/common/EmptyState';
import { CardSkeleton } from '../../components/common/SkeletonLoader';
import toast from 'react-hot-toast';
import { useRealtime } from '../../context/RealtimeContext';

const normalizePlan = (plan) => ({
  ...plan,
  name: plan.product?.name || plan.name || 'Product',
  current: plan.product?.stock ?? plan.currentStock ?? plan.current ?? 0,
  required: plan.recommendedProduction ?? plan.requiredProduction ?? plan.required ?? 0,
  capacity: plan.productionCapacity ?? plan.capacity ?? 0,
  hike: String(plan.hikeLabel || plan.hike || 'no_increase').toUpperCase(),
  status: String(plan.status || 'pending').toLowerCase() === 'in_progress'
    ? 'started'
    : String(plan.status || 'pending').toLowerCase()
});

const VendorProduction = () => {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const { socket, connected } = useRealtime();

  // Modify Modal State
  const [isModifyOpen, setIsModifyOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [modifiedQuantity, setModifiedQuantity] = useState('');

  const fetchPlans = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const res = await productionAPI.getVendorProduction();
      const list = res.data?.data || res.data?.plans || res.data || [];
      if (!Array.isArray(list)) throw new Error('The server returned an invalid production queue.');
      setPlans(list.map(normalizePlan));
    } catch (error) {
      const message = error.response?.data?.message || error.response?.data?.error || error.message || 'Failed to load production plans';
      if (showLoading) setPlans([]);
      toast.error(message);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  useEffect(() => {
    if (!socket) return undefined;
    const handleProductionUpdate = () => fetchPlans(false);
    const handleInventoryUpdate = ({ products: updates = [] }) => {
      const planProductIds = new Set(plans.map(plan => String(plan.product?._id || plan.product)));
      if (updates.some(update => planProductIds.has(String(update.productId)))) {
        fetchPlans(false);
      }
    };
    const handleOrderUpdate = () => fetchPlans(false);

    socket.on('production:updated', handleProductionUpdate);
    socket.on('forecast:updated', handleOrderUpdate);
    socket.on('inventory:updated', handleInventoryUpdate);
    socket.on('order:created', handleOrderUpdate);
    socket.on('order:updated', handleOrderUpdate);
    return () => {
      socket.off('production:updated', handleProductionUpdate);
      socket.off('forecast:updated', handleOrderUpdate);
      socket.off('inventory:updated', handleInventoryUpdate);
      socket.off('order:created', handleOrderUpdate);
      socket.off('order:updated', handleOrderUpdate);
    };
  }, [fetchPlans, plans, socket]);

  useEffect(() => {
    if (connected) fetchPlans(false);
  }, [connected, fetchPlans]);

  const handleUpdateAction = async (planId, action) => {
    setActionLoading(true);
    try {
      const response = await productionAPI.updateAction(planId, action);
      const updatedPlan = normalizePlan(response.data?.data || {});
      setPlans(current => current.map(plan => plan._id === planId ? updatedPlan : plan));
      toast.success(action === 'started' ? 'Production run started' : 'Production completed and stock updated');
    } catch (error) {
      toast.error(error.response?.data?.message || error.response?.data?.error || 'Failed to update production status');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenModify = (plan) => {
    setSelectedPlan(plan);
    setModifiedQuantity(plan.required);
    setIsModifyOpen(true);
  };

  const handleSaveModify = async (e) => {
    e.preventDefault();
    const quantity = Number(modifiedQuantity);
    if (!selectedPlan || !Number.isInteger(quantity) || quantity <= 0) {
      toast.error('Enter a positive whole-number production quantity');
      return;
    }

    setActionLoading(true);
    try {
      const response = await productionAPI.updateTarget(selectedPlan._id, quantity);
      const updatedPlan = normalizePlan(response.data?.data || {});
      setPlans(current => current.map(plan => plan._id === selectedPlan._id ? updatedPlan : plan));
      toast.success(`Production batch updated to ${quantity} units`);
      setIsModifyOpen(false);
    } catch (error) {
      toast.error(error.response?.data?.message || error.response?.data?.error || 'Failed to save production target');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Production Queue</h1>
          <p className="text-sm text-gray-500 mt-1">
            Track order-based replenishment plans: adjust pending batch sizes, start production, and restock inventory when complete.
          </p>
        </div>
        <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
          connected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
        }`}>
          <span className={`h-2 w-2 rounded-full ${connected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          {connected ? 'Live updates on' : 'Reconnecting'}
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : plans.length === 0 ? (
        <EmptyState
          icon={Factory}
          title="No active production orders"
          description="Run an order-based demand forecast to create a replenishment plan when stock is below its target."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plans.map((prod) => {
            const isCompleted = prod.status === 'completed';
            const inProgress = prod.status === 'started';

            return (
              <div 
                key={prod._id} 
                className={`bg-white rounded-2xl shadow-sm border p-6 flex flex-col justify-between transition-all ${
                  isCompleted 
                    ? 'border-emerald-200/80 bg-emerald-50/10' 
                    : inProgress 
                    ? 'border-blue-200/80 ring-1 ring-blue-100' 
                    : 'border-gray-200/80'
                }`}
              >
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="font-bold text-base text-gray-900 leading-snug">{prod.name}</h3>
                      <span className={`inline-block mt-2 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                        prod.hike === 'CRITICAL'
                          ? 'bg-rose-100 text-rose-800'
                          : prod.hike === 'HIGH'
                            ? 'bg-amber-100 text-amber-800'
                            : prod.hike === 'MODERATE'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-gray-100 text-gray-700'
                      }`}>
                        {prod.hike.replace('_', ' ')} PRIORITY
                      </span>
                    </div>
                    <div className={`p-2 rounded-xl ${inProgress ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-500'}`}>
                      <Factory className="w-5 h-5" />
                    </div>
                  </div>
                  
                  <div className="space-y-2.5 mb-6 text-sm bg-gray-50/60 p-3.5 rounded-xl border border-gray-100">
                    <div className="flex justify-between">
                      <span className="text-gray-500 text-xs">Current Stock:</span> 
                      <span className={`font-bold ${prod.current <= (prod.safetyStock || 10) ? 'text-rose-600' : 'text-gray-900'}`}>
                        {prod.current} units
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500 text-xs">Required Batch:</span> 
                      <span className="font-black text-blue-600">
                        {prod.required} units
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500 text-xs">Daily Assembly Rate:</span> 
                      <span className="font-medium text-gray-700">{prod.capacity} units/day</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-gray-200/60">
                      <span className="text-gray-500 text-xs">Status:</span> 
                      <span className={`text-xs font-bold uppercase ${
                        isCompleted ? 'text-emerald-600' : inProgress ? 'text-blue-600' : 'text-amber-600'
                      }`}>
                        {prod.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex space-x-2 border-t border-gray-100 pt-4">
                  {prod.status === 'pending' || prod.status === 'accepted' ? (
                    <button 
                      disabled={actionLoading}
                      onClick={() => handleUpdateAction(prod._id, 'started')}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" /> Start Run
                    </button>
                  ) : inProgress ? (
                    <button 
                      disabled={actionLoading}
                      onClick={() => handleUpdateAction(prod._id, 'completed')}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Mark Complete
                    </button>
                  ) : (
                    <div className="flex-1 bg-emerald-50 text-emerald-700 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 border border-emerald-200">
                      <CheckCircle2 className="w-4 h-4" /> Stock Restocked
                    </div>
                  )}
                  
                  {prod.status === 'pending' && (
                    <button 
                      onClick={() => handleOpenModify(prod)}
                      disabled={actionLoading}
                      className="px-3.5 py-2 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      Modify
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modify Quantity Modal */}
      <Modal
        isOpen={isModifyOpen}
        onClose={() => setIsModifyOpen(false)}
        title={`Adjust Production Target: ${selectedPlan?.name}`}
        size="md"
      >
        <form onSubmit={handleSaveModify} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Production Quantity (units)
            </label>
            <input 
              type="number"
              min="1"
              step="1"
              required
              value={modifiedQuantity}
              onChange={(e) => setModifiedQuantity(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none font-bold text-gray-900"
            />
            <p className="text-xs text-gray-500 mt-1.5">
              Estimated completion time at {selectedPlan?.capacity || 1} units/day: ~{Math.ceil((Number(modifiedQuantity) || 0) / (selectedPlan?.capacity || 1))} work days.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setIsModifyOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-xl text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors"
            >
              {actionLoading ? 'Saving...' : 'Save Target'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default VendorProduction;
