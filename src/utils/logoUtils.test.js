import { describe, expect, it } from 'vitest';
import { resolvePharmacyLogo } from './logoUtils';

describe('resolvePharmacyLogo', () => {
  it('uses the saved pharmacy logo and falls back when none is configured', () => {
    const logo = resolvePharmacyLogo({ logo_url: 'https://example.com/custom-logo.png' });
    const fallback = resolvePharmacyLogo({});

    expect(typeof logo).toBe('string');
    expect(logo).toBe('https://example.com/custom-logo.png');
    expect(logo).not.toBe(fallback);
    expect(logo.length).toBeGreaterThan(0);
  });
});
