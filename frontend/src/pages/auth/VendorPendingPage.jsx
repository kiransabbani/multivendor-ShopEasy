import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const VendorPendingPage = () => {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
        <div className="w-14 h-14 mx-auto rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">
          <Clock className="w-7 h-7" />
        </div>
        <h1 className="mt-5 text-2xl font-bold text-gray-900">Application under review</h1>
        <p className="mt-3 text-sm text-gray-600">
          Thanks{user?.name ? `, ${user.name}` : ''}. Your vendor application is pending admin approval.
          You will be able to access the vendor dashboard after approval.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link to="/" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700">
            Return to ShopEasy
          </Link>
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 rounded-lg border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 inline-flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </div>
    </div>
  );
};

export default VendorPendingPage;
