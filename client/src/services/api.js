import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

const SESSION_ENDPOINTS = /\/auth\/(login|register|refresh|logout|google|change-password|otp\/(request|verify))$/;

// A login that is also a resident elsewhere can switch to its resident view; the choice lives for this tab only.
export const VIEW_KEY = 'stayos.view';
export const readView = () => {
  try {
    return sessionStorage.getItem(VIEW_KEY);
  } catch {
    return null;
  }
};
export const writeView = (view) => {
  try {
    if (view) sessionStorage.setItem(VIEW_KEY, view);
    else sessionStorage.removeItem(VIEW_KEY);
  } catch {
    /* storage blocked: the switch just won't persist across reloads */
  }
};

const readCookie = (name) =>
  document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${name}=`))
    ?.split('=')[1];

// Double-submit CSRF: echo the server's readable cookie back as a header when it is present.
api.interceptors.request.use((config) => {
  const csrf = readCookie('csrfToken');
  if (csrf) config.headers['X-CSRF-Token'] = csrf;
  if (readView() === 'student') config.headers['X-Act-As'] = 'student';
  return config;
});

// Share one in-flight refresh between concurrent 401s.
let refreshing = null;
const refreshSession = () => {
  refreshing ??= api.post('/auth/refresh').finally(() => {
    refreshing = null;
  });
  return refreshing;
};

const normalize = (error) => {
  const data = error.response?.data;
  const normalized = new Error(data?.message || error.message || 'Something went wrong');
  normalized.status = error.response?.status;
  normalized.errors = data?.errors ?? [];
  normalized.code = data?.code;
  return normalized;
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config } = error;
    const expired = error.response?.status === 401 && config && !config._retried && !SESSION_ENDPOINTS.test(config.url ?? '');

    if (expired) {
      config._retried = true;
      try {
        await refreshSession();
        return api(config);
      } catch {
        // Refresh failed: surface the original 401 below.
      }
    }
    return Promise.reject(normalize(error));
  },
);

export default api;
