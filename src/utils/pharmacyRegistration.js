export function getPharmacyRegistrationError(form, generateTemporaryPassword) {
  if (!form.pharmacy_name.trim()) return 'Pharmacy name is required.';
  if (!form.owner_name.trim()) return 'Owner name is required.';
  if (!form.username.trim()) return 'Username is required.';
  if (!generateTemporaryPassword && !form.password) return 'Password is required.';
  return '';
}

export function buildPharmacyRegistrationPayload(form, generateTemporaryPassword) {
  const payload = {
    pharmacy_name: form.pharmacy_name.trim(),
    owner_name: form.owner_name.trim(),
    email: form.email.trim() || null,
    phone: form.phone.trim() || null,
    gstin: form.gstin.trim() || null,
    license_no: form.license_no.trim() || null,
    license_expiry_date: form.license_expiry_date || null,
    username: form.username.trim(),
  };
  if (generateTemporaryPassword) {
    payload.generate_temporary_password = true;
  } else {
    payload.password = form.password;
  }
  return payload;
}
