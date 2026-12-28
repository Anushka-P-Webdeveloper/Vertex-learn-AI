'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Award, Flame, Play, Sparkles } from 'lucide-react';
import { apiFetch, getStoredUser } from '@/lib/api';

export default function DashboardPage() {
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [badges, setBadges] = useState<any[]>([]);
  const [streak, setStreak] = useState<any>({ currentStreak: 0, longestStreak: 0 });
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const user = getStoredUser();
    if (!user) {
      setError('Please sign in to view your dashboard.');
      setLoading(false);
      return;
    }
    Promise.all([
      apiFetch<any[]>('/enrollments/me'),
      apiFetch<any[]>('/users/me/badges'),
      apiFetch<any>('/users/me/streak'),
      apiFetch<any[]>('/recommendations/me'),
    ])
      .then(([enr, bdg, str, rec]) => {
        setEnrollments(enr || []);
        setBadges(bdg || []);
        setStreak(str || { currentStreak: 0, longestStreak: 0 });
        setRecommendations(rec || []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="py-12 text-center text-sm opacity-70">Loading dashboard...</div>;
  if (error) {
    return (
      <div className="card mx-auto max-w-md space-y-3 p-6 text-center">
        <p className="text-sm text-rose-500">{error}</p>
        <Link href="/login" className="btn-primary">Sign in</Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Student Dashboard</h1>
          <p className="text-sm opacity-70">Track your courses, streaks, badges, and recommended next steps.</p>
        </div>
        <Link href="/courses" className="btn-primary">Explore Catalog</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card flex items-center gap-3 p-5">
          <div className="rounded-lg bg-amber-500/15 p-3 text-amber-500"><Flame className="h-6 w-6" /></div>
          <div>
            <div className="text-2xl font-bold">{streak.currentStreak || 0} days</div>
            <div className="text-xs opacity-70">Current Streak (Best: {streak.longestStreak || 0})</div>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-5">
          <div className="rounded-lg bg-indigo-500/15 p-3 text-indigo-500"><Play className="h-6 w-6" /></div>
          <div>
            <div className="text-2xl font-bold">{enrollments.length}</div>
            <div className="text-xs opacity-70">Enrolled Courses</div>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-5">
          <div className="rounded-lg bg-emerald-500/15 p-3 text-emerald-500"><Award className="h-6 w-6" /></div>
          <div>
            <div className="text-2xl font-bold">{badges.length}</div>
            <div className="text-xs opacity-70">Badges Earned</div>
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">My Courses</h2>
        {enrollments.length === 0 ? (
          <div className="card p-8 text-center text-sm opacity-75">
            You are not enrolled in any courses yet. <Link href="/courses" className="text-indigo-500 underline">Browse catalog</Link>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {enrollments.map((enr) => {
              const pct = Math.round(enr.progressPercent || 0);
              return (
                <div key={enr.id} className="card flex flex-col justify-between gap-4 p-5">
                  <div className="space-y-2">
                    <span className="rounded bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-500">
                      {enr.course?.category}
                    </span>
                    <h3 className="font-semibold">{enr.course?.title}</h3>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="text-xs opacity-70">{pct}% completed</div>
                  </div>
                  <div className="flex gap-2">
                    <Link href={`/learn/${enr.courseId}`} className="btn-primary flex-1 !py-1.5">
                      {pct === 100 ? 'Review' : 'Resume'}
                    </Link>
                    <Link href={`/courses/${enr.courseId}`} className="btn-secondary !py-1.5">
                      Details
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {badges.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Earned Badges</h2>
          <div className="flex flex-wrap gap-3">
            {badges.map((b) => (
              <div key={b.id} className="card flex items-center gap-2 px-4 py-2 text-sm">
                <span>{b.icon || '🏅'}</span>
                <span className="font-medium">{b.name}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {recommendations.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Sparkles className="h-5 w-5 text-indigo-500" /> Recommended For You
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {recommendations.map((rec) => (
              <div key={rec.id} className="card flex flex-col justify-between gap-3 p-5">
                <div className="space-y-1">
                  <div className="text-xs font-medium text-indigo-500">{rec.course?.difficulty}</div>
                  <h3 className="font-semibold">{rec.course?.title}</h3>
                  <p className="text-xs opacity-75">{rec.reason}</p>
                </div>
                <Link href={`/courses/${rec.course?.id}`} className="btn-secondary !py-1.5">
                  View Course
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
