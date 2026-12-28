export function getPharmacyInvoiceProfile(settings = {}) {
  return {
    pharmacyName: settings.pharmacy_name || '',
    ownerName: settings.owner_name || '',
    gstin: settings.gstin || '',
    drugLicenseNumber: settings.drug_license_number || '',
    pharmacistLicenseNumber: settings.license_number || '',
    pharmacistLicenseExpiry: settings.license_expiry_date || '',
    address: [settings.address_line_1, settings.address_line_2].filter(Boolean).join(', '),
    cityState: [settings.city, settings.state, settings.pin_code].filter(Boolean).join(' - '),
    contact: [settings.phone_number, settings.email].filter(Boolean).join(' • '),
    website: settings.website || '',
    invoiceFooter: settings.invoice_footer || '',
  };
}
