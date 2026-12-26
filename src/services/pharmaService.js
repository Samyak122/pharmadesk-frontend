import api from '../api/client';
import { createDemoInvoice, demoCustomerHistory, demoReports, demoSummary, enrichInventory, getDemoData } from './demoData';

const demo = () => !localStorage.getItem('pharmadesk_token') && window.__GENPHARMA_DEMO_MODE__ === true;
const demoResult = (data) => Promise.resolve(data);

export async function getDashboardSummary() {
  if (demo()) return demoResult(demoSummary());
  const { data } = await api.get('/dashboard/summary');
  return data;
}

export async function getSalesChart() {
  if (demo()) return demoResult(getDemoData().invoices.map((invoice) => ({ date: invoice.invoice_date, sales: invoice.total_amount })));
  const { data } = await api.get('/dashboard/sales-chart');
  return data || [];
}

export async function searchMedicines(query) {
  if (demo()) return demoResult(getDemoData().medicines.filter((medicine) => medicine.medicine_name.toLowerCase().includes(String(query || '').toLowerCase())));
  const { data } = await api.get('/medicines/search', { params: { q: query } });
  return data || [];
}

export async function createMedicine(payload) {
  if (demo()) {
    const data = getDemoData();
    const medicine = { ...payload, medicine_id: Math.max(0, ...data.medicines.map((item) => item.medicine_id)) + 1 };
    data.medicines.push(medicine);
    return demoResult(medicine);
  }
  const { data } = await api.post('/medicines', payload);
  return data;
}

export async function updateMedicineClassification(medicineId, payload) {
  if (demo()) {
    const medicine = getDemoData().medicines.find((item) => item.medicine_id === Number(medicineId));
    if (medicine) Object.assign(medicine, payload);
    return demoResult(medicine);
  }
  const { data } = await api.put(`/medicines/${medicineId}/classification`, payload);
  return data;
}

export async function searchInventoryStock(query) {
  if (demo()) return demoResult(enrichInventory().filter((batch) => batch.medicine?.medicine_name.toLowerCase().includes(String(query || '').toLowerCase())));
  const { data } = await api.get('/inventory/search', { params: { q: query } });
  return data || [];
}

export async function createInventory(payload) {
  if (demo()) {
    const data = getDemoData();
    const batch = { ...payload, stock_id: Math.max(0, ...data.inventory.map((item) => item.stock_id)) + 1, purchase_price: payload.unit_cost };
    data.inventory.push(batch);
    return demoResult(batch);
  }
  const { data } = await api.post('/inventory', payload);
  return data;
}

export async function listInventory(filters = {}) {
  if (demo()) {
    let rows = enrichInventory();
    if (filters.search) rows = rows.filter((item) => item.medicine?.medicine_name.toLowerCase().includes(filters.search.toLowerCase()));
    if (filters.medicine_id) rows = rows.filter((item) => item.medicine_id === Number(filters.medicine_id));
    if (filters.lowStock) rows = rows.filter((item) => item.isLowStock);
    if (filters.expiringSoon) rows = rows.filter((item) => item.isExpiringSoon);
    if (filters.expired) rows = rows.filter((item) => item.isExpired);
    return demoResult(rows);
  }
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.lowStock) params.set('lowStock', 'true');
  if (filters.lowStockThreshold) params.set('lowStockThreshold', String(filters.lowStockThreshold));
  if (filters.expiringSoon) params.set('expiringSoon', String(filters.expiringSoon));
  if (filters.expired) params.set('expired', 'true');
  if (filters.medicine_id) params.set('medicine_id', String(filters.medicine_id));
  if (filters.includeSuppliers === false) params.set('includeSuppliers', 'false');
  const { data } = await api.get(`/inventory${params.toString() ? `?${params.toString()}` : ''}`);
  return data || [];
}

export async function updateInventory(stockId, payload) {
  if (demo()) {
    const batch = getDemoData().inventory.find((item) => item.stock_id === Number(stockId));
    if (!batch) return demoResult(undefined);
    const quantity = payload.quantity === undefined ? Number(batch.quantity) : Number(payload.quantity);
    const unitsPerPack = payload.units_per_pack === undefined ? Number(batch.units_per_pack || 1) : Number(payload.units_per_pack);
    if (quantity !== Number(batch.quantity) || unitsPerPack !== Number(batch.units_per_pack || 1)) {
      await adjustInventory(stockId, {
        adjustment_type: 'quantity',
        expected_value: Number(batch.quantity),
        new_value: quantity,
        ...(unitsPerPack !== Number(batch.units_per_pack || 1)
          ? { expected_units_per_pack: Number(batch.units_per_pack || 1), new_units_per_pack: unitsPerPack }
          : {}),
        reason: payload.reason || 'Inventory quantity updated',
      });
    }
    if (payload.location !== undefined && String(payload.location).trim() !== String(batch.location || '')) {
      await adjustInventory(stockId, {
        adjustment_type: 'rack_location',
        expected_value: String(batch.location || ''),
        new_value: String(payload.location).trim(),
        reason: payload.reason || 'Rack location updated',
      });
    }
    const inventoryPayload = { ...payload };
    delete inventoryPayload.quantity;
    delete inventoryPayload.units_per_pack;
    delete inventoryPayload.location;
    delete inventoryPayload.reason;
    Object.assign(batch, inventoryPayload);
    return demoResult(batch);
  }
  const { data } = await api.put(`/inventory/${stockId}`, payload);
  return data;
}

