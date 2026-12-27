import axios from 'axios';

export function getAdminApiBaseUrl(apiUrl) {
  if (typeof apiUrl !== 'string' || !apiUrl.trim()) return '/api/admin';

  const normalizedApiUrl = apiUrl.trim().replace(/\/+$/, '').replace(/\/api$/i, '');
  return `${normalizedApiUrl}/api/admin`;
}

const adminApi = axios.create({
  baseURL: getAdminApiBaseUrl(import.meta.env.VITE_API_URL),
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

export default adminApi;
