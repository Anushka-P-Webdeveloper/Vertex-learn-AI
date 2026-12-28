'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, FileText, Megaphone, MessageSquare, Play, Sparkles, Trophy } from 'lucide-react';
import { apiFetch, getStoredUser } from '@/lib/api';

export default function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [course, setCourse] = useState<any>(null);
  const [flashcards, setFlashcards] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [submissionUrls, setSubmissionUrls] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [userRole, setUserRole] = useState<'student' | 'instructor' | 'admin' | null>(null);

  useEffect(() => {
    const user = getStoredUser();
    setUserRole(user?.role || null);
    apiFetch(`/courses/${id}`)
      .then((c) => setCourse(c))
      .catch((e) => setError(e.message));
    if (user) {
      apiFetch<any[]>(`/leaderboard/${id}`).then(setLeaderboard).catch(() => {});
      if (user.role === 'student') {
        apiFetch<any[]>('/enrollments/me')
          .then((enrs) => setIsEnrolled((enrs || []).some((e) => e.courseId === id)))
          .catch(() => {});
      }
    }
  }, [id]);

  const enroll = async () => {
    const user = getStoredUser();
    if (!user) {
      router.push('/login');
      return;
    }
    if (isEnrolled) {
      router.push(`/learn/${id}`);
      return;
    }
    setEnrolling(true);
    setError('');
    try {
      await apiFetch(`/courses/${id}/enroll`, { method: 'POST' });
      setIsEnrolled(true);
      setMessage('Enrolled successfully! Opening learning player...');
      router.push(`/learn/${id}`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setEnrolling(false);
    }
  };

  const generateFlashcards = async (moduleId: string) => {
    try {
      const cards = await apiFetch<any[]>(`/ai/modules/${moduleId}/flashcards`, { method: 'POST' });
      setFlashcards(cards);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const submitAssignment = async (assignmentId: string) => {
    const val = (submissionUrls[assignmentId] || '').trim();
    if (!val) return;
    setError('');
    try {
      await apiFetch(`/assignments/${assignmentId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ fileUrl: val, notes: val }),
      });
      setSubmissionUrls((prev) => ({ ...prev, [assignmentId]: '' }));
      setMessage('Assignment submitted successfully!');
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (!course) {
    return (
      <div className="py-12 text-center text-sm opacity-70">
        {error ? <span className="text-rose-500">{error}</span> : 'Loading course...'}
      </div>
    );
  }

  const isStudent = userRole === 'student';
  const isStaff = userRole === 'instructor' || userRole === 'admin';

  return (
    <div className="space-y-6">
      <div className="card space-y-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="rounded bg-indigo-500/10 px-2 py-0.5 font-medium text-indigo-500">{course.category}</span>
              <span className="capitalize opacity-70">{course.difficulty}</span>
              <span className="rounded bg-emerald-500/10 px-2 py-0.5 uppercase text-emerald-500">{course.status}</span>
              {course.price > 0 && <span className="font-semibold">₹{course.price}</span>}
            </div>
            <h1 className="text-3xl font-bold">{course.title}</h1>
            <p className="text-sm opacity-80">{course.description}</p>
            <div className="text-xs opacity-70">Instructor: {course.instructor?.fullName || 'Faculty'}</div>
          </div>

          <div className="flex flex-wrap gap-2">
            {isStaff ? (
              <Link href="/instructor" className="btn-primary">
                Manage in Studio
              </Link>
            ) : (
              <button onClick={enroll} disabled={enrolling} className="btn-primary">
                <Play className="h-4 w-4" /> {enrolling ? 'Enrolling...' : isEnrolled ? 'Continue Learning' : 'Enroll & Start'}
              </button>
            )}
            <Link href={`/forum/${course.id}`} className="btn-secondary">
              <MessageSquare className="h-4 w-4" /> Forum
            </Link>
          </div>
        </div>
        {message && <div className="rounded bg-emerald-500/10 p-2 text-xs text-emerald-600 dark:text-emerald-400">{message}</div>}
        {error && <div className="rounded bg-rose-500/10 p-2 text-xs text-rose-500">{error}</div>}
      </div>

      {(course.announcements || []).length > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Megaphone className="h-5 w-5 text-indigo-500" /> Announcements
          </h2>
          <div className="space-y-2">
            {course.announcements.map((a: any) => (
              <div key={a.id} className="card p-4 text-sm">
                <div className="mb-1 text-xs opacity-60">
                  {a.author?.fullName || 'Instructor'} • {new Date(a.createdAt).toLocaleDateString()}
                </div>
                <p>{a.content}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Syllabus</h2>
        {(course.modules || []).map((m: any) => (
          <div key={m.id} className="card space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{m.title}</h3>
              {isStudent && (
                <button onClick={() => generateFlashcards(m.id)} className="btn-secondary !px-2.5 !py-1 !text-xs">
                  <Sparkles className="h-3.5 w-3.5" /> AI Flashcards
                </button>
              )}
            </div>
            <ul className="space-y-2 text-sm">
              {(m.lectures || []).map((l: any) => (
                <li key={l.id} className="flex items-center justify-between rounded-md border px-3 py-2" style={{ borderColor: 'var(--border)' }}>
                  <span className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-indigo-500" /> {l.title}</span>
                  <span className="text-xs opacity-60">{Math.ceil((l.durationSeconds || 0) / 60)} min</span>
                </li>
              ))}
            </ul>
            {(m.quizzes || []).length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {m.quizzes.map((q: any) =>
                  isStudent ? (
                    <Link key={q.id} href={`/quizzes/${q.id}`} className="btn-secondary !py-1 !text-xs">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Quiz: {q.title}
                    </Link>
                  ) : (
                    <span
                      key={q.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs opacity-75"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Quiz: {q.title}
                    </span>
                  ),
                )}
              </div>
            )}
          </div>
        ))}
      </section>

      {(course.assignments || []).length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <FileText className="h-5 w-5 text-cyan-500" /> Assignments
          </h2>
          <div className="space-y-3">
            {course.assignments.map((a: any) => (
              <div key={a.id} className="card space-y-2 p-4 text-sm">
                <div className="font-semibold">{a.title}</div>
                <p className="text-xs opacity-75">{a.instructions}</p>
                {a.dueDate && (
                  <div className="text-xs opacity-60">Due: {new Date(a.dueDate).toLocaleDateString()}</div>
                )}
                {isStudent && isEnrolled ? (
                  <div className="flex gap-2 pt-1">
                    <input
                      className="input !py-1.5 !text-xs"
                      placeholder="Submission URL (PDF / GitHub / Drive link)"
                      value={submissionUrls[a.id] || ''}
                      onChange={(e) => setSubmissionUrls((prev) => ({ ...prev, [a.id]: e.target.value }))}
                    />
                    <button
                      onClick={() => submitAssignment(a.id)}
                      disabled={!(submissionUrls[a.id] || '').trim()}
                      className="btn-primary !py-1.5 !text-xs"
                    >
                      Submit
                    </button>
                  </div>
                ) : (
                  <div className="pt-1 text-xs italic opacity-60">
                    {isStaff
                      ? 'Student submission portal (manage grades in Studio).'
                      : isStudent
                        ? 'Enroll in this course to submit this assignment.'
                        : 'Sign in as a student to submit this assignment.'}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {leaderboard.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Trophy className="h-5 w-5 text-amber-500" /> Course Leaderboard
          </h2>
          <div className="card divide-y" style={{ borderColor: 'var(--border)' }}>
            {leaderboard.map((row) => (
              <div key={row.userId} className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span>
                  <strong className="mr-2 text-indigo-500">#{row.rank}</strong>
                  {row.fullName}
                </span>
                <span className="text-xs font-semibold">{row.progressPercent}%</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {flashcards.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Flashcards</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {flashcards.map((fc) => (
              <div key={fc.id} className="card space-y-1 p-4 text-sm">
                <div className="font-semibold text-indigo-500">{fc.question}</div>
                <div className="opacity-80">{fc.answer}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