export async function updateInventoryLocation(stockId, payload) {
  if (demo()) {
    const batch = getDemoData().inventory.find((item) => item.stock_id === Number(stockId));
    if (!batch) return demoResult(undefined);
    return adjustInventory(stockId, {
      adjustment_type: 'rack_location',
      expected_value: String(batch.location || ''),
      new_value: payload.location,
      reason: payload.reason || 'Rack location updated',
    });
  }
  const { data } = await api.patch(`/inventory/${stockId}/location`, payload);
  return data;
}

export async function updateInventorySellingPrice(stockId, payload) {
  if (demo()) {
    const data = getDemoData();
    const selected = data.inventory.find((item) => item.stock_id === Number(stockId));
    if (!selected) return demoResult({ data: [] });
    const updated = data.inventory.filter((item) => (
      item.is_active !== false
      && (payload.scope === 'all_batches'
        ? item.medicine_id === selected?.medicine_id
        : item.stock_id === Number(stockId))
    ));
    await adjustInventory(stockId, {
      adjustment_type: 'selling_price',
      expected_value: Number(payload.expected_selling_price ?? selected.selling_price),
      new_value: Number(payload.new_selling_price),
      scope: payload.scope || 'selected_batch',
      reason: payload.reason || 'Selling price updated',
    });
    return demoResult({ data: updated });
  }
  const { data } = await api.patch(`/inventory/${stockId}/selling-price`, payload);
  return data;
}

export async function adjustInventory(stockId, payload) {
  if (demo()) {
    const data = getDemoData();
    const selected = data.inventory.find((item) => item.stock_id === Number(stockId));
    if (!selected) throw new Error('Inventory batch not found');
    const medicine = data.medicines.find((item) => item.medicine_id === selected.medicine_id);
    const type = payload.adjustment_type;
    const isPrice = payload.adjustment_type === 'selling_price';
    const numericValue = Number(payload.new_value);
    if (!String(payload.reason || '').trim()) throw new Error('Reason for adjustment is required.');
    if ((type === 'schedule_h1' || type === 'narcotic') && !String(payload.authorization_reference || '').trim()) {
      throw new Error('Authorization / register reference is required.');
    }
    if (type === 'rack_location' && (!String(payload.new_value || '').trim() || String(payload.new_value).trim().length > 100)) {
      throw new Error('Rack location must be between 1 and 100 characters.');
    }
    if (type === 'quantity' || type === 'schedule_h1' || type === 'narcotic') {
      if (!Number.isInteger(numericValue) || numericValue < 0) throw new Error('Quantity must be a non-negative whole number.');
    } else if (isPrice && (!Number.isFinite(numericValue) || numericValue < 0 || numericValue > 9999999999.99 || Math.round(numericValue * 100) / 100 !== numericValue)) {
      throw new Error('Enter a valid selling price with up to two decimal places.');
    }
    if (isPrice && !['selected_batch', 'all_batches'].includes(payload.scope)) {
      throw new Error('Select a valid selling price adjustment scope.');
    }
    if (type === 'quantity' && payload.new_units_per_pack !== undefined
      && (!Number.isInteger(Number(payload.new_units_per_pack)) || Number(payload.new_units_per_pack) < 1)) {
      throw new Error('Units per pack must be a positive whole number.');
    }
    const currentValue = payload.adjustment_type === 'rack_location'
      ? String(selected.location || '')
      : Number(isPrice ? selected.selling_price : selected.quantity);
    if (currentValue !== payload.expected_value) throw new Error('Inventory changed since it was loaded. Refresh and try again.');
    if ((payload.adjustment_type === 'schedule_h1' && !medicine?.is_schedule_h1)
      || (payload.adjustment_type === 'narcotic' && !medicine?.is_narcotic)) {
      throw new Error('This medicine is not classified for the selected regulated stock adjustment.');
    }

    const batches = isPrice && payload.scope === 'all_batches'
      ? data.inventory.filter((item) => item.is_active !== false && item.medicine_id === selected.medicine_id)
      : [selected];
    const nextValue = payload.adjustment_type === 'rack_location' ? String(payload.new_value).trim() : numericValue;
    const changesPackSize = payload.adjustment_type === 'quantity'
      && payload.new_units_per_pack !== undefined
      && Number(payload.new_units_per_pack) !== Number(selected.units_per_pack || 1);
    const changedBatches = batches.filter((batch) => {
      const current = payload.adjustment_type === 'rack_location'
        ? String(batch.location || '')
        : Number(isPrice ? batch.selling_price : batch.quantity);
      return current !== nextValue || (batch.stock_id === selected.stock_id && changesPackSize);
    });
    if (changedBatches.length === 0) throw new Error('The new value must be different from the current value.');
    changedBatches.forEach((batch) => {
      const previousUnitsPerPack = Number(batch.units_per_pack || 1);
      const changesBatchPackSize = payload.adjustment_type === 'quantity'
        && payload.new_units_per_pack !== undefined;
      const previousValue = payload.adjustment_type === 'rack_location'
        ? String(batch.location || '')
        : changesBatchPackSize
          ? `${batch.quantity} individual units; ${previousUnitsPerPack} units per pack`
          : String(isPrice ? batch.selling_price : batch.quantity);
      if (payload.adjustment_type === 'rack_location') batch.location = nextValue;
      else if (isPrice) batch.selling_price = Number(payload.new_value);
      else batch.quantity = Number(payload.new_value);
      if (payload.adjustment_type === 'quantity' && payload.new_units_per_pack !== undefined) {
        batch.units_per_pack = Number(payload.new_units_per_pack);
      }

      data.inventoryAdjustments.unshift({
        adjustment_id: Date.now() + Math.random(),
        medicine_id: batch.medicine_id,
        stock_id: batch.stock_id,
        medicine_name: data.medicines.find((medicine) => medicine.medicine_id === batch.medicine_id)?.medicine_name || 'Unknown',
        batch_no: batch.batch_no,
        adjustment_type: payload.adjustment_type,
        previous_value: previousValue,
        updated_value: changesBatchPackSize
          ? `${payload.new_value} individual units; ${Number(payload.new_units_per_pack)} units per pack`
          : String(payload.new_value),
        reason: payload.reason,
        authorization_reference: payload.authorization_reference || null,
        adjusted_at: new Date().toISOString(),
        staff_name: 'Demo User',
      });
    });
    return selected;
  }
  const { data } = await api.patch(`/inventory/${stockId}/adjustment`, payload);
  return data?.data;
}

