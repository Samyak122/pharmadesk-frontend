import { useEffect, useMemo, useState } from 'react';
import { History, MapPin, Package, PackagePlus, ShieldAlert, SlidersHorizontal, Tag } from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { Modal } from '../components/common/Modal';
import { SearchField } from '../components/common/SearchField';
import { useToast } from '../components/common/ToastProvider';
import { useAuth } from '../context/AuthContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { adjustInventory, createInventory, createMedicine, deleteInventory, getInventoryAdjustmentHistory, listInventory } from '../services/pharmaService';

const adjustmentOptions = [
  { type: 'quantity', title: 'Adjust Drug Quantity', description: 'Increase or decrease the stock in this batch.', Icon: Package },
  { type: 'regulated', title: 'Adjust H1 / Narcotic', description: 'Record a regulated stock adjustment with authorization.', Icon: ShieldAlert },
  { type: 'rack_location', title: 'Adjust Rack Location', description: 'Move this batch to a different rack or shelf.', Icon: MapPin },
  { type: 'selling_price', title: 'Adjust Selling Price', description: 'Update the selling price per individual unit.', Icon: Tag },
];

const adjustmentTypeLabels = {
  quantity: 'Drug quantity',
  schedule_h1: 'Schedule H1 stock',
  narcotic: 'Narcotic stock',
  rack_location: 'Rack location',
  selling_price: 'Selling price',
};

