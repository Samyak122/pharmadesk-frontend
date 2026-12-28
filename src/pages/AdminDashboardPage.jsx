import { useEffect, useState } from 'react';
import {
  Activity, Building2, CreditCard, FileText, LayoutDashboard, LogOut,
  Menu, Settings, ShieldCheck, Users, X,
} from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import adminApi from '../api/adminClient';
import { useAdminAuth } from '../context/AdminAuthContext';
import { Loader } from '../components/common/Loader';
import { PharmacistManagement } from '../components/admin/PharmacistManagement';

const navItems = [
  ['overview', 'Overview', LayoutDashboard],
  ['pharmacies', 'Pharmacies', Building2],
  ['users', 'Users', Users],
  ['pharmacists', 'Pharmacist Management', Users],
  ['subscriptions', 'Subscriptions', CreditCard],
  ['reports', 'Reports', Activity],
  ['audit', 'Audit Logs', ShieldCheck],
  ['settings', 'System Settings', Settings],
];

function StatusBadge({ active }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
      {active ? 'Active' : 'Suspended'}
    </span>
  );
}

function ConfirmDialog({ title, message, onCancel, onConfirm }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
        <p className="mt-2 text-sm text-slate-500">{message}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onCancel} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
          <button onClick={onConfirm} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Confirm</button>
        </div>
      </div>
    </div>
  );
}

