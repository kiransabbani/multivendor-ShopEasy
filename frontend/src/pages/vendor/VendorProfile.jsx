import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { vendorAPI } from '../../services/api';
import { Store, Mail, MapPin, Save, ShieldCheck, User, Phone, Building2, Copy, RotateCcw, CheckCircle2, Clock3 } from 'lucide-react';
import toast from 'react-hot-toast';

const VendorProfile = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [vendor, setVendor] = useState(null);
  const [initialData, setInitialData] = useState(null);

  const [formData, setFormData] = useState({
    storeName: '',
    storeDescription: '',
    ownerName: '',
    contactEmail: '',
    contactPhone: '',
    street: '',
    city: '',
    state: '',
    zipCode: '',
  });

  useEffect(() => {
    const fetchVendorData = async () => {
      setPageLoading(true);
      try {
        const res = await vendorAPI.getProfile();
        const profile = res.data?.data || res.data?.vendor || res.data;
        if (profile) {
          setVendor(profile);
          const nextData = {
            storeName: profile.storeName || '',
            storeDescription: profile.storeDescription || '',
            ownerName: profile.user?.name || user?.name || '',
            contactEmail: profile.contactEmail || profile.user?.email || user?.email || '',
            contactPhone: profile.contactPhone || '',
            street: profile.address?.street || '',
            city: profile.address?.city || '',
            state: profile.address?.state || '',
            zipCode: profile.address?.pincode || '',
          };
          setFormData(nextData);
          setInitialData(nextData);
        }
      } catch (error) {
        toast.error(error.response?.data?.message || 'Failed to load store profile.');
        setFormData({
          storeName: user?.vendor?.storeName || '',
          storeDescription: user?.vendor?.storeDescription || '',
          ownerName: user?.name || '',
          contactEmail: user?.email || '',
          contactPhone: '',
          street: '',
          city: '',
          state: '',
          zipCode: '',
        });
      } finally {
        setPageLoading(false);
      }
    };

    fetchVendorData();
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await vendorAPI.updateProfile({
        storeName: formData.storeName,
        storeDescription: formData.storeDescription,
        contactEmail: formData.contactEmail,
        contactPhone: formData.contactPhone,
        address: {
          street: formData.street,
          city: formData.city,
          state: formData.state,
          pincode: formData.zipCode,
        }
      });
      const updated = res.data?.data;
      if (updated) setVendor(updated);
      setInitialData({ ...formData });
      toast.success('Store profile updated successfully!');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update store profile.');
    } finally {
      setLoading(false);
    }
  };

  const completionFields = [
    formData.storeName,
    formData.storeDescription,
    formData.contactEmail,
    formData.contactPhone,
    formData.street,
    formData.city,
    formData.state,
    formData.zipCode,
  ];
  const completion = Math.round(
    (completionFields.filter(value => value?.trim()).length / completionFields.length) * 100
  );
  const isDirty = initialData
    ? JSON.stringify(initialData) !== JSON.stringify(formData)
    : false;
  const storefrontId = vendor?._id || user?.vendorId || '';
  const status = vendor?.status || user?.vendor?.status;
  const isVerified = status === 'approved' || status === 'active';

  const copyStorefrontId = async () => {
    if (!storefrontId) return;
    await navigator.clipboard.writeText(storefrontId);
    toast.success('Storefront ID copied');
  };

  const resetForm = () => {
    if (initialData) setFormData({ ...initialData });
  };

  if (pageLoading) {
    return (
      <div className="max-w-6xl mx-auto space-y-6 animate-pulse">
        <div className="h-8 w-64 rounded-lg bg-gray-200" />
        <div className="h-4 w-96 max-w-full rounded bg-gray-100" />
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-6">
          <div className="h-[640px] rounded-2xl bg-gray-100" />
          <div className="h-48 rounded-2xl bg-gray-100" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Store Profile & Settings</h1>
        <p className="text-sm text-gray-500 mt-1">
          Manage your storefront identity, business contact info, and warehouse location.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-6 items-start">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 overflow-hidden">
          {/* Banner Card */}
          <div className="relative overflow-hidden bg-gradient-to-r from-blue-700 via-indigo-700 to-violet-700 p-6 sm:p-8 text-white">
            <div className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10" />
            <div className="relative flex flex-col sm:flex-row items-center gap-5">
              <div className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white text-3xl font-black shadow-xl">
                {formData.storeName ? formData.storeName.charAt(0).toUpperCase() : 'S'}
              </div>
              <div className="text-center sm:text-left min-w-0 flex-1">
                <h2 className="text-2xl font-black truncate">{formData.storeName || 'Vendor Store'}</h2>
                {storefrontId && (
                  <button type="button" onClick={copyStorefrontId} className="mt-1 inline-flex items-center gap-2 text-blue-100 hover:text-white text-xs sm:text-sm transition-colors">
                    <span>Storefront ID:</span>
                    <span className="font-mono truncate max-w-52">{storefrontId}</span>
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                )}
                <div className={`inline-flex items-center gap-1.5 mt-3 px-2.5 py-1 rounded-full text-xs font-semibold ${isVerified ? 'bg-emerald-400/20 text-emerald-100' : 'bg-amber-400/20 text-amber-100'}`}>
                  {isVerified ? <ShieldCheck className="w-4 h-4" /> : <Clock3 className="w-4 h-4" />}
                  {isVerified ? 'Verified Seller' : status ? `${status.charAt(0).toUpperCase()}${status.slice(1)} Seller` : 'Seller Account'}
                </div>
              </div>
            </div>
          </div>

          {/* Profile Form */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
          <div>
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4 pb-2 border-b border-gray-100 flex items-center gap-2">
              <Store className="w-4 h-4 text-blue-600" /> Basic Store Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  Store Public Name *
                </label>
                <input 
                  type="text" 
                  required
                  value={formData.storeName} 
                  onChange={(e) => setFormData({ ...formData, storeName: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  Owner / Representative
                </label>
                <input 
                  type="text" 
                  value={formData.ownerName} 
                  readOnly
                  className="w-full px-3.5 py-2.5 border border-gray-200 bg-gray-50 rounded-xl text-sm text-gray-600 outline-none"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                About Your Store (Storefront Bio)
              </label>
              <textarea 
                rows="4" 
                maxLength={500}
                value={formData.storeDescription}
                onChange={(e) => setFormData({ ...formData, storeDescription: e.target.value })}
                placeholder="Describe your brand, return policies, and product quality..."
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none"
              />
              <p className="mt-1 text-right text-xs text-gray-400">{formData.storeDescription.length}/500</p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4 pb-2 border-b border-gray-100 flex items-center gap-2">
              <Mail className="w-4 h-4 text-indigo-600" /> Contact Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  Support Email
                </label>
                <input 
                  type="email" 
                  value={formData.contactEmail} 
                  onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  Business Phone
                </label>
                <input 
                  type="tel" 
                  value={formData.contactPhone} 
                  onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4 pb-2 border-b border-gray-100 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-rose-600" /> Dispatch & Warehouse Address
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  Street Address
                </label>
                <input 
                  type="text" 
                  value={formData.street} 
                  onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    City
                  </label>
                  <input 
                    type="text" 
                    value={formData.city} 
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    State
                  </label>
                  <input 
                    type="text" 
                    value={formData.state} 
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    ZIP / Postal Code
                  </label>
                  <input 
                    type="text" 
                    value={formData.zipCode} 
                    onChange={(e) => setFormData({ ...formData, zipCode: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-gray-400">
              {isDirty ? 'You have unsaved changes.' : 'All changes are saved.'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetForm}
                disabled={!isDirty || loading}
                className="inline-flex items-center px-4 py-2.5 border border-gray-200 text-gray-700 text-sm font-semibold rounded-xl hover:bg-gray-50 disabled:opacity-40"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Reset
              </button>
              <button 
                type="submit" 
                disabled={loading || !isDirty || !formData.storeName.trim()}
                className="inline-flex items-center px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-sm hover:shadow transition-all disabled:opacity-50"
              >
                <Save className="w-4 h-4 mr-2" />
                {loading ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900">Profile completion</h3>
              <span className="text-sm font-black text-blue-600">{completion}%</span>
            </div>
            <div className="mt-3 h-2 rounded-full bg-gray-100 overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all" style={{ width: `${completion}%` }} />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-gray-500">
              Complete your store details to build customer trust and reduce support issues.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm">
            <h3 className="text-sm font-bold text-gray-900 mb-3">Account status</h3>
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isVerified ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                {isVerified ? <CheckCircle2 className="w-5 h-5" /> : <Clock3 className="w-5 h-5" />}
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">{isVerified ? 'Seller verified' : 'Verification pending'}</p>
                <p className="text-xs text-gray-500">{isVerified ? 'Storefront is active' : 'Awaiting account review'}</p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default VendorProfile;
