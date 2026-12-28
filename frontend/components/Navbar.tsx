'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Bell, BookOpen, GraduationCap, LogOut, Menu, Moon, Shield, Sun, X } from 'lucide-react';
import { apiFetch, AuthUser, clearSession, getStoredUser } from '@/lib/api';

type Notif = { id: string; title: string; body: string; isRead: boolean; createdAt: string };

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [dark, setDark] = useState(false);
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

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
    setMobileOpen(false);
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
  const navClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      active
        ? 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 shadow-xs'
        : 'opacity-75 hover:bg-slate-500/10 hover:opacity-100'
    }`;

  const initials = (user?.fullName || 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="glass sticky top-0 z-40 border-b print:hidden" style={{ borderColor: 'var(--border)' }}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link href="/" className="group flex items-center gap-2.5 font-bold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-500 text-white shadow-md shadow-indigo-500/25 transition group-hover:scale-105">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="text-base tracking-tight">
              Vertex Learn <span className="gradient-text">AI</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <Link href="/courses" className={navClass(pathname.startsWith('/courses'))}>
              Catalog
            </Link>
            {user && (
              <Link href="/dashboard" className={navClass(pathname.startsWith('/dashboard'))}>
                Dashboard
              </Link>
            )}
            {(user?.role === 'instructor' || user?.role === 'admin') && (
              <Link href="/instructor" className={navClass(pathname.startsWith('/instructor'))}>
                <BookOpen className="h-4 w-4" /> Studio
              </Link>
            )}
            {user?.role === 'admin' && (
              <Link href="/admin" className={navClass(pathname.startsWith('/admin'))}>
                <Shield className="h-4 w-4" /> Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="btn-secondary !rounded-xl !p-2"
            title="Toggle theme"
            aria-label="Toggle dark mode"
          >
            {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <>
              <div className="relative">
                <button
                  onClick={() => setShowNotifs((v) => !v)}
                  className="btn-secondary relative !rounded-xl !p-2"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unread > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white shadow">
                      {unread}
                    </span>
                  )}
                </button>
                {showNotifs && (
                  <div className="card absolute right-0 mt-2 w-80 p-2.5 shadow-xl">
                    <div className="mb-1.5 flex items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider opacity-70">
                      <span>Notifications</span>
                      <button onClick={() => setShowNotifs(false)} className="text-indigo-500 hover:underline">
                        Close
                      </button>
                    </div>
                    {notifs.length === 0 ? (
                      <p className="px-2 py-5 text-center text-xs opacity-60">No notifications yet.</p>
                    ) : (
                      <div className="max-h-64 space-y-1 overflow-y-auto">
                        {notifs.map((n) => (
                          <button
                            key={n.id}
                            onClick={() => markRead(n.id)}
                            className={`w-full rounded-lg px-2.5 py-2 text-left text-xs transition ${
                              n.isRead ? 'opacity-60 hover:opacity-85' : 'bg-indigo-500/10 hover:bg-indigo-500/15'
                            }`}
                          >
                            <div className="font-semibold">{n.title}</div>
                            <div className="mt-0.5 opacity-80">{n.body}</div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div
                className="hidden items-center gap-2 rounded-full border py-1 pl-1.5 pr-3 text-xs sm:flex"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-cyan-500 text-[10px] font-bold text-white">
                  {initials}
                </span>
                <span className="font-medium">{user.fullName}</span>
                <span className="rounded-md bg-indigo-500/12 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-indigo-600 dark:text-indigo-400">
                  {user.role}
                </span>
              </div>

              <button onClick={handleLogout} className="btn-secondary !rounded-xl !px-2.5 !py-2" title="Sign out">
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link href="/login" className="btn-secondary !py-1.5">
                Sign in
              </Link>
              <Link href="/register" className="btn-primary !py-1.5">
                Get started
              </Link>
            </div>
          )}

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="btn-secondary !rounded-xl !p-2 md:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t px-4 py-3 md:hidden" style={{ borderColor: 'var(--border)' }}>
          <div className="flex flex-col gap-1">
            <Link href="/courses" className={navClass(pathname.startsWith('/courses'))}>Catalog</Link>
            {user && <Link href="/dashboard" className={navClass(pathname.startsWith('/dashboard'))}>Dashboard</Link>}
            {(user?.role === 'instructor' || user?.role === 'admin') && (
              <Link href="/instructor" className={navClass(pathname.startsWith('/instructor'))}>Studio</Link>
            )}
            {user?.role === 'admin' && (
              <Link href="/admin" className={navClass(pathname.startsWith('/admin'))}>Admin</Link>
            )}
            {!user && (
              <div className="mt-2 flex gap-2">
                <Link href="/login" className="btn-secondary flex-1 !py-1.5">Sign in</Link>
                <Link href="/register" className="btn-primary flex-1 !py-1.5">Get started</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
