import { useEffect, useState } from 'react';
import { Eye, KeyRound, Pencil, UserPlus, X } from 'lucide-react';
import adminApi from '../../api/adminClient';
import {
  buildCreatePharmacistPayload,
  getPharmacistFormError,
} from '../../utils/pharmacistManagement';

const EMPTY_FORM = {
  full_name: '',
  username: '',
  pharmacy_id: '',
  phone: '',
  email: '',
  password: '',
  confirm_password: '',
};

function formatCreatedDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
}

function StatusBadge({ active }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}

export function PharmacistManagement() {
  const [pharmacists, setPharmacists] = useState([]);
  const [pharmacies, setPharmacies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState('');
  const [formError, setFormError] = useState('');
  const [mode, setMode] = useState('');
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [generateTemporaryPassword, setGenerateTemporaryPassword] = useState(false);
  const [oneTimeCredentials, setOneTimeCredentials] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);

  const loadPharmacists = async () => {
    setPageError('');
    try {
      const { data } = await adminApi.get('/pharmacists');
      setPharmacists(data.pharmacists || []);
    } catch (error) {
      setPageError(error.response?.data?.message || 'Unable to load pharmacists.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    adminApi.get('/pharmacies')
      .then(({ data }) => {
        if (active) setPharmacies(data.pharmacies || []);
      })
      .catch((error) => {
        if (active) setPageError(error.response?.data?.message || 'Unable to load registered pharmacies.');
      });
    loadPharmacists();
    return () => {
      active = false;
    };
  }, []);

  const closeForm = () => {
    setMode('');
    setSelected(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setGenerateTemporaryPassword(false);
  };

  const openCreate = () => {
    setSelected(null);
    setForm(EMPTY_FORM);
    setGenerateTemporaryPassword(false);
    setFormError('');
    setMode('create');
  };

  const openEdit = (pharmacist) => {
    setSelected(pharmacist);
    setForm({
      ...EMPTY_FORM,
      full_name: pharmacist.full_name || '',
      username: pharmacist.username,
      pharmacy_id: String(pharmacist.pharmacy_id),
      phone: pharmacist.phone || '',
      email: pharmacist.email || '',
    });
    setFormError('');
    setMode('edit');
  };

  const savePharmacist = async (event) => {
    event.preventDefault();
    setFormError('');
    if (mode === 'create') {
      const validationError = getPharmacistFormError(form, generateTemporaryPassword);
      if (validationError) {
        setFormError(validationError);
        return;
      }
    }
    setSaving(true);
    try {
      if (mode === 'create') {
        const { data } = await adminApi.post(
          '/pharmacists',
          buildCreatePharmacistPayload(form, generateTemporaryPassword)
        );
        const pharmacyName = pharmacies.find(
          (item) => item.pharmacy_id === data.pharmacist.pharmacy_id
        )?.pharmacy_name;
        setPharmacists((items) => [
          { ...data.pharmacist, pharmacy_name: pharmacyName },
          ...items,
        ]);
        setOneTimeCredentials(data.credentials);
        setMode('credentials');
        setForm(EMPTY_FORM);
        setGenerateTemporaryPassword(false);
      } else {
        const { data } = await adminApi.patch(`/pharmacists/${selected.user_id}`, {
          full_name: form.full_name.trim(),
          username: form.username.trim(),
          pharmacy_id: Number(form.pharmacy_id),
          phone: form.phone.trim() || null,
          email: form.email.trim() || null,
        });
        const pharmacyName = pharmacies.find(
          (item) => item.pharmacy_id === data.pharmacist.pharmacy_id
        )?.pharmacy_name;
        setPharmacists((items) => items.map((item) => (
          item.user_id === selected.user_id
            ? { ...item, ...data.pharmacist, pharmacy_name: pharmacyName }
            : item
        )));
        closeForm();
      }
    } catch (error) {
      setFormError(error.response?.data?.message || 'Unable to save pharmacist account.');
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async () => {
    if (!statusTarget) return;
    setFormError('');
    try {
      const isActive = !statusTarget.is_active;
      await adminApi.patch(`/pharmacists/${statusTarget.user_id}/status`, { is_active: isActive });
      setPharmacists((items) => items.map((item) => (
        item.user_id === statusTarget.user_id ? { ...item, is_active: isActive } : item
      )));
      setStatusTarget(null);
    } catch (error) {
      setPageError(error.response?.data?.message || 'Unable to update pharmacist status.');
      setStatusTarget(null);
    }
  };

  const dismissCredentials = () => {
    setOneTimeCredentials(null);
    setMode('');
  };

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Pharmacist Management</h2>
          <p className="mt-1 text-sm text-slate-500">Manage pharmacist access across registered pharmacies.</p>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white">
          <UserPlus className="h-4 w-4" /> Add Pharmacist
        </button>
      </div>
      {pageError && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{pageError}</p>}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-3">Pharmacist</th><th className="px-5 py-3">Username</th>
                <th className="px-5 py-3">Assigned pharmacy</th><th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Created</th><th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pharmacists.map((pharmacist) => (
                <tr key={pharmacist.user_id} className="border-b border-slate-50 last:border-0">
                  <td className="px-5 py-4 font-semibold text-slate-900">{pharmacist.full_name || '—'}</td>
                  <td className="px-5 py-4">{pharmacist.username}</td>
                  <td className="px-5 py-4">{pharmacist.pharmacy_name}</td>
                  <td className="px-5 py-4"><StatusBadge active={pharmacist.is_active} /></td>
                  <td className="px-5 py-4 text-slate-500">{formatCreatedDate(pharmacist.created_at)}</td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      <button aria-label={`View ${pharmacist.username}`} onClick={() => { setSelected(pharmacist); setMode('view'); }} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"><Eye className="h-4 w-4" /></button>
                      <button aria-label={`Edit ${pharmacist.username}`} onClick={() => openEdit(pharmacist)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"><Pencil className="h-4 w-4" /></button>
                      <button onClick={() => setStatusTarget(pharmacist)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700">{pharmacist.is_active ? 'Deactivate' : 'Activate'}</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && pharmacists.length === 0 && <p className="p-8 text-center text-sm text-slate-500">No pharmacists found.</p>}
        {loading && <p className="p-8 text-center text-sm text-slate-500">Loading pharmacists...</p>}
      </div>

      {mode && mode !== 'credentials' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
          <div className="my-auto w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                {mode === 'create' ? 'Add Pharmacist' : mode === 'edit' ? 'Edit Pharmacist' : 'Pharmacist Details'}
              </h3>
              <button aria-label="Close" onClick={closeForm} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            {mode === 'view' && selected ? (
              <dl className="grid gap-4 sm:grid-cols-2">
                {[
                  ['Full name', selected.full_name || '—'],
                  ['Username', selected.username],
                  ['Assigned pharmacy', selected.pharmacy_name],
                  ['Status', selected.is_active ? 'Active' : 'Inactive'],
                  ['Phone', selected.phone || '—'],
                  ['Email', selected.email || '—'],
                  ['Created date', formatCreatedDate(selected.created_at)],
                ].map(([label, value]) => <div key={label}><dt className="text-xs font-semibold uppercase text-slate-400">{label}</dt><dd className="mt-1 text-sm text-slate-800">{value}</dd></div>)}
              </dl>
            ) : (
              <form onSubmit={savePharmacist} className="space-y-4">
                <label className="block text-sm font-medium text-slate-700">Full name
                  <input required minLength={2} maxLength={150} value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5" />
                </label>
                <label className="block text-sm font-medium text-slate-700">Username
                  <input required minLength={3} maxLength={50} autoComplete="username" value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5" />
                </label>
                <label className="block text-sm font-medium text-slate-700">Select pharmacy
                  <select required value={form.pharmacy_id} onChange={(event) => setForm({ ...form, pharmacy_id: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5">
                    <option value="">Choose a registered pharmacy</option>
                    {pharmacies.map((pharmacy) => <option key={pharmacy.pharmacy_id} value={pharmacy.pharmacy_id}>{pharmacy.pharmacy_name}</option>)}
                  </select>
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-slate-700">Phone (optional)
                    <input type="tel" maxLength={30} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5" />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">Email (optional)
                    <input type="email" maxLength={150} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5" />
                  </label>
                </div>
                {mode === 'create' && (
                  <>
                    <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={generateTemporaryPassword}
                        onChange={(event) => {
                          setGenerateTemporaryPassword(event.target.checked);
                          if (event.target.checked) {
                            setForm((current) => ({ ...current, password: '', confirm_password: '' }));
                          }
                        }}
                      />
                      Generate a temporary password
                    </label>
                    {!generateTemporaryPassword && (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block text-sm font-medium text-slate-700">Password
                          <input required minLength={6} maxLength={100} type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5" />
                        </label>
                        <label className="block text-sm font-medium text-slate-700">Confirm password
                          <input required minLength={6} maxLength={100} type="password" autoComplete="new-password" value={form.confirm_password} onChange={(event) => setForm({ ...form, confirm_password: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5" />
                        </label>
                      </div>
                    )}
                  </>
                )}
                {formError && <p role="alert" className="text-sm text-rose-600">{formError}</p>}
                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={closeForm} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700">Cancel</button>
                  <button disabled={saving} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving...' : mode === 'create' ? 'Create account' : 'Save changes'}</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {mode === 'credentials' && oneTimeCredentials && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-emerald-700"><KeyRound className="h-5 w-5" /><h3 className="text-lg font-semibold">Account created</h3></div>
            <p className="mt-3 text-sm text-slate-600">These credentials are shown only now. Copy them before closing.</p>
            <dl className="mt-5 space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
              <div><dt className="text-xs font-semibold uppercase text-slate-400">Username</dt><dd className="mt-1 font-mono text-slate-900">{oneTimeCredentials.username}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-slate-400">Password</dt><dd className="mt-1 break-all font-mono text-slate-900">{oneTimeCredentials.password}</dd></div>
            </dl>
            <p className="mt-3 text-xs text-amber-700">The pharmacist must change this password at first sign-in.</p>
            <button onClick={dismissCredentials} className="mt-5 w-full rounded-xl bg-emerald-700 px-4 py-2.5 font-semibold text-white">Done</button>
          </div>
        </div>
      )}

      {statusTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-semibold text-slate-900">{statusTarget.is_active ? 'Deactivate' : 'Activate'} pharmacist?</h3>
            <p className="mt-2 text-sm text-slate-500">{statusTarget.full_name || statusTarget.username} will {statusTarget.is_active ? 'lose' : 'regain'} access to the assigned pharmacy.</p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setStatusTarget(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
              <button onClick={changeStatus} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Confirm</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
