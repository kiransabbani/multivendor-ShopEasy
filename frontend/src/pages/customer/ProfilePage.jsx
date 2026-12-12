import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { MapPin, Package, Heart } from 'lucide-react';
import { ordersAPI, usersAPI, wishlistAPI } from '../../services/api';
import { useRealtime } from '../../context/RealtimeContext';

const ProfilePage = () => {
  const { user, updateUser } = useAuth();
  const { socket } = useRealtime();
  const [isEditing, setIsEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [orderCount, setOrderCount] = useState(null);
  const [wishlistCount, setWishlistCount] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [addresses, setAddresses] = useState(() => user?.addresses || []);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState(
    () => user?.addresses?.find((address) => address.isDefault)?._id || user?.addresses?.[0]?._id || null
  );
  const [addressForm, setAddressForm] = useState({
    street: '',
    city: '',
    state: '',
    pincode: '',
    isDefault: false,
  });
  const [formData, setFormData] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
  });
  const selectedAddress = addresses.find((address) => address._id === selectedAddressId);

  useEffect(() => {
    let isMounted = true;

    const loadAccountOverview = async () => {
      const [ordersResult, wishlistResult] = await Promise.allSettled([
        ordersAPI.getMyOrders(),
        wishlistAPI.get(),
      ]);

      if (!isMounted) return;

      if (ordersResult.status === 'fulfilled') {
        setOrderCount(ordersResult.value.data.data.length);
      } else {
        console.error('Failed to load order count', ordersResult.reason);
        setOrderCount(null);
      }

      if (wishlistResult.status === 'fulfilled') {
        setWishlistCount(wishlistResult.value.data.data.products.length);
      } else {
        console.error('Failed to load wishlist count', wishlistResult.reason);
        setWishlistCount(null);
      }

      if (ordersResult.status === 'rejected' || wishlistResult.status === 'rejected') {
        toast.error('Could not load all account overview totals');
      }

      setOverviewLoading(false);
    };

    loadAccountOverview();
    window.addEventListener('focus', loadAccountOverview);
    socket?.on('order:created', loadAccountOverview);
    socket?.on('order:updated', loadAccountOverview);
    return () => {
      isMounted = false;
      window.removeEventListener('focus', loadAccountOverview);
      socket?.off('order:created', loadAccountOverview);
      socket?.off('order:updated', loadAccountOverview);
    };
  }, [socket]);

  const handleAddAddress = async (event) => {
    event.preventDefault();
    setSavingAddress(true);
    try {
      const response = await usersAPI.addAddress(addressForm);
      const savedAddresses = response.data.data;
      setAddresses(savedAddresses);
      setSelectedAddressId(savedAddresses[savedAddresses.length - 1]?._id || null);
      setAddressForm({ street: '', city: '', state: '', pincode: '', isDefault: false });
      setShowAddressForm(false);
      toast.success('Address saved successfully');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save address');
    } finally {
      setSavingAddress(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const response = await usersAPI.updateProfile(formData);
      const updatedUser = response.data.data;
      updateUser(updatedUser);
      setFormData({ name: updatedUser.name || '', phone: updatedUser.phone || '' });
      toast.success('Profile updated successfully');
      setIsEditing(false);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="bg-gray-50 min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">My Account</h1>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="md:col-span-1 space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 text-center">
              <div className="w-24 h-24 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 text-3xl font-bold mx-auto mb-4">
                {user?.name?.charAt(0) || 'U'}
              </div>
              <h2 className="text-xl font-bold text-gray-900">{user?.name}</h2>
              <p className="text-gray-500">{user?.email}</p>
            </div>
            
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h3 className="font-bold text-gray-900 mb-4">Account Overview</h3>
              <div className="space-y-4">
                <div className="flex items-center text-gray-600">
                  <Package className="w-5 h-5 mr-3 text-blue-500" />
                  <span>{overviewLoading ? 'Loading orders...' : `${orderCount ?? 'Unavailable'} Total Orders`}</span>
                </div>
                <div className="flex items-center text-gray-600">
                  <Heart className="w-5 h-5 mr-3 text-red-500" />
                  <span>{overviewLoading ? 'Loading wishlist...' : `${wishlistCount ?? 'Unavailable'} Wishlist Items`}</span>
                </div>
                <div className="flex items-center text-gray-600">
                  <MapPin className="w-5 h-5 mr-3 text-green-500" />
                  <span>{addresses.length} Saved Addresses</span>
                </div>
              </div>
            </div>
          </div>

          <div className="md:col-span-2 space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-gray-900">Personal Information</h2>
                {!isEditing && (
                  <button onClick={() => setIsEditing(true)} className="text-blue-600 font-medium hover:underline text-sm">
                    Edit Profile
                  </button>
                )}
              </div>
              
              {isEditing ? (
                <form onSubmit={handleSave} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                      <input type="text" className="input" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                      <input type="text" className="input" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                    <input type="email" className="input bg-gray-50" value={user?.email || ''} readOnly disabled />
                    <p className="text-xs text-gray-500 mt-1">Email address cannot be changed.</p>
                  </div>
                  <div className="flex justify-end space-x-3 pt-4">
                    <button type="button" onClick={() => setIsEditing(false)} className="btn-secondary">Cancel</button>
                    <button type="submit" className="btn-primary" disabled={savingProfile}>
                      {savingProfile ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4 text-gray-600">
                  <div className="grid grid-cols-3 py-3 border-b border-gray-50">
                    <span className="font-medium text-gray-900">Full Name</span>
                    <span className="col-span-2">{user?.name}</span>
                  </div>
                  <div className="grid grid-cols-3 py-3 border-b border-gray-50">
                    <span className="font-medium text-gray-900">Email Address</span>
                    <span className="col-span-2">{user?.email}</span>
                  </div>
                  <div className="grid grid-cols-3 py-3 border-b border-gray-50">
                    <span className="font-medium text-gray-900">Phone Number</span>
                    <span className="col-span-2">{user?.phone || 'Not provided'}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-gray-900">Saved Addresses</h2>
                <button
                  type="button"
                  onClick={() => setShowAddressForm((isOpen) => !isOpen)}
                  className="text-blue-600 font-medium hover:underline text-sm"
                >
                  {showAddressForm ? 'Cancel' : '+ Add New'}
                </button>
              </div>

              {showAddressForm && (
                <form onSubmit={handleAddAddress} className="mb-6 rounded-lg border border-gray-200 p-4 space-y-4">
                  <h3 className="font-semibold text-gray-900">Add a new address</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label htmlFor="address-street" className="block text-sm font-medium text-gray-700 mb-1">Street Address</label>
                      <input
                        id="address-street"
                        className="input"
                        value={addressForm.street}
                        onChange={(event) => setAddressForm({ ...addressForm, street: event.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="address-city" className="block text-sm font-medium text-gray-700 mb-1">City</label>
                      <input
                        id="address-city"
                        className="input"
                        value={addressForm.city}
                        onChange={(event) => setAddressForm({ ...addressForm, city: event.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="address-state" className="block text-sm font-medium text-gray-700 mb-1">State</label>
                      <input
                        id="address-state"
                        className="input"
                        value={addressForm.state}
                        onChange={(event) => setAddressForm({ ...addressForm, state: event.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="address-pincode" className="block text-sm font-medium text-gray-700 mb-1">PIN Code</label>
                      <input
                        id="address-pincode"
                        className="input"
                        value={addressForm.pincode}
                        onChange={(event) => setAddressForm({ ...addressForm, pincode: event.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input
                      type="checkbox"
                      checked={addressForm.isDefault}
                      onChange={(event) => setAddressForm({ ...addressForm, isDefault: event.target.checked })}
                    />
                    Set as default address
                  </label>
                  <div className="flex justify-end">
                    <button type="submit" className="btn-primary" disabled={savingAddress}>
                      {savingAddress ? 'Saving...' : 'Save Address'}
                    </button>
                  </div>
                </form>
              )}
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {addresses.length > 0 ? addresses.map((addr, idx) => (
                  <div
                    key={addr._id || idx}
                    className={`border rounded-lg p-4 relative transition-colors ${
                      selectedAddressId === addr._id ? 'border-blue-500 bg-blue-50' : 'border-gray-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedAddressId(addr._id)}
                      aria-pressed={selectedAddressId === addr._id}
                      className="w-full text-left pr-12"
                    >
                      <p className="font-bold text-gray-900 mb-1">
                        Address {idx + 1}
                        {selectedAddressId === addr._id && <span className="ml-2 text-xs font-medium text-blue-600">Selected</span>}
                      </p>
                      <div className="text-sm text-gray-600 space-y-1">
                        <p>{addr.street}</p>
                        <p>{[addr.city, addr.state].filter(Boolean).join(', ')} {addr.pincode}</p>
                      </div>
                    </button>
                    <div className="absolute top-4 right-4 flex space-x-2">
                      <button className="text-blue-600 text-xs font-medium hover:underline">Edit</button>
                    </div>
                  </div>
                )) : (
                  <div className="col-span-2 text-center py-8 bg-gray-50 rounded-lg border border-dashed border-gray-300">
                    <p className="text-gray-500">No saved addresses yet.</p>
                  </div>
                )}
              </div>
              {selectedAddress && (
                <div className="mt-6 rounded-lg border border-blue-100 bg-blue-50 p-4" aria-live="polite">
                  <h3 className="font-semibold text-gray-900 mb-2">Selected Address</h3>
                  <p className="text-sm text-gray-700">{selectedAddress.street}</p>
                  <p className="text-sm text-gray-700">
                    {[selectedAddress.city, selectedAddress.state].filter(Boolean).join(', ')} {selectedAddress.pincode}
                  </p>
                  {selectedAddress.isDefault && <p className="mt-2 text-xs font-medium text-blue-700">Default address</p>}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
