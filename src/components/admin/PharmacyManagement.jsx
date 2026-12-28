import { useEffect, useMemo, useState } from 'react';
import { Building2, Eye, KeyRound, UserPlus, X } from 'lucide-react';
import adminApi from '../../api/adminClient';
import {
  buildPharmacyRegistrationPayload,
  getPharmacyRegistrationError,
} from '../../utils/pharmacyRegistration';

const EMPTY_FORM = {
  pharmacy_name: '',
  owner_name: '',
  email: '',
  phone: '',
  gstin: '',
  license_no: '',
  license_expiry_date: '',
  username: '',
  password: '',
};

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
}

function PharmacyStatus({ status }) {
  const active = status === 'Active';
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${active ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
      {status || 'No account'}
    </span>
  );
}

export function PharmacyManagement() {
  const [pharmacies, setPharmacies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState('');
  const [formError, setFormError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showRegistration, setShowRegistration] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [generateTemporaryPassword, setGenerateTemporaryPassword] = useState(false);
  const [oneTimeCredentials, setOneTimeCredentials] = useState(null);
  const [details, setDetails] = useState(null);
  const [detailsMode, setDetailsMode] = useState('');
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [statusTarget, setStatusTarget] = useState(null);

  const loadPharmacies = async () => {
    setPageError('');
    try {
      const { data } = await adminApi.get('/pharmacies');
      setPharmacies(data.pharmacies || []);
    } catch (error) {
      setPageError(error.response?.data?.message || 'Unable to load pharmacies.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPharmacies();
  }, []);

  const totals = useMemo(() => ({
    total: pharmacies.length,
    active: pharmacies.filter((pharmacy) => pharmacy.is_active).length,
    suspended: pharmacies.filter((pharmacy) => !pharmacy.is_active).length,
  }), [pharmacies]);

  const filteredPharmacies = pharmacies.filter((pharmacy) => {
    const text = `${pharmacy.pharmacy_name} ${pharmacy.owner_name || ''} ${pharmacy.username || ''}`.toLowerCase();
    const matchesText = text.includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all'
      || (statusFilter === 'active' ? pharmacy.is_active : !pharmacy.is_active);
    return matchesText && matchesStatus;
  });

  const closeRegistration = () => {
    setShowRegistration(false);
    setForm(EMPTY_FORM);
    setFormError('');
    setGenerateTemporaryPassword(false);
  };

  const registerPharmacy = async (event) => {
    event.preventDefault();
    setFormError('');
    const validationError = getPharmacyRegistrationError(form, generateTemporaryPassword);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setSaving(true);
    try {
      const { data } = await adminApi.post(
        '/pharmacies',
        buildPharmacyRegistrationPayload(form, generateTemporaryPassword)
      );
      const pharmacy = {
        ...data.pharmacy,
        user_id: data.account.user_id,
        username: data.account.username,
        role: data.account.role,
        user_is_active: data.account.is_active,
        license_number: data.pharmacy.license_no,
        license_expiry_date: data.account.license_expiry_date,
        account_status: 'Active',
        user_count: 1,
      };
      setPharmacies((items) => [pharmacy, ...items]);
      setOneTimeCredentials(data.credentials);
      closeRegistration();
    } catch (error) {
      setFormError(error.response?.data?.message || 'Unable to register pharmacy.');
    } finally {
      setSaving(false);
    }
  };

  const openDetails = async (pharmacy, mode) => {
    setDetails(pharmacy);
    setDetailsMode(mode);
    setDetailsLoading(true);
    try {
      const { data } = await adminApi.get(`/pharmacies/${pharmacy.pharmacy_id}`);
      setDetails(data.pharmacy);
    } catch (error) {
      setPageError(error.response?.data?.message || 'Unable to load pharmacy details.');
    } finally {
      setDetailsLoading(false);
    }
  };

  const changePharmacyStatus = async () => {
    if (!statusTarget) return;
    const isActive = !statusTarget.is_active;
    try {
      await adminApi.patch(`/pharmacies/${statusTarget.pharmacy_id}/status`, { is_active: isActive });
      setPharmacies((items) => items.map((item) => item.pharmacy_id === statusTarget.pharmacy_id
        ? {
          ...item,
          is_active: isActive,
          account_status: isActive
            ? (item.user_is_active === false ? 'Inactive' : item.user_id ? 'Active' : 'No account')
            : 'Suspended',
        }
        : item));
      setStatusTarget(null);
    } catch (error) {
      setPageError(error.response?.data?.message || 'Unable to update pharmacy status.');
      setStatusTarget(null);
    }
  };

  const dismissCredentials = () => setOneTimeCredentials(null);

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Pharmacies</h2>
          <p className="mt-1 text-sm text-slate-500">Each registered pharmacy has one login account.</p>
        </div>
        <button onClick={() => setShowRegistration(true)} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white">
          <UserPlus className="h-4 w-4" /> Register New Pharmacy
        </button>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {[
          ['Total registered pharmacies', totals.total],
          ['Active pharmacies', totals.active],
          ['Suspended pharmacies', totals.suspended],
        ].map(([label, count]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-2xl font-semibold text-slate-900">{count}</p>
            <p className="mt-1 text-sm text-slate-500">{label}</p>
          </div>
        ))}
      </div>

      {pageError && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{pageError}</p>}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row">
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search pharmacies..." className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm" />
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm">
            <option value="all">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-3">Pharmacy</th><th className="px-5 py-3">Owner</th>
                <th className="px-5 py-3">Username</th><th className="px-5 py-3">Account status</th>
                <th className="px-5 py-3">Registered</th><th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredPharmacies.map((pharmacy) => (
                <tr key={pharmacy.pharmacy_id} className="border-b border-slate-50 last:border-0">
                  <td className="px-5 py-4 font-semibold text-slate-900">{pharmacy.pharmacy_name}</td>
                  <td className="px-5 py-4">{pharmacy.owner_name || '—'}</td>
                  <td className="px-5 py-4">{pharmacy.username || '—'}</td>
                  <td className="px-5 py-4"><PharmacyStatus status={pharmacy.account_status} /></td>
                  <td className="px-5 py-4 text-slate-500">{formatDate(pharmacy.created_at)}</td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      <button title="View pharmacy" aria-label={`View pharmacy ${pharmacy.pharmacy_name}`} onClick={() => openDetails(pharmacy, 'pharmacy')} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"><Building2 className="h-4 w-4" /></button>
                      <button title="View account" aria-label={`View account for ${pharmacy.pharmacy_name}`} onClick={() => openDetails(pharmacy, 'account')} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"><Eye className="h-4 w-4" /></button>
                      <button onClick={() => setStatusTarget(pharmacy)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700">{pharmacy.is_active ? 'Suspend' : 'Activate'}</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && filteredPharmacies.length === 0 && <p className="p-8 text-center text-sm text-slate-500">No pharmacies found.</p>}
        {loading && <p className="p-8 text-center text-sm text-slate-500">Loading pharmacies...</p>}
      </div>

      {showRegistration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
          <div className="my-auto w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <div><h3 className="text-lg font-semibold text-slate-900">Register New Pharmacy</h3><p className="mt-1 text-sm text-slate-500">One pharmacy and its login account are created together.</p></div>
              <button aria-label="Close" onClick={closeRegistration} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={registerPharmacy} className="space-y-5">
              <fieldset className="space-y-4">
                <legend className="mb-2 text-sm font-semibold text-slate-800">Pharmacy details</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-slate-700">Pharmacy name *
                    <input required minLength={2} maxLength={200} value={form.pharmacy_name} onChange={(event) => setForm({ ...form, pharmacy_name: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5" />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">Owner name *
                    <input required minLength={2} maxLength={200} value={form.owner_name} onChange={(event) => setForm({ ...form, owner_name: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5" />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">Pharmacy email
                    <input type="email" maxLength={150} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5" />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">Phone number
                    <input type="tel" maxLength={30} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5" />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">GSTIN
                    <input maxLength={100} value={form.gstin} onChange={(event) => setForm({ ...form, gstin: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5" />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">Drug licence number
                    <input maxLength={100} value={form.license_no} onChange={(event) => setForm({ ...form, license_no: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5" />
                  </label>
                  <label className="block text-sm font-medium text-slate-700 sm:col-span-2">Licence expiry date
                    <input type="date" value={form.license_expiry_date} onChange={(event) => setForm({ ...form, license_expiry_date: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 sm:max-w-xs" />
                  </label>
                </div>
              </fieldset>

              <fieldset className="space-y-4 border-t border-slate-100 pt-4">
                <legend className="mb-2 text-sm font-semibold text-slate-800">Login credentials</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-slate-700">Username *
                    <input required minLength={3} maxLength={50} autoComplete="username" value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5" />
                  </label>
                  {!generateTemporaryPassword && (
                    <label className="block text-sm font-medium text-slate-700">Password *
                      <input required minLength={6} maxLength={100} type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5" />
                    </label>
                  )}
                </div>
                <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={generateTemporaryPassword}
                    onChange={(event) => {
                      setGenerateTemporaryPassword(event.target.checked);
                      if (event.target.checked) setForm((current) => ({ ...current, password: '' }));
                    }}
                  />
                  Generate a secure temporary password (change required at first login)
                </label>
              </fieldset>

              {formError && <p role="alert" className="text-sm text-rose-600">{formError}</p>}
              <div className="flex justify-end gap-3 pt-1">
                <button type="button" onClick={closeRegistration} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700">Cancel</button>
                <button disabled={saving} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Registering...' : 'Register Pharmacy'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {details && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">{detailsMode === 'account' ? 'Pharmacy account' : 'Pharmacy details'}</h3>
              <button aria-label="Close" onClick={() => { setDetails(null); setDetailsMode(''); }} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            {detailsLoading ? <p className="text-sm text-slate-500">Loading details...</p> : detailsMode === 'account' ? (
              <dl className="grid gap-4 sm:grid-cols-2">
                {[
                  ['Username', details.username || 'No account'],
                  ['Role', details.role || '—'],
                  ['Account status', details.account_status || 'No account'],
                  ['Accounts linked', details.user_count ?? '—'],
                  ['Pharmacy', details.pharmacy_name],
                  ['Licence expiry', formatDate(details.license_expiry_date)],
                ].map(([label, value]) => <div key={label}><dt className="text-xs font-semibold uppercase text-slate-400">{label}</dt><dd className="mt-1 text-sm text-slate-800">{value}</dd></div>)}
              </dl>
            ) : (
              <dl className="grid gap-4 sm:grid-cols-2">
                {[
                  ['Pharmacy name', details.pharmacy_name],
                  ['Owner name', details.owner_name || '—'],
                  ['Email', details.email || '—'],
                  ['Phone', details.phone || '—'],
                  ['GSTIN', details.gstin || '—'],
                  ['Drug licence number', details.license_no || '—'],
                  ['Licence expiry', formatDate(details.license_expiry_date)],
                  ['Status', details.is_active ? 'Active' : 'Suspended'],
                  ['Registration date', formatDate(details.created_at)],
                ].map(([label, value]) => <div key={label}><dt className="text-xs font-semibold uppercase text-slate-400">{label}</dt><dd className="mt-1 text-sm text-slate-800">{value}</dd></div>)}
              </dl>
            )}
          </div>
        </div>
      )}

      {oneTimeCredentials && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-emerald-700"><KeyRound className="h-5 w-5" /><h3 className="text-lg font-semibold">Pharmacy registered</h3></div>
            <p className="mt-3 text-sm text-slate-600">These login credentials are shown only once. Save them before closing.</p>
            <dl className="mt-5 space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
              <div><dt className="text-xs font-semibold uppercase text-slate-400">Username</dt><dd className="mt-1 font-mono text-slate-900">{oneTimeCredentials.username}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-slate-400">Password</dt><dd className="mt-1 break-all font-mono text-slate-900">{oneTimeCredentials.password}</dd></div>
            </dl>
            <button onClick={dismissCredentials} className="mt-5 w-full rounded-xl bg-emerald-700 px-4 py-2.5 font-semibold text-white">Done</button>
          </div>
        </div>
      )}

      {statusTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-semibold text-slate-900">{statusTarget.is_active ? 'Suspend' : 'Activate'} pharmacy?</h3>
            <p className="mt-2 text-sm text-slate-500">{statusTarget.pharmacy_name} and its account will {statusTarget.is_active ? 'lose' : 'regain'} login access.</p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setStatusTarget(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
              <button onClick={changePharmacyStatus} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Confirm</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
