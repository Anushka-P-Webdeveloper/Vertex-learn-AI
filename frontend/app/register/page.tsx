'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiFetch, AuthUser, saveSession } from '@/lib/api';

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'student' | 'instructor'>('student');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token?: string; refresh_token?: string; user: AuthUser }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password, role }),
      });
      saveSession(res.access_token || '', res.refresh_token, res.user);
      router.push(res.user.role === 'instructor' ? '/instructor' : '/dashboard');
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
          <h1 className="text-2xl font-bold">Create account</h1>
          <p className="text-sm opacity-70">Join Vertex Learn AI as a student or instructor</p>
        </div>

        {error && <div className="rounded-md bg-rose-500/10 p-3 text-sm text-rose-500">{error}</div>}

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">
              Full Name <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <input required className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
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
            <input type="password" required minLength={6} className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Account Role</label>
            <select className="input" value={role} onChange={(e) => setRole(e.target.value as any)}>
              <option value="student">Student</option>
              <option value="instructor">Instructor</option>
            </select>
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="text-center text-xs opacity-70">
          Already have an account? <Link href="/login" className="font-medium text-indigo-500">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
