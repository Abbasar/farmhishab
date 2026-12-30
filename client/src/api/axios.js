import axios from 'axios';

const resolveBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }

  if (typeof window !== 'undefined') {
    const { hostname, pathname } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return '/api';
    }
    if (pathname.startsWith('/farmhishab')) {
      return '/farmhishab/api';
    }
  }

  // Default production API (Vercel frontend -> cPanel MySQL backend)
  return 'https://hafblbd.com/farmhishab/api';
};

const basePath = import.meta.env.BASE_URL || '/';
const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`;

const api = axios.create({
  baseURL: resolveBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to add auth token & active farm ID
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('farmhishab_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const activeFarmId = localStorage.getItem('farmhishab_active_farm_id');
    if (activeFarmId) {
      config.headers['x-farm-id'] = activeFarmId;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor to catch 401s
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const isAuthRoute =
        error.config.url.includes('/auth/login') ||
        error.config.url.includes('/auth/register');
      if (!isAuthRoute) {
        localStorage.removeItem('farmhishab_token');
        localStorage.removeItem('farmhishab_user');
        const loginPath = `${normalizedBase}login`;
        if (window.location.pathname !== loginPath) {
          window.location.href = loginPath;
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
