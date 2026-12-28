'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiFetch, AuthUser, saveSession } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('student@vertex.test');
  const [password, setPassword] = useState('demopassword');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token?: string; refresh_token?: string; user: AuthUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      saveSession(res.access_token || '', res.refresh_token, res.user);
      const nextParam = new URLSearchParams(window.location.search).get('next');
      if (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')) {
        router.push(nextParam);
      } else if (res.user.role === 'admin') {
        router.push('/admin');
      } else if (res.user.role === 'instructor') {
        router.push('/instructor');
      } else {
        router.push('/dashboard');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="card space-y-5 p-6">
        <div>
          <h1 className="text-2xl font-bold">Sign in</h1>
          <p className="text-sm opacity-70">Access your Vertex Learn AI workspace</p>
        </div>

        {error && <div className="rounded-md bg-rose-500/10 p-3 text-sm text-rose-500">{error}</div>}

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">
              Email <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <input type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Password <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <input type="password" required className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--border)' }}>
          <div className="mb-2 font-semibold opacity-80">Demo Accounts (password: <code>demopassword</code>)</div>
          <div className="flex flex-wrap gap-2">
            {[
              ['Student', 'student@vertex.test'],
              ['Instructor', 'instructor@vertex.test'],
              ['Admin', 'admin@vertex.test'],
            ].map(([label, addr]) => (
              <button
                key={addr}
                type="button"
                onClick={() => {
                  setEmail(addr);
                  setPassword('demopassword');
                }}
                className="btn-secondary !px-2.5 !py-1 !text-xs"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <p className="text-center text-xs opacity-70">
          New here? <Link href="/register" className="font-medium text-indigo-500">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
