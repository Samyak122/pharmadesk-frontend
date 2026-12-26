import axios from 'axios';

const adminApi = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || ''}/api/admin`,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

export default adminApi;
