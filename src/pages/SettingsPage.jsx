import { useEffect, useState } from 'react';
import { Moon, Save, Sun } from 'lucide-react';
import { Loader } from '../components/common/Loader';
import { useToast } from '../components/common/ToastProvider';
import { getSettings, updateSettings } from '../services/pharmaService';
import { resolvePharmacyLogo } from '../utils/logoUtils';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

const initialFields = {
  pharmacy_name: '',
  owner_name: '',
  gstin: '',
  drug_license_number: '',
  license_number: '',
  license_expiry_date: '',
  show_drug_classification: false,
  address_line_1: '',
  address_line_2: '',
  city: '',
  state: '',
  pin_code: '',
  phone_number: '',
  email: '',
  website: '',
  logo_url: '',
  invoice_footer: '',
  currency: 'INR',
  timezone: 'Asia/Kolkata',
};

export function SettingsPage() {
  const [form, setForm] = useState(initialFields);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();
  const { isDark, toggleTheme } = useTheme();
  const { changePassword, isDemoMode } = useAuth();
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_new_password: '',
  });
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const data = await getSettings();
        const values = { ...initialFields, ...(data || {}) };
        Object.keys(initialFields).forEach((field) => {
          if (values[field] == null) values[field] = initialFields[field];
        });
        setForm(values);
      } catch (err) {
        showToast(err.response?.data?.message || 'Unable to load settings', 'error');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [showToast]);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      await updateSettings(form);
      showToast('Settings saved', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setPasswordMessage('');
    setPasswordError('');
    if (passwordForm.new_password !== passwordForm.confirm_new_password) {
      setPasswordError('The new passwords do not match.');
      return;
    }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,100}$/.test(passwordForm.new_password)) {
      setPasswordError('Use at least 10 characters with uppercase, lowercase, a number, and a symbol.');
      return;
    }

    setChangingPassword(true);
    try {
      const result = await changePassword(passwordForm);
      setPasswordForm({ current_password: '', new_password: '', confirm_new_password: '' });
      setPasswordMessage(result.message || 'Password changed successfully.');
    } catch (err) {
      setPasswordError(err.response?.data?.details?.[0] || err.response?.data?.message || 'Unable to change password.');
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) return <Loader label="Loading settings" />;

  return (
    <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Pharmacy Settings</h2>
          <p className="text-sm text-slate-500">Manage the profile used across invoices, reports, and pharmacy branding.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        <div className="flex flex-wrap items-center gap-4 rounded-[24px] border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          <img src={resolvePharmacyLogo(form)} alt="Pharmacy logo" className="h-14 w-14 rounded-2xl object-cover" />
          <div>
            <p className="font-semibold text-slate-900">Pharmacy branding</p>
            <p>The saved pharmacy logo is used on invoices and invoice exports. Leave the logo URL blank to use the application logo.</p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>Pharmacy Name</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.pharmacy_name} onChange={(e) => updateField('pharmacy_name', e.target.value)} />
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>Owner Name</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.owner_name} onChange={(e) => updateField('owner_name', e.target.value)} />
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>GSTIN</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.gstin} onChange={(e) => updateField('gstin', e.target.value)} />
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>Drug License Number</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.drug_license_number} onChange={(e) => updateField('drug_license_number', e.target.value)} />
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>Pharmacist License Number</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.license_number} onChange={(e) => updateField('license_number', e.target.value)} />
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>Pharmacist License Expiry</span>
            <input type="date" className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.license_expiry_date || ''} onChange={(e) => updateField('license_expiry_date', e.target.value)} />
          </label>
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700">
            <span>Show Drug Classification on Invoice</span>
            <input type="checkbox" checked={Boolean(form.show_drug_classification)} onChange={(e) => updateField('show_drug_classification', e.target.checked)} className="h-5 w-5 rounded border-slate-300 text-slate-900 focus:ring-slate-900" />
          </div>
          <button type="button" onClick={toggleTheme} className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-sm font-medium text-slate-700">
            <span>{isDark ? 'Dark Mode' : 'Light Mode'}<span className="mt-1 block text-xs font-normal text-slate-500">Use the same theme across PharmaDesk.</span></span>
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>Address Line 1</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.address_line_1} onChange={(e) => updateField('address_line_1', e.target.value)} />
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>Address Line 2</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.address_line_2} onChange={(e) => updateField('address_line_2', e.target.value)} />
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>City</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.city} onChange={(e) => updateField('city', e.target.value)} />
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>State</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.state} onChange={(e) => updateField('state', e.target.value)} />
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>PIN Code</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.pin_code} onChange={(e) => updateField('pin_code', e.target.value)} />
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>Phone Number</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.phone_number} onChange={(e) => updateField('phone_number', e.target.value)} />
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>Email</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.email} onChange={(e) => updateField('email', e.target.value)} />
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>Website</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.website} onChange={(e) => updateField('website', e.target.value)} />
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>Pharmacy Logo URL</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.logo_url || ''} onChange={(e) => updateField('logo_url', e.target.value)} />
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>Currency</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.currency} onChange={(e) => updateField('currency', e.target.value)} />
          </label>
          <label className="space-y-2 text-sm font-medium text-slate-700">
            <span>Timezone</span>
            <input className="w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.timezone} onChange={(e) => updateField('timezone', e.target.value)} />
          </label>
        </div>

        <label className="block space-y-2 text-sm font-medium text-slate-700">
          <span>Invoice Footer</span>
          <textarea className="min-h-24 w-full rounded-2xl border border-slate-200 px-4 py-3" value={form.invoice_footer} onChange={(e) => updateField('invoice_footer', e.target.value)} />
        </label>

        <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-70">
          <Save size={16} /> {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>

      <section className="mt-10 border-t border-slate-200 pt-6">
        <h3 className="text-lg font-semibold text-slate-900">Change Password</h3>
        <p className="mt-1 text-sm text-slate-500">Choose a password with at least 10 characters, including uppercase, lowercase, a number, and a symbol.</p>
        {isDemoMode ? (
          <p className="mt-4 text-sm text-slate-500">Password changes are unavailable in demo mode.</p>
        ) : (
          <form onSubmit={handlePasswordSubmit} className="mt-4 max-w-xl space-y-4">
            <label className="block space-y-2 text-sm font-medium text-slate-700">
              <span>Current Password</span>
              <input required type="password" autoComplete="current-password" value={passwordForm.current_password} onChange={(e) => setPasswordForm({ ...passwordForm, current_password: e.target.value })} className="w-full rounded-2xl border border-slate-200 px-4 py-3" />
            </label>
            <label className="block space-y-2 text-sm font-medium text-slate-700">
              <span>New Password</span>
              <input required minLength={10} type="password" autoComplete="new-password" value={passwordForm.new_password} onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })} className="w-full rounded-2xl border border-slate-200 px-4 py-3" />
            </label>
            <label className="block space-y-2 text-sm font-medium text-slate-700">
              <span>Confirm New Password</span>
              <input required minLength={10} type="password" autoComplete="new-password" value={passwordForm.confirm_new_password} onChange={(e) => setPasswordForm({ ...passwordForm, confirm_new_password: e.target.value })} className="w-full rounded-2xl border border-slate-200 px-4 py-3" />
            </label>
            {passwordError ? <p role="alert" className="text-sm text-rose-600">{passwordError}</p> : null}
            {passwordMessage ? <p role="status" className="text-sm text-emerald-700">{passwordMessage}</p> : null}
            <button type="submit" disabled={changingPassword} className="rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-70">
              {changingPassword ? 'Changing...' : 'Change Password'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
