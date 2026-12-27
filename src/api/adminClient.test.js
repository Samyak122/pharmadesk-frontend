import { describe, expect, it } from 'vitest';
import { getAdminApiBaseUrl } from './adminClient';

describe('getAdminApiBaseUrl', () => {
  it('uses the configured API origin when the URL already ends in /api', () => {
    expect(getAdminApiBaseUrl('https://backend.example.com/api/')).toBe(
      'https://backend.example.com/api/admin',
    );
  });

  it('adds /api when the configured URL is only an origin', () => {
    expect(getAdminApiBaseUrl('https://backend.example.com')).toBe(
      'https://backend.example.com/api/admin',
    );
  });

  it('uses the local API route when no API URL is configured', () => {
    expect(getAdminApiBaseUrl('')).toBe('/api/admin');
  });
});
