import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function FirstLoginPasswordChangePage() {
  const { changeInitialPassword } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (form.new_password !== form.confirm_password) {
      setError('The new passwords do not match.');
      return;
    }
    if (form.new_password === form.current_password) {
      setError('Choose a password different from the temporary password.');
      return;
    }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,100}$/.test(form.new_password)) {
      setError('Use at least 10 characters with uppercase, lowercase, a number, and a symbol.');
      return;
    }

    setSaving(true);
    try {
      await changeInitialPassword({
        current_password: form.current_password,
        new_password: form.new_password,
        confirm_new_password: form.confirm_password,
      });
      navigate('/login', { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.details?.[0] || requestError.response?.data?.message || 'Unable to change password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <form onSubmit={submit} className="w-full max-w-md space-y-5 rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">First sign-in</p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">Change your temporary password</h1>
          <p className="mt-2 text-sm text-slate-500">Set a new password before accessing pharmacy data.</p>
        </div>
        <label className="block text-sm font-medium text-slate-700">
          Temporary password
          <input
            required
            minLength={6}
            type="password"
            autoComplete="current-password"
            value={form.current_password}
            onChange={(event) => setForm({ ...form, current_password: event.target.value })}
            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          New password
          <input
            required
            minLength={10}
            type="password"
            autoComplete="new-password"
            value={form.new_password}
            onChange={(event) => setForm({ ...form, new_password: event.target.value })}
            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Confirm new password
          <input
            required
            minLength={10}
            type="password"
            autoComplete="new-password"
            value={form.confirm_password}
            onChange={(event) => setForm({ ...form, confirm_password: event.target.value })}
            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
          />
        </label>
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-xl bg-emerald-700 px-4 py-3 font-semibold text-white disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Change password'}
        </button>
      </form>
    </main>
  );
}
