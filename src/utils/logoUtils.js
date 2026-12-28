import defaultLogo from '../assets/images/logo.jpeg';

export function resolvePharmacyLogo(settings = {}) {
  return settings.logo_url?.trim() || defaultLogo;
}
