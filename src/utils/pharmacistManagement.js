export function getPharmacistFormError(form, generateTemporaryPassword) {
  if (!form.full_name.trim()) return 'Full name is required.';
  if (!form.username.trim()) return 'Username is required.';
  if (!form.pharmacy_id) return 'Select a pharmacy.';
  if (!generateTemporaryPassword) {
    if (!form.password) return 'Password is required.';
    if (form.password !== form.confirm_password) return 'The passwords do not match.';
  }
  return '';
}

export function buildCreatePharmacistPayload(form, generateTemporaryPassword) {
  const payload = {
    full_name: form.full_name.trim(),
    username: form.username.trim(),
    pharmacy_id: Number(form.pharmacy_id),
    phone: form.phone.trim() || null,
    email: form.email.trim() || null,
  };
  if (generateTemporaryPassword) {
    payload.generate_temporary_password = true;
  } else {
    payload.password = form.password;
  }
  return payload;
}