export async function getInventoryAdjustmentHistory(stockId) {
  if (demo()) {
    const adjustments = getDemoData().inventoryAdjustments || [];
    return stockId
      ? adjustments.filter((item) => item.stock_id === Number(stockId))
      : adjustments.slice(0, 200);
  }
  const { data } = await api.get('/inventory/adjustment-history', { params: stockId ? { stock_id: stockId } : {} });
  return data || [];
}

export async function deleteInventory(stockId) {
  if (demo()) {
    const data = getDemoData();
    data.inventory = data.inventory.filter((item) => item.stock_id !== Number(stockId));
    return demoResult({ success: true });
  }
  const { data } = await api.delete(`/inventory/${stockId}`);
  return data;
}

export async function getFefoBatches(medicineId) {
  if (demo()) return demoResult(enrichInventory().filter((item) => item.medicine_id === Number(medicineId)).sort((a, b) => new Date(a.expiry_date) - new Date(b.expiry_date)));
  const { data } = await api.get('/inventory/fefo', { params: { medicine_id: medicineId } });
  return data || [];
}

export async function createPurchase(payload) {
  if (demo()) {
    const data = getDemoData();
    const supplier = data.suppliers.find((item) => item.supplier_id === Number(payload.supplier_id));
    const item = payload.items?.[0] || {};
    const purchase = { purchase_id: Date.now(), supplier_id: payload.supplier_id, supplier, invoice_no: payload.invoice_no || `PO-DEMO-${Date.now()}`, items: payload.items || [], total_amount: Number(item.quantity || 0) * Number(item.unit_cost || 0), payment_status: payload.payment_status, purchase_date: new Date().toISOString().slice(0, 10) };
    data.purchases.unshift(purchase);
    data.inventory.push({ ...item, stock_id: Date.now(), purchase_price: item.unit_cost, medicine_id: Number(item.medicine_id) });
    return demoResult(purchase);
  }
  const { data } = await api.post('/purchases', payload);
  return data;
}

export async function confirmSupplierInvoice(payload) {
  if (demo()) {
    return demoResult({
      imported_count: payload.items.length,
      supplier: payload.supplier,
      purchase: { purchase_id: Date.now(), invoice_no: payload.supplier?.invoice_number || 'DEMO-OCR' },
    });
  }
  const { data } = await api.post('/ocr/confirm', payload);
  return data;
}

