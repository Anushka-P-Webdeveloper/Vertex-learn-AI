const RAW_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/+$/, '');
export const API_BASE = RAW_BASE.endsWith('/api/v1') ? RAW_BASE : `${RAW_BASE}/api/v1`;

export type AuthUser = {
  id: string;
  fullName: string;
  email: string;
  role: 'student' | 'instructor' | 'admin';
};

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('vl_access_token');
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('vl_user');
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function saveSession(accessToken: string, refreshToken: string | undefined, user: AuthUser) {
  localStorage.setItem('vl_access_token', accessToken);
  if (refreshToken) localStorage.setItem('vl_refresh_token', refreshToken);
  localStorage.setItem('vl_user', JSON.stringify(user));
  window.dispatchEvent(new Event('vl-auth-change'));
}

export function clearSession() {
  localStorage.removeItem('vl_access_token');
  localStorage.removeItem('vl_refresh_token');
  localStorage.removeItem('vl_user');
  window.dispatchEvent(new Event('vl-auth-change'));
}

export async function apiFetch<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const res = await fetch(`${API_BASE}${cleanPath}`, { ...init, headers });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      message = errBody?.error?.message || errBody?.message || message;
    } catch {
      // ignore non-json error
    }
    const isAuthEndpoint = cleanPath.startsWith('/auth/login') || cleanPath.startsWith('/auth/register');
    if (res.status === 401 && !isAuthEndpoint && typeof window !== 'undefined') {
      const currPath = window.location.pathname;
      if (currPath !== '/login' && currPath !== '/register') {
        clearSession();
        const next = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.replace(`/login?next=${next}`);
      }
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}
