import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Handler global para 401 fora do login (token expirado/invalidado, usuario
 * desativado, troca de senha etc.). O AuthProvider registra a callback que
 * limpa a sessao e navega para /login pelo React Router — sem
 * `window.location.reload()` (que travava a tela em "Carregando sua sessao"
 * quando o backend estava fora do ar).
 */
type UnauthorizedHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;

/** Registra o handler de 401. Retorna uma funcao para remover o registro. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): () => void {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = null;
  };
}

// Interceptor para injetar o Token JWT automaticamente em todas as requisições
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Interceptor de resposta para tratamento global de erros (ex: 401 Unauthorized)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isUnauthorized = error.response?.status === 401;
    // O login respondendo 401 (credenciais erradas) não deve encerrar sessão.
    const isLoginRequest = Boolean(error.config?.url?.includes('/auth/login'));

    if (isUnauthorized && !isLoginRequest) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      unauthorizedHandler?.();
    }
    return Promise.reject(error);
  }
);
