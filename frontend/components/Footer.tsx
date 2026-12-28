'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { AuthUser, getStoredUser } from '@/lib/api';

export default function Footer() {
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    const sync = () => setUser(getStoredUser());
    sync();
    window.addEventListener('vl-auth-change', sync);
    return () => window.removeEventListener('vl-auth-change', sync);
  }, []);

  return (
    <footer className="mt-12 border-t print:hidden" style={{ borderColor: 'var(--border)' }}>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs opacity-70 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 font-medium">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-indigo-600 to-cyan-500 text-white">
            <GraduationCap className="h-3.5 w-3.5" />
          </span>
          <span>Vertex Learn AI • Vertexon Learning Technologies</span>
        </div>
        <div className="flex items-center gap-5">
          <Link href="/courses" className="hover:opacity-100">Catalog</Link>
          {user && <Link href="/dashboard" className="hover:opacity-100">Dashboard</Link>}
          {(user?.role === 'instructor' || user?.role === 'admin') && (
            <Link href="/instructor" className="hover:opacity-100">Instructor Studio</Link>
          )}
          {user?.role === 'admin' && (
            <Link href="/admin" className="hover:opacity-100">Admin</Link>
          )}
        </div>
      </div>
    </footer>
  );
}
