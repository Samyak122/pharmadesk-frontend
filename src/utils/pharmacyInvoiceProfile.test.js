import { describe, expect, it } from 'vitest';
import { getPharmacyInvoiceProfile } from './pharmacyInvoiceProfile';

describe('getPharmacyInvoiceProfile', () => {
  it('uses the saved pharmacy details without placeholder values', () => {
    const profile = getPharmacyInvoiceProfile({
      pharmacy_name: 'North Pharmacy',
      owner_name: 'Asha Owner',
      gstin: 'GST-N',
      drug_license_number: 'DL-N',
      license_number: 'PL-N',
      license_expiry_date: '2028-01-31',
      address_line_1: '12 North Road',
      city: 'Pune',
      state: 'Maharashtra',
      pin_code: '411001',
      phone_number: '9876543210',
      email: 'north@example.com',
      website: 'https://north.example',
      invoice_footer: 'Thank you from North Pharmacy.',
    });

    expect(profile).toEqual({
      pharmacyName: 'North Pharmacy',
      ownerName: 'Asha Owner',
      gstin: 'GST-N',
      drugLicenseNumber: 'DL-N',
      pharmacistLicenseNumber: 'PL-N',
      pharmacistLicenseExpiry: '2028-01-31',
      address: '12 North Road',
      cityState: 'Pune - Maharashtra - 411001',
      contact: '9876543210 • north@example.com',
      website: 'https://north.example',
      invoiceFooter: 'Thank you from North Pharmacy.',
    });
  });
});
