import { describe, expect, it } from 'vitest';
import {
  buildCreatePharmacistPayload,
  getPharmacistFormError,
} from './pharmacistManagement';

const form = {
  full_name: '  Asha Pharmacist ',
  username: '  asha01 ',
  pharmacy_id: '22',
  phone: ' 1234567890 ',
  email: ' asha@example.com ',
  password: 'secret-pass',
  confirm_password: 'secret-pass',
};

describe('pharmacist account form helpers', () => {
  it('creates a normalized payload without confirmation fields or client-selected roles', () => {
    expect(buildCreatePharmacistPayload(form, false)).toEqual({
      full_name: 'Asha Pharmacist',
      username: 'asha01',
      pharmacy_id: 22,
      phone: '1234567890',
      email: 'asha@example.com',
      password: 'secret-pass',
    });
  });

  it('requests a server-generated temporary password without sending plaintext form passwords', () => {
    expect(buildCreatePharmacistPayload(form, true)).toEqual({
      full_name: 'Asha Pharmacist',
      username: 'asha01',
      pharmacy_id: 22,
      phone: '1234567890',
      email: 'asha@example.com',
      generate_temporary_password: true,
    });
  });

  it('requires matching passwords only when the user chooses the password', () => {
    expect(getPharmacistFormError(form, false)).toBe('');
    expect(getPharmacistFormError({ ...form, confirm_password: 'different' }, false))
      .toMatch(/do not match/);
    expect(getPharmacistFormError({ ...form, password: '', confirm_password: '' }, true)).toBe('');
  });
});