export function AdminDashboardPage() {
  const { admin, loading, logout } = useAdminAuth();
  const navigate = useNavigate();
  const [active, setActive] = useState('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [overview, setOverview] = useState(null);
  const [pharmacies, setPharmacies] = useState([]);
  const [users, setUsers] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [logs, setLogs] = useState([]);
  const [reports, setReports] = useState(null);
  const [settings, setSettings] = useState({ platform_name: 'GenPharma', support_email: '', maintenance_mode: 'false' });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [confirmation, setConfirmation] = useState(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (!admin) return;
    setLoadError('');
    Promise.all([
      adminApi.get('/dashboard/overview').then(({ data }) => setOverview(data)).catch(() => setOverview(null)),
      adminApi.get('/pharmacies').then(({ data }) => setPharmacies(data.pharmacies || [])).catch(() => setPharmacies([])),
      adminApi.get('/users').then(({ data }) => setUsers(data.users || [])).catch(() => setUsers([])),
      adminApi.get('/subscriptions').then(({ data }) => setSubscriptions(data.subscriptions || [])).catch(() => setSubscriptions([])),
      adminApi.get('/audit-logs').then(({ data }) => setLogs(data.logs || [])).catch(() => setLogs([])),
      adminApi.get('/reports').then(({ data }) => setReports(data)).catch(() => setReports(null)),
      adminApi.get('/settings').then(({ data }) => setSettings((current) => ({ ...current, ...(data.settings || {}) }))).catch(() => {}),
    ]).finally(() => {});
  }, [admin]);

  if (loading) return <Loader label="Loading platform administration" />;
  if (!admin) return <Navigate to="/admin" replace />;

  const filteredPharmacies = pharmacies.filter((pharmacy) => {
    const matchesSearch = `${pharmacy.pharmacy_name} ${pharmacy.owner_name || ''} ${pharmacy.email || ''}`.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || (statusFilter === 'active' ? pharmacy.is_active : pharmacy.is_active === false);
    return matchesSearch && matchesStatus;
  });

  const changePharmacyStatus = (pharmacy) => {
    setConfirmation({
      title: pharmacy.is_active ? 'Suspend pharmacy?' : 'Activate pharmacy?',
      message: `${pharmacy.pharmacy_name} will be ${pharmacy.is_active ? 'suspended' : 'activated'} across the platform.`,
      action: async () => {
        await adminApi.patch(`/pharmacies/${pharmacy.pharmacy_id}/status`, { is_active: !pharmacy.is_active });
        setPharmacies((items) => items.map((item) => item.pharmacy_id === pharmacy.pharmacy_id ? { ...item, is_active: !item.is_active } : item));
        setConfirmation(null);
      },
    });
  };

  const changeUserStatus = async (user) => {
    setConfirmation({
      title: user.is_active ? 'Deactivate user?' : 'Activate user?',
      message: `${user.username} will be ${user.is_active ? 'deactivated' : 'activated'} for ${user.pharmacy_name}.`,
      action: async () => {
        await adminApi.patch(`/users/${user.user_id}/status`, { is_active: !user.is_active });
        setUsers((items) => items.map((item) => item.user_id === user.user_id ? { ...item, is_active: !item.is_active } : item));
        setConfirmation(null);
      },
    });
  };

  const cards = overview ? [
    ['Registered pharmacies', overview.total_pharmacies, Building2, 'text-emerald-700 bg-emerald-50'],
    ['Active pharmacies', overview.active_pharmacies, Activity, 'text-sky-700 bg-sky-50'],
    ['Suspended pharmacies', overview.suspended_pharmacies, X, 'text-rose-700 bg-rose-50'],
    ['Registered users', overview.total_users, Users, 'text-violet-700 bg-violet-50'],
    ['Total invoices', overview.total_invoices, FileText, 'text-amber-700 bg-amber-50'],
  ] : [];

  const content = () => {
    if (active === 'pharmacists') return <PharmacistManagement />;
    if (active === 'overview') {
      return (
        <div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {cards.map(([label, value, Icon, style]) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${style}`}><Icon className="h-5 w-5" /></div>
                <p className="mt-5 text-3xl font-semibold text-slate-900">{value ?? 0}</p>
                <p className="mt-1 text-sm text-slate-500">{label}</p>
              </div>
            ))}
          </div>
          {!overview && <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">Platform data is unavailable until the admin migration is applied.</p>}
        </div>
      );
    }
    if (active === 'pharmacies') {
      return (
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search pharmacies..." className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm" />
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm">
              <option value="all">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">Pharmacy</th><th className="px-5 py-3">Users</th><th className="px-5 py-3">Registered</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Action</th></tr></thead>
              <tbody>{filteredPharmacies.map((pharmacy) => (
                <tr key={pharmacy.pharmacy_id} className="border-b border-slate-50 last:border-0">
                  <td className="px-5 py-4"><p className="font-semibold text-slate-900">{pharmacy.pharmacy_name}</p><p className="text-xs text-slate-500">{pharmacy.email || 'No email'}</p></td>
                  <td className="px-5 py-4">{pharmacy.user_count ?? '—'}</td>
                  <td className="px-5 py-4 text-slate-500">{pharmacy.created_at ? new Date(pharmacy.created_at).toLocaleDateString() : '—'}</td>
                  <td className="px-5 py-4"><StatusBadge active={pharmacy.is_active !== false} /></td>
                  <td className="px-5 py-4 text-right"><button onClick={() => changePharmacyStatus(pharmacy)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700">{pharmacy.is_active !== false ? 'Suspend' : 'Activate'}</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {!filteredPharmacies.length && <p className="p-8 text-center text-sm text-slate-500">No pharmacies found.</p>}
        </div>
      );
    }
    if (active === 'users') {
      return (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">User</th><th className="px-5 py-3">Pharmacy</th><th className="px-5 py-3">Role</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Action</th></tr></thead>
            <tbody>{users.map((user) => (
              <tr key={user.user_id} className="border-b border-slate-50 last:border-0">
                <td className="px-5 py-4"><p className="font-semibold text-slate-900">{user.username}</p><p className="text-xs text-slate-500">{user.email || 'No email'}</p></td>
                <td className="px-5 py-4">{user.pharmacy_name}</td><td className="px-5 py-4">{user.role}</td>
                <td className="px-5 py-4"><StatusBadge active={user.is_active} /></td>
                <td className="px-5 py-4 text-right"><button onClick={() => changeUserStatus(user)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700">{user.is_active ? 'Deactivate' : 'Activate'}</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        </div>
      );
    }
    if (active === 'subscriptions') {
      return (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">Pharmacy</th><th className="px-5 py-3">Plan</th><th className="px-5 py-3">Start</th><th className="px-5 py-3">Expiry</th><th className="px-5 py-3">Renewal</th><th className="px-5 py-3">Payment</th></tr></thead>
            <tbody>{subscriptions.map((item) => (
              <tr key={item.subscription_id} className="border-b border-slate-50 last:border-0">
                <td className="px-5 py-4 font-medium text-slate-900">{item.pharmacy_name}</td><td className="px-5 py-4">{item.plan_name}</td>
                <td className="px-5 py-4">{item.start_date}</td><td className="px-5 py-4">{item.expiry_date || '—'}</td><td className="px-5 py-4">{item.renewal_status}</td><td className="px-5 py-4">{item.payment_status}</td>
              </tr>
            ))}</tbody>
          </table></div>
          {!subscriptions.length && <p className="p-8 text-center text-sm text-slate-500">No subscriptions recorded.</p>}
        </div>
      );
    }
    if (active === 'audit') {
      return (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">Action</th><th className="px-5 py-3">Admin</th><th className="px-5 py-3">Target</th><th className="px-5 py-3">Timestamp</th></tr></thead>
            <tbody>{logs.map((log) => (
              <tr key={log.audit_log_id} className="border-b border-slate-50 last:border-0">
                <td className="px-5 py-4 font-medium text-slate-900">{log.action}</td><td className="px-5 py-4">{log.acting_admin_name || '—'}</td><td className="px-5 py-4">{log.target_type} #{log.target_id || '—'}</td><td className="px-5 py-4 text-slate-500">{new Date(log.created_at).toLocaleString()}</td>
              </tr>
            ))}</tbody>
          </table></div>
          {!logs.length && <p className="p-8 text-center text-sm text-slate-500">No audit activity recorded.</p>}
        </div>
      );
    }
    if (active === 'reports') {
      return (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6"><p className="text-sm text-slate-500">Active pharmacies</p><p className="mt-2 text-3xl font-semibold text-slate-900">{reports?.activity?.active_pharmacies ?? 0}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6"><p className="text-sm text-slate-500">Total invoices</p><p className="mt-2 text-3xl font-semibold text-slate-900">{reports?.invoices?.total_invoices ?? 0}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6"><p className="text-sm text-slate-500">Registration trends</p><p className="mt-2 text-sm text-slate-700">{reports?.registration?.length ? `${reports.registration.length} monthly periods` : 'No data available'}</p></div>
          <div className="md:col-span-3 rounded-2xl border border-slate-200 bg-white p-6"><h3 className="font-semibold text-slate-900">Monthly growth</h3><p className="mt-2 text-sm text-slate-500">{reports?.userGrowth?.length ? `${reports.userGrowth.length} monthly periods recorded` : 'No user growth data available until the migration is applied.'}</p></div>
        </div>
      );
    }
    if (active === 'settings') {
      const saveSettings = async (event) => {
        event.preventDefault();
        await adminApi.put('/settings', settings);
      };
      return (
        <form onSubmit={saveSettings} className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-6">
          <div className="space-y-5">
            <div><label className="mb-2 block text-sm font-medium text-slate-700">Platform name</label><input value={settings.platform_name || ''} onChange={(event) => setSettings({ ...settings, platform_name: event.target.value })} className="w-full rounded-xl border border-slate-200 px-4 py-3" /></div>
            <div><label className="mb-2 block text-sm font-medium text-slate-700">Support email</label><input type="email" value={settings.support_email || ''} onChange={(event) => setSettings({ ...settings, support_email: event.target.value })} className="w-full rounded-xl border border-slate-200 px-4 py-3" /></div>
            <label className="flex items-center gap-3 text-sm font-medium text-slate-700"><input type="checkbox" checked={settings.maintenance_mode === 'true'} onChange={(event) => setSettings({ ...settings, maintenance_mode: event.target.checked ? 'true' : 'false' })} />Maintenance mode</label>
            <button type="submit" className="rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white">Save settings</button>
          </div>
        </form>
      );
    }
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8">
        <h2 className="text-lg font-semibold text-slate-900">{active === 'reports' ? 'Platform Reports' : 'System Settings'}</h2>
        <p className="mt-2 text-sm text-slate-500">{active === 'reports' ? 'Registration growth, active pharmacy trends and invoice activity.' : 'Platform configuration controls are protected by the Super Admin role.'}</p>
      </div>
    );
  };

  const logoutNow = async () => {
    await logout();
    navigate('/admin', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-100">
      {mobileOpen && <button aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-slate-950 text-white transition-transform lg:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-20 items-center border-b border-white/10 px-5">
          <div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600"><ShieldCheck className="h-5 w-5" /></div><div><p className="font-semibold">GenPharma</p><p className="text-xs text-slate-400">Super Admin</p></div></div>
          <button onClick={() => setMobileOpen(false)} className="ml-auto lg:hidden"><X className="h-5 w-5" /></button>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-5">
          {navItems.map(([id, label, Icon]) => (
            <button key={id} onClick={() => { setActive(id); setMobileOpen(false); }} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${active === id ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}>
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </nav>
        <div className="border-t border-white/10 p-3">
          <div className="mb-2 px-3 text-xs text-slate-400">{admin.username}</div>
          <button onClick={logoutNow} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 hover:bg-white/5 hover:text-white"><LogOut className="h-4 w-4" />Logout</button>
        </div>
      </aside>
      <main className="lg:pl-64">
        <header className="flex h-20 items-center border-b border-slate-200 bg-white px-5 lg:px-8">
          <button onClick={() => setMobileOpen(true)} className="mr-3 rounded-lg p-2 text-slate-600 lg:hidden"><Menu className="h-5 w-5" /></button>
          <div><p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Administration</p><h1 className="text-xl font-semibold text-slate-900">{navItems.find(([id]) => id === active)?.[1]}</h1></div>
        </header>
        <div className="p-5 lg:p-8">{loadError && <p className="mb-4 text-sm text-rose-600">{loadError}</p>}{content()}</div>
      </main>
      {confirmation && <ConfirmDialog title={confirmation.title} message={confirmation.message} onCancel={() => setConfirmation(null)} onConfirm={confirmation.action} />}
    </div>
  );
}
