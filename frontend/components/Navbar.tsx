'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Bell, BookOpen, GraduationCap, LogOut, Moon, Shield, Sun } from 'lucide-react';
import { apiFetch, AuthUser, clearSession, getStoredUser } from '@/lib/api';

type Notif = { id: string; title: string; body: string; isRead: boolean; createdAt: string };

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [dark, setDark] = useState(false);
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);

  useEffect(() => {
    const sync = () => setUser(getStoredUser());
    sync();
    window.addEventListener('vl-auth-change', sync);
    const savedTheme = localStorage.getItem('vl_theme');
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
      setDark(true);
    }
    return () => window.removeEventListener('vl-auth-change', sync);
  }, []);

  useEffect(() => {
    if (!user) {
      setNotifs([]);
      return;
    }
    apiFetch<Notif[]>('/notifications/me')
      .then((data) => setNotifs(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, [user, pathname]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('vl_theme', next ? 'dark' : 'light');
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    clearSession();
    router.push('/login');
  };

  const markRead = async (id: string) => {
    try {
      await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
      setNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch {
      // ignore
    }
  };

  const unread = notifs.filter((n) => !n.isRead).length;

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur"
      style={{ backgroundColor: 'color-mix(in srgb, var(--surface) 88%, transparent)', borderColor: 'var(--border)' }}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="text-base">
              Vertex Learn <span className="text-indigo-500">AI</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <Link
              href="/courses"
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                pathname.startsWith('/courses') ? 'bg-indigo-500/10 text-indigo-500' : 'opacity-80 hover:opacity-100'
              }`}
            >
              Catalog
            </Link>
            {user && (
              <Link
                href="/dashboard"
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                  pathname.startsWith('/dashboard') ? 'bg-indigo-500/10 text-indigo-500' : 'opacity-80 hover:opacity-100'
                }`}
              >
                Dashboard
              </Link>
            )}
            {(user?.role === 'instructor' || user?.role === 'admin') && (
              <Link
                href="/instructor"
                className={`flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium ${
                  pathname.startsWith('/instructor') ? 'bg-indigo-500/10 text-indigo-500' : 'opacity-80 hover:opacity-100'
                }`}
              >
                <BookOpen className="h-4 w-4" /> Studio
              </Link>
            )}
            {user?.role === 'admin' && (
              <Link
                href="/admin"
                className={`flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium ${
                  pathname.startsWith('/admin') ? 'bg-indigo-500/10 text-indigo-500' : 'opacity-80 hover:opacity-100'
                }`}
              >
                <Shield className="h-4 w-4" /> Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="btn-secondary !p-2"
            title="Toggle theme"
            aria-label="Toggle dark mode"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <>
              <div className="relative">
                <button
                  onClick={() => setShowNotifs((v) => !v)}
                  className="btn-secondary relative !p-2"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unread > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                      {unread}
                    </span>
                  )}
                </button>
                {showNotifs && (
                  <div className="card absolute right-0 mt-2 w-80 p-2 shadow-lg">
                    <div className="mb-1 flex items-center justify-between px-2 py-1 text-xs font-semibold uppercase tracking-wide opacity-70">
                      <span>Notifications</span>
                      <button onClick={() => setShowNotifs(false)} className="text-indigo-500">
                        Close
                      </button>
                    </div>
                    {notifs.length === 0 ? (
                      <p className="px-2 py-4 text-center text-xs opacity-60">No notifications yet.</p>
                    ) : (
                      <div className="max-h-64 space-y-1 overflow-y-auto">
                        {notifs.map((n) => (
                          <button
                            key={n.id}
                            onClick={() => markRead(n.id)}
                            className={`w-full rounded-md px-2 py-2 text-left text-xs transition ${
                              n.isRead ? 'opacity-60' : 'bg-indigo-500/10'
                            }`}
                          >
                            <div className="font-semibold">{n.title}</div>
                            <div className="opacity-80">{n.body}</div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="hidden items-center gap-2 rounded-full border px-3 py-1 text-xs sm:flex" style={{ borderColor: 'var(--border)' }}>
                <span className="font-medium">{user.fullName}</span>
                <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 font-semibold uppercase text-indigo-500">
                  {user.role}
                </span>
              </div>

              <button onClick={handleLogout} className="btn-secondary !px-2.5 !py-1.5" title="Sign out">
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="btn-secondary !py-1.5">
                Sign in
              </Link>
              <Link href="/register" className="btn-primary !py-1.5">
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
