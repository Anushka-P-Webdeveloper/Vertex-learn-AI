'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Check, Lock, Shield, Trash2, X } from 'lucide-react';
import { apiFetch, getStoredUser } from '@/lib/api';

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState<any>(null);
  const [pending, setPending] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [flagged, setFlagged] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [authState, setAuthState] = useState<'checking' | 'ok' | 'forbidden'>('checking');

  const load = async () => {
    try {
      const [ov, pnd, usr, flg] = await Promise.all([
        apiFetch('/admin/analytics/overview'),
        apiFetch<any[]>('/admin/courses/pending'),
        apiFetch<any[]>('/admin/users'),
        apiFetch<any[]>('/admin/moderation/flagged-posts'),
      ]);
      setOverview(ov);
      setPending(pnd || []);
      setUsers(usr || []);
      setFlagged(flg || []);
    } catch (e: any) {
      setError(e.message);
    }
  };

  useEffect(() => {
    const user = getStoredUser();
    if (!user) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.replace(`/login?next=${next}`);
      return;
    }
    if (user.role !== 'admin') {
      setAuthState('forbidden');
      return;
    }
    setAuthState('ok');
    load();
  }, []);

  const decideCourse = async (courseId: string, decision: 'approved' | 'rejected') => {
    try {
      await apiFetch(`/courses/${courseId}/approve`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const toggleSuspend = async (userId: string) => {
    try {
      await apiFetch(`/admin/users/${userId}/suspend`, { method: 'PUT', body: JSON.stringify({}) });
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const changeRole = async (userId: string, role: string) => {
    try {
      await apiFetch(`/admin/users/${userId}/role`, { method: 'PUT', body: JSON.stringify({ role }) });
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const deleteUser = async (userId: string) => {
    try {
      await apiFetch(`/admin/users/${userId}`, { method: 'DELETE' });
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const deletePost = async (postId: string) => {
    try {
      await apiFetch(`/admin/posts/${postId}`, { method: 'DELETE' });
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (authState === 'checking') return null;
  if (authState === 'forbidden') {
    return (
      <div className="card mx-auto mt-10 max-w-md space-y-4 p-8 text-center">
        <Lock className="mx-auto h-10 w-10 text-indigo-500" />
        <h1 className="text-xl font-bold">Admin Access Required</h1>
        <p className="text-sm opacity-75">Please sign in with an Admin account to access the console.</p>
        <div className="flex justify-center gap-2 pt-1">
          <Link href="/dashboard" className="btn-secondary">Back to Dashboard</Link>
          <Link href="/login" className="btn-primary">Switch Account</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Shield className="h-6 w-6 text-indigo-500" /> Admin Console
        </h1>
        <p className="text-sm opacity-70">Approve courses, manage users, review platform metrics, and moderate flagged posts.</p>
      </div>

      {error && <div className="rounded bg-rose-500/10 p-3 text-sm text-rose-500">{error}</div>}

      {overview && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Total Users', overview.totalUsers],
            ['Approved Courses', overview.approvedCourses],
            ['Pending Approvals', overview.pendingCourses],
            ['Enrollments', overview.totalEnrollments],
            ['Certificates Issued', overview.certificatesIssued],
            ['Avg Completion', `${overview.avgCompletion}%`],
            ['AI Tutor Replies', overview.aiMessages],
            ['Flagged Posts', overview.flaggedPosts],
          ].map(([label, val]) => (
            <div key={String(label)} className="card p-4">
              <div className="text-xs opacity-70">{label}</div>
              <div className="text-2xl font-bold">{val}</div>
            </div>
          ))}
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Pending Course Approvals</h2>
        {pending.length === 0 ? (
          <div className="card p-5 text-sm opacity-70">No courses waiting for approval.</div>
        ) : (
          <div className="space-y-3">
            {pending.map((c) => (
              <div key={c.id} className="card flex flex-wrap items-center justify-between gap-4 p-4">
                <div>
                  <div className="font-semibold">{c.title}</div>
                  <div className="text-xs opacity-70">Instructor: {c.instructor?.fullName} • {c.category}</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => decideCourse(c.id, 'approved')} className="btn-primary !bg-emerald-600 !py-1.5">
                    <Check className="h-4 w-4" /> Approve
                  </button>
                  <button onClick={() => decideCourse(c.id, 'rejected')} className="btn-secondary !py-1.5 !text-rose-500">
                    <X className="h-4 w-4" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">User Management</h2>
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-xs uppercase opacity-70" style={{ borderColor: 'var(--border)' }}>
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Role</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b last:border-0" style={{ borderColor: 'var(--border)' }}>
                  <td className="p-3 font-medium">{u.fullName}</td>
                  <td className="p-3 opacity-80">{u.email}</td>
                  <td className="p-3">
                    <select
                      aria-label={`Role for ${u.fullName}`}
                      value={u.role}
                      onChange={(e) => changeRole(u.id, e.target.value)}
                      className="rounded border px-2 py-1 text-xs uppercase"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                    >
                      <option value="student">student</option>
                      <option value="instructor">instructor</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="p-3 text-xs">{u.isActive ? 'Active' : 'Suspended'}</td>
                  <td className="p-3 flex flex-wrap gap-2">
                    <button onClick={() => toggleSuspend(u.id)} className="btn-secondary !px-2.5 !py-1 !text-xs">
                      {u.isActive ? 'Suspend' : 'Activate'}
                    </button>
                    <button onClick={() => deleteUser(u.id)} className="btn-secondary !px-2.5 !py-1 !text-xs !text-rose-500">
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Flagged Forum Posts</h2>
        {flagged.length === 0 ? (
          <div className="card p-5 text-sm opacity-70">No flagged posts.</div>
        ) : (
          <div className="space-y-2">
            {flagged.map((p) => (
              <div key={p.id} className="card flex items-center justify-between gap-4 p-4 text-sm">
                <div>
                  <div className="text-xs opacity-70">{p.author?.fullName} in {p.thread?.title}</div>
                  <div>{p.content}</div>
                </div>
                <button onClick={() => deletePost(p.id)} className="btn-secondary !text-rose-500">
                  <Trash2 className="h-4 w-4" /> Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
