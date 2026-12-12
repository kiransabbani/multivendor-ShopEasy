import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, LockKeyhole, Mail, ShoppingBag } from 'lucide-react';
import toast from 'react-hot-toast';
import { authAPI } from '../../services/api';
import { PASSWORD_PATTERN, PASSWORD_REQUIREMENTS, isPasswordValid } from '../../utils/passwordPolicy';

const ForgotPasswordPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [step, setStep] = useState('email');
  const [loading, setLoading] = useState(false);

  const handleRequestCode = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const response = await authAPI.requestPasswordReset({ email });
      setStep('reset');
      toast.success(response.data?.message || 'Check your email for a reset code');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not request a password reset code');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();
    if (!isPasswordValid(newPassword)) {
      toast.error(PASSWORD_REQUIREMENTS);
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const response = await authAPI.resetPassword({ email, otp, newPassword });
      toast.success(response.data?.message || 'Password reset successfully');
      navigate('/login', { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not reset your password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center bg-gray-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-8 shadow-sm">
        <Link to="/login" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-blue-600">
          <ArrowLeft className="h-4 w-4" /> Back to login
        </Link>

        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            {step === 'email' ? <Mail className="h-6 w-6" /> : <KeyRound className="h-6 w-6" />}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {step === 'email' ? 'Reset your password' : 'Set a new password'}
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              {step === 'email' ? 'We’ll email you a one-time reset code.' : `Enter the code sent to ${email}.`}
            </p>
          </div>
        </div>

        {step === 'email' ? (
          <form onSubmit={handleRequestCode} className="space-y-5">
            <div>
              <label htmlFor="reset-email" className="mb-1.5 block text-sm font-semibold text-gray-700">Email address</label>
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={event => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="input w-full"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50">
              {loading ? 'Sending code...' : 'Send reset code'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-5">
            <div>
              <label htmlFor="reset-otp" className="mb-1.5 block text-sm font-semibold text-gray-700">6-digit email code</label>
              <input
                id="reset-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={otp}
                onChange={event => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="input w-full"
              />
            </div>
            <div>
              <label htmlFor="new-password" className="mb-1.5 block text-sm font-semibold text-gray-700">New password</label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                pattern={PASSWORD_PATTERN}
                title={PASSWORD_REQUIREMENTS}
                required
                value={newPassword}
                onChange={event => setNewPassword(event.target.value)}
                className="input w-full"
              />
              <p className="mt-1 text-xs text-gray-500">{PASSWORD_REQUIREMENTS}</p>
            </div>
            <div>
              <label htmlFor="confirm-password" className="mb-1.5 block text-sm font-semibold text-gray-700">Confirm new password</label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                pattern={PASSWORD_PATTERN}
                title={PASSWORD_REQUIREMENTS}
                required
                value={confirmPassword}
                onChange={event => setConfirmPassword(event.target.value)}
                className="input w-full"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary flex w-full items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50">
              <LockKeyhole className="h-4 w-4" />
              {loading ? 'Updating password...' : 'Set new password'}
            </button>
            <button
              type="button"
              onClick={() => setStep('email')}
              className="w-full text-sm font-medium text-blue-600 hover:text-blue-700"
            >
              Use a different email
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-gray-100 pt-5 text-center">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-blue-600">
            <ShoppingBag className="h-4 w-4" /> Return to ShopEasy
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