export async function extractSupplierInvoiceImage(file) {
  if (demo()) {
    return demoResult({
      supplier: { name: 'Demo Supplier', gstin: '27AABCM1234C1Z5', address: 'Demo Address', phone: '9999999999' },
      invoice: { number: 'DEMO-INV', date: '2026-08-15' },
      items: [{ medicine: 'Demo Medicine', manufacturer: 'Demo Manufacturer', hsn: '3004', pack: '30', batch: 'D123', expiry: '2028-08-01', quantity: 10, free: 0, mrp: 150, rate: 120, gst: 5, taxable_amount: 1200, amount: 1260 }],
      totals: { subtotal: 1200, tax: 60, grand_total: 1260 },
    });
  }

  const formData = new FormData();
  formData.append('invoice', file);
  const { data } = await api.post('/ocr/extract', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function listPurchases() {
  if (demo()) return demoResult(getDemoData().purchases);
  const { data } = await api.get('/purchases');
  return data || [];
}

export async function createCustomer(payload) {
  if (demo()) {
    const data = getDemoData();
    const customer = { ...payload, customer_id: Math.max(0, ...data.customers.map((item) => item.customer_id)) + 1 };
    data.customers.push(customer);
    return demoResult(customer);
  }
  const { data } = await api.post('/customers', payload);
  return data;
}

export async function listCustomers(search = '') {
  if (demo()) return demoResult(getDemoData().customers.filter((item) => `${item.customer_name} ${item.phone}`.toLowerCase().includes(String(search).toLowerCase())));
  const { data } = await api.get('/customers', { params: { search } });
  return data || [];
}

export async function searchCustomersByPhone(phone) {
  if (demo()) return demoResult(getDemoData().customers.filter((item) => item.phone.includes(String(phone || ''))));
  const { data } = await api.get('/customers/search', { params: { phone } });
  return data || [];
}

export async function updateCustomer(customerId, payload) {
  if (demo()) {
    const customer = getDemoData().customers.find((item) => item.customer_id === Number(customerId));
    if (customer) Object.assign(customer, payload);
    return demoResult(customer);
  }
  const { data } = await api.put(`/customers/${customerId}`, payload);
  return data;
}

export async function getCustomerHistory(customerId) {
  if (demo()) return demoResult(demoCustomerHistory(customerId));
  const { data } = await api.get(`/customers/${customerId}/history`);
  return data;
}

export async function createInvoice(payload) {
  if (demo()) return demoResult(createDemoInvoice(payload));
  const { data } = await api.post('/billing', payload);
  return data;
}

export async function getInvoiceById(invoiceId) {
  if (demo()) return demoResult(getDemoData().invoices.find((invoice) => invoice.invoice_id === Number(invoiceId)));
  const { data } = await api.get(`/billing/${invoiceId}`);
  return data;
}

export async function updateInvoice(invoiceId, payload) {
  if (demo()) {
    const invoice = getDemoData().invoices.find((item) => item.invoice_id === Number(invoiceId));
    if (invoice) Object.assign(invoice, payload);
    return demoResult(invoice);
  }
  const { data } = await api.put(`/billing/${invoiceId}`, payload);
  return data;
}

export async function listInvoices() {
  if (demo()) return demoResult(getDemoData().invoices);
  const { data } = await api.get('/billing');
  return data || [];
}

export async function getSettings() {
  if (demo()) return demoResult(getDemoData().settings);
  const { data } = await api.get('/settings');
  return data || {};
}

export async function updateSettings(payload) {
  if (demo()) {
    Object.assign(getDemoData().settings, payload);
    return demoResult(getDemoData().settings);
  }
  const { data } = await api.put('/settings', payload);
  return data;
}

export async function getSuppliers() {
  if (demo()) return demoResult(getDemoData().suppliers);
  const { data } = await api.get('/reports/suppliers');
  return data || [];
}

export async function getReports() {
  if (demo()) return demoResult(demoReports());
  const [sales, gst, inventory, purchases, customers, suppliers, batches] = await Promise.all([
    api.get('/reports/sales'),
    api.get('/reports/gst'),
    api.get('/reports/inventory'),
    api.get('/reports/purchases'),
    api.get('/reports/customers'),
    api.get('/reports/suppliers'),
    api.get('/reports/batches'),
  ]);

  return {
    sales: sales.data || [],
    gst: gst.data || [],
    inventory: inventory.data || [],
    purchases: purchases.data || [],
    customers: customers.data || [],
    suppliers: suppliers.data || [],
    batches: batches.data || [],
  };
}

export function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function buildInvoiceNumber(invoices = []) {
  const nextIndex = (invoices.length || 0) + 1;
  const dateKey = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `INV-${dateKey}-${String(nextIndex).padStart(3, '0')}`;
}
