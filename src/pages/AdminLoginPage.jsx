import { useState } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../context/AdminAuthContext';
import { resolvePharmacyLogo } from '../utils/logoUtils';

export function AdminLoginPage() {
  const { admin, loading, login } = useAdminAuth();
  const [form, setForm] = useState({ username: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  if (!loading && admin) return <Navigate to="/admin/dashboard" replace />;

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login({ ...form, mfa_code: mfaCode });
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      if (err.response?.data?.mfa_required) {
        setMfaRequired(true);
        setError('');
      } else {
        setError('Invalid username or password.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[32px] border border-white/10 bg-slate-900 shadow-2xl md:grid-cols-[1fr_420px]">
        <div className="hidden flex-col justify-between bg-gradient-to-br from-emerald-700 via-teal-800 to-slate-950 p-10 text-white md:flex">
          <div className="flex items-center gap-3">
            <img src={resolvePharmacyLogo()} alt="" className="h-12 w-12 rounded-2xl object-cover" />
            <span className="text-xl font-bold">GenPharma</span>
          </div>
          <div>
            <ShieldCheck className="mb-5 h-10 w-10 text-emerald-300" />
            <h1 className="text-4xl font-semibold leading-tight">Platform administration</h1>
            <p className="mt-4 max-w-md text-sm leading-6 text-emerald-100/80">Secure operations for pharmacy networks, subscriptions and platform governance.</p>
          </div>
          <p className="text-xs text-emerald-100/60">Super Admin console</p>
        </div>
        <div className="bg-white p-8 md:p-10">
          <div className="mb-8 md:hidden">
            <img src={resolvePharmacyLogo()} alt="" className="h-12 w-12 rounded-2xl object-cover" />
          </div>
          <p className="text-sm font-semibold text-emerald-700">SUPER ADMIN</p>
          <h2 className="mt-2 text-3xl font-semibold text-slate-900">Sign in</h2>
          <p className="mt-2 text-sm text-slate-500">Use your platform administrator credentials.</p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Username</label>
              <input
                autoComplete="username"
                required
                value={form.username}
                onChange={(event) => setForm({ ...form, username: event.target.value })}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none ring-emerald-600 focus:ring-2"
                placeholder="Administrator username"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Password</label>
              <div className="relative">
                <input
                  autoComplete="current-password"
                  required
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 pr-12 outline-none ring-emerald-600 focus:ring-2"
                  placeholder="Enter password"
                />
                <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
            {mfaRequired && (
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">Authenticator code</label>
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  value={mfaCode}
                  onChange={(event) => setMfaCode(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none ring-emerald-600 focus:ring-2"
                  placeholder="6-digit code"
                />
              </div>
            )}
            {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
            <button disabled={submitting} className="w-full rounded-xl bg-emerald-700 px-4 py-3 font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
