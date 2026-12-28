import { describe, expect, it } from 'vitest';
import {
  buildPharmacyRegistrationPayload,
  getPharmacyRegistrationError,
} from './pharmacyRegistration';

const form = {
  pharmacy_name: ' North Pharmacy ',
  owner_name: ' Asha Owner ',
  email: ' north@example.com ',
  phone: ' 1234567890 ',
  gstin: ' GST-001 ',
  license_no: ' DL-002 ',
  license_expiry_date: '2027-12-31',
  username: ' north-user ',
  password: 'secure-password',
};

describe('pharmacy registration form helpers', () => {
  it('builds a normalized single pharmacy-and-account payload', () => {
    expect(buildPharmacyRegistrationPayload(form, false)).toEqual({
      pharmacy_name: 'North Pharmacy',
      owner_name: 'Asha Owner',
      email: 'north@example.com',
      phone: '1234567890',
      gstin: 'GST-001',
      license_no: 'DL-002',
      license_expiry_date: '2027-12-31',
      username: 'north-user',
      password: 'secure-password',
    });
  });

  it('omits plaintext password when requesting server-side temporary credentials', () => {
    expect(buildPharmacyRegistrationPayload(form, true)).toEqual({
      pharmacy_name: 'North Pharmacy',
      owner_name: 'Asha Owner',
      email: 'north@example.com',
      phone: '1234567890',
      gstin: 'GST-001',
      license_no: 'DL-002',
      license_expiry_date: '2027-12-31',
      username: 'north-user',
      generate_temporary_password: true,
    });
  });

  it('requires pharmacy identity and manual password when temporary generation is off', () => {
    expect(getPharmacyRegistrationError(form, false)).toBe('');
    expect(getPharmacyRegistrationError({ ...form, owner_name: '' }, false)).toMatch(/Owner name/);
    expect(getPharmacyRegistrationError({ ...form, password: '' }, false)).toMatch(/Password/);
    expect(getPharmacyRegistrationError({ ...form, password: '' }, true)).toBe('');
  });
});