export function InventoryPage({ defaultFilter = 'all' }) {
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searching, setSearching] = useState(false);
  const [filters, setFilters] = useState(() => {
    if (defaultFilter === 'stock') return { search: '', lowStock: true, expired: false };
    if (defaultFilter === 'expiry') return { search: '', lowStock: false, expired: false };
    return { search: '', lowStock: false, expired: false };
  });
  const [activeBatch, setActiveBatch] = useState(null);
  const [adjustmentModalOpen, setAdjustmentModalOpen] = useState(false);
  const [adjustmentType, setAdjustmentType] = useState(null);
  const [regulatedType, setRegulatedType] = useState('');
  const [adjustmentForm, setAdjustmentForm] = useState({ new_value: '', new_units_per_pack: '', reason: '', authorization_reference: '', scope: 'selected_batch' });
  const [adjustmentSubmitting, setAdjustmentSubmitting] = useState(false);
  const [priceConfirmOpen, setPriceConfirmOpen] = useState(false);
  const [adjustmentTimestamp, setAdjustmentTimestamp] = useState(new Date());
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [adjustmentHistory, setAdjustmentHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customForm, setCustomForm] = useState({ medicine_name: '', manufacturer: '', composition: '', category: '', hsn_code: '', gst_percent: '', purchase_price: '', selling_price: '', batch_no: '', expiry_date: '', quantity: 10, units_per_pack: 1, min_stock: 5, location: '', barcode: '' });
  const [customSubmitting, setCustomSubmitting] = useState(false);
  const { showToast } = useToast();
  const { user } = useAuth();
  const debouncedSearch = useDebouncedValue(filters.search, 300);

  const loadInventory = async (keyword = debouncedSearch) => {
    try {
      setError('');
      setSearching(true);
      let data = [];
      if (defaultFilter === 'stock') {
        data = await listInventory({ search: keyword, lowStock: true, expired: false });
      } else if (defaultFilter === 'expiry') {
        const [soonData, expiredData] = await Promise.all([
          listInventory({ search: keyword, expiringSoon: 30 }),
          listInventory({ search: keyword, expired: true }),
        ]);
        const seen = new Set();
        data = [...(soonData || []), ...(expiredData || [])].filter((batch) => {
          const key = `${batch.stock_id}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      } else {
        data = await listInventory({ search: keyword, lowStock: filters.lowStock, expired: filters.expired });
      }
      setBatches(data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Cannot connect to server.');
    } finally {
      setLoading(false);
      setSearching(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const runSearch = async () => {
      setLoading(true);
      if (!cancelled) {
        await loadInventory(debouncedSearch);
      }
    };

    runSearch();

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, filters.lowStock, filters.expired, defaultFilter]);

  const openAdjustModal = (batch) => {
    setActiveBatch(batch);
    setAdjustmentType(null);
    setRegulatedType('');
    setAdjustmentForm({
      new_value: String(batch.quantity ?? 0),
      new_units_per_pack: String(batch.units_per_pack || 1),
      reason: '',
      authorization_reference: '',
      scope: 'selected_batch',
    });
    setAdjustmentTimestamp(new Date());
    setAdjustmentModalOpen(true);
  };

  const selectAdjustmentType = (type) => {
    setAdjustmentType(type);
    setAdjustmentForm((prev) => ({
      ...prev,
      new_value: String(type === 'quantity' || type === 'regulated'
        ? activeBatch?.quantity ?? 0
        : type === 'rack_location'
          ? activeBatch?.location || ''
          : activeBatch?.selling_price ?? ''),
      reason: '',
      authorization_reference: '',
      scope: 'selected_batch',
    }));
    if (type === 'regulated') {
      const medicine = activeBatch?.medicine;
      setRegulatedType(medicine?.is_schedule_h1 ? 'schedule_h1' : medicine?.is_narcotic ? 'narcotic' : '');
    }
  };

  const currentAdjustmentType = adjustmentType === 'regulated' ? regulatedType : adjustmentType;
  const currentAdjustmentValue = currentAdjustmentType === 'rack_location'
    ? String(activeBatch?.location || '')
    : Number(currentAdjustmentType === 'selling_price' ? activeBatch?.selling_price || 0 : activeBatch?.quantity || 0);

  const saveAdjustment = async (event, confirmedPriceScope = false) => {
    event?.preventDefault();
    const type = currentAdjustmentType;
    if (!type || !activeBatch) return;
    if (type === 'selling_price' && adjustmentForm.scope === 'all_batches' && !confirmedPriceScope) {
      setPriceConfirmOpen(true);
      return;
    }

    try {
      setAdjustmentSubmitting(true);
      const nextValue = type === 'rack_location' ? adjustmentForm.new_value.trim() : Number(adjustmentForm.new_value);
      const payload = {
        adjustment_type: type,
        new_value: nextValue,
        expected_value: currentAdjustmentValue,
        reason: adjustmentForm.reason.trim(),
      };
      if (type === 'selling_price') payload.scope = adjustmentForm.scope;
      if (type === 'schedule_h1' || type === 'narcotic') {
        payload.authorization_reference = adjustmentForm.authorization_reference.trim();
      }
      if (type === 'quantity' && Number(adjustmentForm.new_units_per_pack) !== Number(activeBatch.units_per_pack || 1)) {
        payload.new_units_per_pack = Number(adjustmentForm.new_units_per_pack);
        payload.expected_units_per_pack = Number(activeBatch.units_per_pack || 1);
      }
      await adjustInventory(activeBatch.stock_id, payload);
      if (type === 'quantity' || type === 'schedule_h1' || type === 'narcotic') {
        window.dispatchEvent(new Event('pharmadesk:refresh-dashboard'));
      }
      await loadInventory();
      setAdjustmentModalOpen(false);
      setPriceConfirmOpen(false);
      showToast(`${adjustmentTypeLabels[type]} updated`, 'success');
    } catch (err) {
      setPriceConfirmOpen(false);
      showToast(err.response?.data?.message || err.message || 'Unable to save adjustment', 'error');
    } finally {
      setAdjustmentSubmitting(false);
    }
  };

  const openAdjustmentHistory = async () => {
    setHistoryModalOpen(true);
    setHistoryLoading(true);
    try {
      setAdjustmentHistory(await getInventoryAdjustmentHistory());
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Unable to load adjustment history', 'error');
    } finally {
      setHistoryLoading(false);
    }
  };

  const removeBatch = async (batch) => {
    try {
      await deleteInventory(batch.stock_id);
      window.dispatchEvent(new Event('pharmadesk:refresh-dashboard'));
      await loadInventory();
      showToast('Batch removed', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to delete batch', 'error');
    }
  };

  const submitCustomProduct = async (event) => {
    event.preventDefault();
    try {
      setCustomSubmitting(true);
      const createdMedicine = await createMedicine({
        medicine_name: customForm.medicine_name,
        manufacturer: customForm.manufacturer,
        composition: customForm.composition,
        category: customForm.category,
        hsn_code: customForm.hsn_code,
        gst_percent: Number(customForm.gst_percent || 0),
        barcode: customForm.barcode,
      });

      await createInventory({
        medicine_id: createdMedicine.medicine_id,
        batch_no: customForm.batch_no,
        expiry_date: customForm.expiry_date,
        quantity: Number(customForm.quantity || 0),
        units_per_pack: Number(customForm.units_per_pack || 1),
        unit_cost: Number(customForm.purchase_price || 0),
        selling_price: Number(customForm.selling_price || 0),
        min_stock: Number(customForm.min_stock || 5),
        location: customForm.location,
      });

      setCustomModalOpen(false);
      setCustomForm({ medicine_name: '', manufacturer: '', composition: '', category: '', hsn_code: '', gst_percent: '', purchase_price: '', selling_price: '', batch_no: '', expiry_date: '', quantity: 10, units_per_pack: 1, min_stock: 5, location: '', barcode: '' });
      await loadInventory();
      showToast('Custom product created and added to inventory', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to create custom product', 'error');
    } finally {
      setCustomSubmitting(false);
    }
  };

  const summary = useMemo(() => ({
    lowStock: batches.filter((batch) => Number(batch.quantity || 0) <= Number(batch.min_stock || 5)).length,
    expired: batches.filter((batch) => batch.isExpired).length,
  }), [batches]);

  return (
    <div className="space-y-6 rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Inventory Management</h2>
          <p className="text-sm text-slate-500">Stock quantities and prices are per individual unit; Units per Pack is for converting pack sales.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="min-w-[220px]">
            <SearchField value={filters.search} onChange={(value) => setFilters((prev) => ({ ...prev, search: value }))} placeholder="Search medicine" loading={searching} />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={openAdjustmentHistory} className="flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700">
              <History size={16} /> Adjustment History
            </button>
            <button type="button" onClick={() => setCustomModalOpen(true)} className="flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white">
              <PackagePlus size={16} /> Add Custom Product
            </button>
          </div>
          {!defaultFilter ? (
            <>
              <label className="flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-600">
                <input type="checkbox" checked={filters.lowStock} onChange={(e) => setFilters((prev) => ({ ...prev, lowStock: e.target.checked }))} />
                Low Stock
              </label>
              <label className="flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-600">
                <input type="checkbox" checked={filters.expired} onChange={(e) => setFilters((prev) => ({ ...prev, expired: e.target.checked }))} />
                Expired
              </label>
            </>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">Low stock batches: {summary.lowStock}</div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Expired batches: {summary.expired}</div>
      </div>
      {loading ? (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" />
          <span>Loading inventory…</span>
        </div>
      ) : null}
      {error ? <p className="text-sm text-rose-600">{error}</p> : null}
      {batches.length ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="min-w-[980px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3">Medicine</th>
                <th className="px-4 py-3">Batch</th>
                <th className="px-4 py-3">Expiry</th>
                <th className="px-4 py-3">Individual Units</th>
                <th className="px-4 py-3">Units per Pack</th>
                <th className="px-4 py-3">Selling</th>
                <th className="px-4 py-3">Supplier Name</th>
                <th className="px-4 py-3">Rack</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((batch) => (
                <tr key={batch.stock_id} className="border-t border-slate-200">
                  <td className="px-4 py-3">{batch.medicine?.medicine_name || 'Unknown'}</td>
                  <td className="px-4 py-3">{batch.batch_no}</td>
                  <td className="px-4 py-3">{batch.expiry_date}</td>
                  <td className="px-4 py-3">{batch.quantity}</td>
                  <td className="px-4 py-3">{Number(batch.units_per_pack || 1)}</td>
                  <td className="px-4 py-3">₹{Number(batch.selling_price || 0).toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3">{batch.supplier_name || 'Not specified'}</td>
                  <td className="px-4 py-3">{batch.location || '—'}</td>
                  <td className="px-4 py-3">
                    {batch.isExpired ? <span className="rounded-full bg-rose-100 px-2 py-1 text-rose-700">Expired</span> : batch.isLowStock ? <span className="rounded-full bg-amber-100 px-2 py-1 text-amber-700">Low Stock</span> : <span className="rounded-full bg-emerald-100 px-2 py-1 text-emerald-700">Healthy</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => openAdjustModal(batch)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50">
                        <SlidersHorizontal size={15} /> Adjust
                      </button>
                      <button type="button" onClick={() => removeBatch(batch)} className="rounded-full border border-rose-200 px-3 py-1 text-sm text-rose-700">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No Inventory" description="No inventory batches matched the current filters." />
      )}

      <Modal
        open={adjustmentModalOpen}
        title={adjustmentType ? adjustmentOptions.find((option) => option.type === adjustmentType)?.title : 'Adjust Inventory'}
        description={adjustmentType ? 'Review the medicine details and record the reason before saving.' : 'Choose the value you need to adjust for this batch.'}
        onClose={() => setAdjustmentModalOpen(false)}
      >
        {!adjustmentType ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {adjustmentOptions.map(({ type, title, description, Icon }) => (
              <button
                type="button"
                key={type}
                onClick={() => selectAdjustmentType(type)}
                className="flex items-start gap-3 rounded-2xl border border-slate-200 p-4 text-left transition hover:border-slate-400 hover:bg-slate-50"
              >
                <span className="rounded-xl bg-slate-100 p-2 text-slate-700"><Icon size={18} /></span>
                <span>
                  <span className="block text-sm font-semibold text-slate-900">{title}</span>
                  <span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <form onSubmit={saveAdjustment} className="space-y-4">
            <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
              <div><span className="font-medium text-slate-500">Medicine:</span> {activeBatch?.medicine?.medicine_name || 'Unknown'}</div>
              <div><span className="font-medium text-slate-500">Batch:</span> {activeBatch?.batch_no}</div>
              <div><span className="font-medium text-slate-500">Manufacturer:</span> {activeBatch?.medicine?.manufacturer || 'Not specified'}</div>
              <div><span className="font-medium text-slate-500">Expiry:</span> {activeBatch?.expiry_date || 'Not specified'}</div>
              <div className="sm:col-span-2"><span className="font-medium text-slate-500">Details:</span> {activeBatch?.medicine?.composition || 'No composition details'}</div>
              <div><span className="font-medium text-slate-500">Date & time:</span> {adjustmentTimestamp.toLocaleString()}</div>
              <div><span className="font-medium text-slate-500">Staff:</span> {user?.username || 'Staff'}</div>
            </div>

            {adjustmentType === 'regulated' ? (
              <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm font-semibold text-amber-900">Select the regulated stock record</p>
                {activeBatch?.medicine?.is_schedule_h1 || activeBatch?.medicine?.is_narcotic ? (
                  <div className="flex flex-wrap gap-4 text-sm text-slate-700">
                    {activeBatch?.medicine?.is_schedule_h1 ? (
                      <label className="flex items-center gap-2"><input type="radio" name="regulated-type" checked={regulatedType === 'schedule_h1'} onChange={() => setRegulatedType('schedule_h1')} /> Schedule H1</label>
                    ) : null}
                    {activeBatch?.medicine?.is_narcotic ? (
                      <label className="flex items-center gap-2"><input type="radio" name="regulated-type" checked={regulatedType === 'narcotic'} onChange={() => setRegulatedType('narcotic')} /> Narcotic</label>
                    ) : null}
                  </div>
                ) : <p className="text-sm text-amber-800">This medicine is not classified as Schedule H1 or Narcotic. Update its classification in Medicine Catalog first.</p>}
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.08em] text-slate-500">Current value</label>
                <input className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600" value={currentAdjustmentType === 'rack_location'
                  ? activeBatch?.location || 'Not specified'
                  : currentAdjustmentType === 'selling_price'
                    ? `₹${Number(activeBatch?.selling_price || 0).toFixed(2)} per unit`
                    : `${Number(activeBatch?.quantity || 0)} individual units`} readOnly />
              </div>
              <div>
                <label htmlFor="adjustment-new-value" className="mb-1 block text-xs font-medium uppercase tracking-[0.08em] text-slate-500">
                  {currentAdjustmentType === 'rack_location' ? 'New rack / shelf / location'
                    : currentAdjustmentType === 'selling_price' ? 'New selling price per unit (₹)'
                      : 'Updated quantity (individual units)'}
                </label>
                <input
                  id="adjustment-new-value"
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm"
                  type={currentAdjustmentType === 'rack_location' ? 'text' : 'number'}
                  min={currentAdjustmentType === 'rack_location' ? undefined : '0'}
                  max={currentAdjustmentType === 'selling_price' ? '9999999999.99' : undefined}
                  step={currentAdjustmentType === 'selling_price' ? '0.01' : currentAdjustmentType === 'rack_location' ? undefined : '1'}
                  maxLength={currentAdjustmentType === 'rack_location' ? 100 : undefined}
                  value={adjustmentForm.new_value}
                  onChange={(event) => setAdjustmentForm((prev) => ({ ...prev, new_value: event.target.value }))}
                  required
                />
              </div>
            </div>

            {adjustmentType === 'quantity' ? (
              <div>
                <label htmlFor="adjustment-units-per-pack" className="mb-1 block text-xs font-medium uppercase tracking-[0.08em] text-slate-500">Units per pack</label>
                <input
                  id="adjustment-units-per-pack"
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm"
                  type="number"
                  min="1"
                  step="1"
                  value={adjustmentForm.new_units_per_pack}
                  onChange={(event) => setAdjustmentForm((prev) => ({ ...prev, new_units_per_pack: event.target.value }))}
                  required
                />
              </div>
            ) : null}

            {adjustmentType === 'selling_price' ? (
              <fieldset className="space-y-2">
                <legend className="mb-2 text-xs font-medium uppercase tracking-[0.08em] text-slate-500">Apply to</legend>
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="radio" name="price-scope" value="selected_batch" checked={adjustmentForm.scope === 'selected_batch'} onChange={(event) => setAdjustmentForm((prev) => ({ ...prev, scope: event.target.value }))} />
                  Selected batch only
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="radio" name="price-scope" value="all_batches" checked={adjustmentForm.scope === 'all_batches'} onChange={(event) => setAdjustmentForm((prev) => ({ ...prev, scope: event.target.value }))} />
                  All active batches of this medicine in this pharmacy
                </label>
              </fieldset>
            ) : null}

            {adjustmentType === 'regulated' ? (
              <div>
                <label htmlFor="adjustment-authorization" className="mb-1 block text-xs font-medium uppercase tracking-[0.08em] text-slate-500">Authorization / register reference</label>
                <input
                  id="adjustment-authorization"
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm"
                  value={adjustmentForm.authorization_reference}
                  onChange={(event) => setAdjustmentForm((prev) => ({ ...prev, authorization_reference: event.target.value }))}
                  maxLength={200}
                  required
                />
              </div>
            ) : null}

            <div>
              <label htmlFor="adjustment-reason" className="mb-1 block text-xs font-medium uppercase tracking-[0.08em] text-slate-500">Reason for adjustment</label>
              <textarea
                id="adjustment-reason"
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm"
                value={adjustmentForm.reason}
                onChange={(event) => setAdjustmentForm((prev) => ({ ...prev, reason: event.target.value }))}
                maxLength={500}
                rows={3}
                required
              />
            </div>

            <div className="flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setAdjustmentType(null)} className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700">Back to adjustments</button>
              <div className="flex gap-3">
                <button type="button" onClick={() => setAdjustmentModalOpen(false)} className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700">Cancel</button>
                <button type="submit" disabled={adjustmentSubmitting || (adjustmentType === 'regulated' && !regulatedType)} className="rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-70">
                  {adjustmentSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={priceConfirmOpen} title="Confirm all-batch price change" description={`This will set the selling price for every active batch of ${activeBatch?.medicine?.medicine_name || 'this medicine'} in this pharmacy.`} onClose={() => setPriceConfirmOpen(false)}>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => setPriceConfirmOpen(false)} disabled={adjustmentSubmitting} className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700">Cancel</button>
          <button type="button" onClick={() => saveAdjustment(null, true)} disabled={adjustmentSubmitting} className="rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-70">{adjustmentSubmitting ? 'Saving...' : 'Confirm and Save'}</button>
        </div>
      </Modal>

      <Modal open={historyModalOpen} title="Inventory Adjustment History" description="Recent stock, regulated medicine, rack and selling price adjustments for this pharmacy." onClose={() => setHistoryModalOpen(false)}>
        {historyLoading ? (
          <div className="py-8 text-center text-sm text-slate-500">Loading adjustment history...</div>
        ) : adjustmentHistory.length ? (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Medicine / Batch</th>
                  <th className="px-4 py-3">Adjustment</th>
                  <th className="px-4 py-3">Previous</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3">Reason / Authorization</th>
                  <th className="px-4 py-3">Date & staff</th>
                </tr>
              </thead>
              <tbody>
                {adjustmentHistory.map((entry) => (
                  <tr key={entry.adjustment_id} className="border-t border-slate-200 align-top">
                    <td className="px-4 py-3 font-medium text-slate-800">{entry.medicine_name}<span className="block text-xs font-normal text-slate-500">{entry.batch_no}</span></td>
                    <td className="px-4 py-3">{adjustmentTypeLabels[entry.adjustment_type] || entry.adjustment_type}</td>
                    <td className="px-4 py-3">{entry.previous_value}</td>
                    <td className="px-4 py-3">{entry.updated_value}</td>
                    <td className="max-w-[240px] whitespace-normal px-4 py-3">{entry.reason || '—'}{entry.authorization_reference ? <span className="mt-1 block text-xs text-slate-500">Ref: {entry.authorization_reference}</span> : null}</td>
                    <td className="px-4 py-3">{entry.adjusted_at ? new Date(entry.adjusted_at).toLocaleString() : '—'}<span className="block text-xs text-slate-500">{entry.staff_name || 'Staff'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No adjustments yet" description="Saved inventory adjustments will appear here with their reason and staff audit details." />
        )}
      </Modal>

      <Modal open={customModalOpen} title="Add Custom Product" description="Create a new product and immediately add it to inventory." onClose={() => setCustomModalOpen(false)}>
        <form onSubmit={submitCustomProduct} className="grid gap-3 md:grid-cols-2">
          <input className="rounded-2xl border border-slate-200 px-4 py-3 text-sm md:col-span-2" placeholder="Product Name" value={customForm.medicine_name} onChange={(e) => setCustomForm({ ...customForm, medicine_name: e.target.value })} required />
          <input className="rounded-2xl border border-slate-200 px-4 py-3 text-sm" placeholder="Manufacturer" value={customForm.manufacturer} onChange={(e) => setCustomForm({ ...customForm, manufacturer: e.target.value })} />
          <input className="rounded-2xl border border-slate-200 px-4 py-3 text-sm" placeholder="Category" value={customForm.category} onChange={(e) => setCustomForm({ ...customForm, category: e.target.value })} />
          <input className="rounded-2xl border border-slate-200 px-4 py-3 text-sm" placeholder="Composition (optional)" value={customForm.composition} onChange={(e) => setCustomForm({ ...customForm, composition: e.target.value })} />
          <input className="rounded-2xl border border-slate-200 px-4 py-3 text-sm" placeholder="HSN Code (optional)" value={customForm.hsn_code} onChange={(e) => setCustomForm({ ...customForm, hsn_code: e.target.value })} />
          <input className="rounded-2xl border border-slate-200 px-4 py-3 text-sm" type="number" min="0" placeholder="GST %" value={customForm.gst_percent} onChange={(e) => setCustomForm({ ...customForm, gst_percent: e.target.value })} />
          <input className="rounded-2xl border border-slate-200 px-4 py-3 text-sm" type="number" min="0" placeholder="Purchase cost per individual unit" value={customForm.purchase_price} onChange={(e) => setCustomForm({ ...customForm, purchase_price: e.target.value })} />
          <input className="rounded-2xl border border-slate-200 px-4 py-3 text-sm" type="number" min="0" placeholder="Selling price per individual unit" value={customForm.selling_price} onChange={(e) => setCustomForm({ ...customForm, selling_price: e.target.value })} />
          <input className="rounded-2xl border border-slate-200 px-4 py-3 text-sm" placeholder="Batch Number" value={customForm.batch_no} onChange={(e) => setCustomForm({ ...customForm, batch_no: e.target.value })} required />
          <input className="rounded-2xl border border-slate-200 px-4 py-3 text-sm" type="date" value={customForm.expiry_date} onChange={(e) => setCustomForm({ ...customForm, expiry_date: e.target.value })} required />
          <input className="rounded-2xl border border-slate-200 px-4 py-3 text-sm" type="number" min="0" placeholder="Stock quantity (individual units)" value={customForm.quantity} onChange={(e) => setCustomForm({ ...customForm, quantity: e.target.value })} required />
          <input className="rounded-2xl border border-slate-200 px-4 py-3 text-sm" type="number" min="1" step="1" placeholder="Units per Pack" value={customForm.units_per_pack} onChange={(e) => setCustomForm({ ...customForm, units_per_pack: e.target.value })} required />
          <input className="rounded-2xl border border-slate-200 px-4 py-3 text-sm" type="number" min="0" placeholder="Minimum Stock" value={customForm.min_stock} onChange={(e) => setCustomForm({ ...customForm, min_stock: e.target.value })} />
          <input className="rounded-2xl border border-slate-200 px-4 py-3 text-sm md:col-span-2" placeholder="Rack Location" value={customForm.location} onChange={(e) => setCustomForm({ ...customForm, location: e.target.value })} />
          <input className="rounded-2xl border border-slate-200 px-4 py-3 text-sm md:col-span-2" placeholder="Barcode (optional)" value={customForm.barcode} onChange={(e) => setCustomForm({ ...customForm, barcode: e.target.value })} />
          <button disabled={customSubmitting} type="submit" className="rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white md:col-span-2 disabled:opacity-70">{customSubmitting ? 'Saving...' : 'Save Product'}</button>
        </form>
      </Modal>
    </div>
  );
}
