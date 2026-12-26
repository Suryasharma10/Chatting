import axios from 'axios';

const backendUrl = (import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://chatting-1-f57r.onrender.com' : 'http://localhost:5000')).replace(/\/+$/, '');

const api = axios.create({
  baseURL: backendUrl.endsWith('/api') ? backendUrl : `${backendUrl}/api`,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;
