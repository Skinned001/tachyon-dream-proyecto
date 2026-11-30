import axios from 'axios';

export const SESSION_INVALIDATED_EVENT = 'hief:session-invalidated';
export const SESSION_NOTICE_STORAGE_KEY = 'hief_session_notice';

export const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export default axiosClient;

const AUTH_EXEMPT_PATHS = ['/auth/login', '/auth/register', '/auth/logout'];

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status: number | undefined = error.response?.status;
    const requestUrl = String(error.config?.url ?? '');
    const backendData = error.response?.data;
    const message: string =
      backendData?.error ||
      backendData?.mensaje ||
      backendData?.message ||
      'Error de conexión con el servidor';

    const isAuthExempt = AUTH_EXEMPT_PATHS.some((path) =>
      requestUrl.includes(path),
    );

    if (!isAuthExempt && typeof window !== 'undefined') {
      const normalized = message.toLowerCase();
      const isAccountBlocked =
        status === 403 &&
        (normalized.includes('inactiva') || normalized.includes('bloqueada'));
      const isSessionExpired =
        status === 401 &&
        (normalized.includes('sesión') ||
          normalized.includes('sesion') ||
          normalized.includes('token'));

      if (isAccountBlocked || isSessionExpired) {
        window.dispatchEvent(
          new CustomEvent<string>(SESSION_INVALIDATED_EVENT, {
            detail: message,
          }),
        );
      }
    }

    return Promise.reject(new Error(message));
  },
);
