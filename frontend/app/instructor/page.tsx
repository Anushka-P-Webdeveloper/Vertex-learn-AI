'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BarChart3, Check, FileText, Lock, Megaphone, PlusCircle, Sparkles, Trash2 } from 'lucide-react';
import { apiFetch, getStoredUser } from '@/lib/api';

export default function InstructorStudioPage() {
  const [courses, setCourses] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('AI & Data Science');
  const [difficulty, setDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [price, setPrice] = useState('0');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [moduleTitle, setModuleTitle] = useState('');
  const [lectureTitle, setLectureTitle] = useState('');
  const [lectureVideoUrl, setLectureVideoUrl] = useState('');
  const [videoCheck, setVideoCheck] = useState<{ status: 'idle' | 'checking' | 'ok' | 'bad'; message: string }>({
    status: 'idle',
    message: '',
  });
  const [lectureResources, setLectureResources] = useState('');
  const [lectureTranscript, setLectureTranscript] = useState('');

  const [assignTitle, setAssignTitle] = useState('');
  const [assignInstructions, setAssignInstructions] = useState('');
  const [assignDue, setAssignDue] = useState('');
  const [announcementText, setAnnouncementText] = useState('');
  const [activeAssignmentId, setActiveAssignmentId] = useState('');
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [gradeInputs, setGradeInputs] = useState<Record<string, { grade: string; feedback: string }>>({});
  const [authState, setAuthState] = useState<'checking' | 'ok' | 'forbidden'>('checking');

  const load = async () => {
    try {
      const [mine, stats] = await Promise.all([
        apiFetch<any[]>('/courses/mine'),
        apiFetch<any[]>('/instructor/analytics'),
      ]);
      setCourses(mine || []);
      setAnalytics(stats || []);
      if (mine?.length && !selectedCourseId) setSelectedCourseId(mine[0].id);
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
    if (user.role !== 'instructor' && user.role !== 'admin') {
      setAuthState('forbidden');
      return;
    }
    setAuthState('ok');
    load();
  }, []);

  const createCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const c = await apiFetch('/courses', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          category,
          difficulty,
          thumbnailUrl: thumbnailUrl.trim() || undefined,
          price: Number(price) || 0,
        }),
      });
      setTitle('');
      setDescription('');
      setThumbnailUrl('');
      setPrice('0');
      setMsg(`Created course "${c.title}" (status: ${c.status}).`);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const checkVideoLink = async (url = lectureVideoUrl) => {
    const trimmed = url.trim();
    if (!trimmed) {
      setVideoCheck({ status: 'idle', message: '' });
      return true;
    }
    setVideoCheck({ status: 'checking', message: 'Checking if video is embeddable...' });
    try {
      const res = await apiFetch<{ embeddable: boolean; type: string; title?: string; reason?: string }>(
        '/courses/check-video',
        { method: 'POST', body: JSON.stringify({ videoUrl: trimmed }) },
      );
      if (res.embeddable) {
        setVideoCheck({
          status: 'ok',
          message: res.title
            ? `Embeddable ${res.type} video: "${res.title}"`
            : `Valid ${res.type} video URL.`,
        });
        return true;
      }
      setVideoCheck({ status: 'bad', message: res.reason || 'Video link is not embeddable.' });
      return false;
    } catch (err: any) {
      setVideoCheck({ status: 'bad', message: err.message || 'Could not verify video URL.' });
      return false;
    }
  };

  const addModuleAndLecture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId || !moduleTitle.trim()) return;
    setError('');
    setMsg('');
    if (lectureTitle.trim() && lectureVideoUrl.trim()) {
      const ok = await checkVideoLink(lectureVideoUrl);
      if (!ok) return;
    }
    try {
      const mod = await apiFetch<{ id: string }>(`/courses/${selectedCourseId}/modules`, {
        method: 'POST',
        body: JSON.stringify({ title: moduleTitle.trim(), orderIndex: 0 }),
      });
      if (lectureTitle.trim()) {
        await apiFetch(`/courses/modules/${mod.id}/lectures`, {
          method: 'POST',
          body: JSON.stringify({
            title: lectureTitle.trim(),
            videoUrl: lectureVideoUrl.trim() || undefined,
            resourceUrls: lectureResources
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
            transcript: lectureTranscript.trim(),
            durationSeconds: 300,
          }),
        });
      }
      setModuleTitle('');
      setLectureTitle('');
      setLectureVideoUrl('');
      setVideoCheck({ status: 'idle', message: '' });
      setLectureResources('');
      setLectureTranscript('');
      setMsg('Module and lecture added (transcript indexed for AI Tutor!).');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const createAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId || !assignTitle.trim()) return;
    setError('');
    try {
      await apiFetch('/assignments', {
        method: 'POST',
        body: JSON.stringify({
          courseId: selectedCourseId,
          title: assignTitle.trim(),
          instructions: assignInstructions.trim(),
          dueDate: assignDue || undefined,
        }),
      });
      setAssignTitle('');
      setAssignInstructions('');
      setAssignDue('');
      setMsg('Assignment created!');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const postAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId || !announcementText.trim()) return;
    setError('');
    try {
      await apiFetch(`/courses/${selectedCourseId}/announcements`, {
        method: 'POST',
        body: JSON.stringify({ content: announcementText.trim() }),
      });
      setAnnouncementText('');
      setMsg('Announcement posted and enrolled students notified!');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const generateDraftQuiz = async (lectureId: string) => {
    setError('');
    try {
      const q = await apiFetch(`/ai/lectures/${lectureId}/generate-quiz`, { method: 'POST' });
      setMsg(`AI Draft Quiz created: "${q.title}" — approve it below when ready.`);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const approveQuiz = async (quizId: string) => {
    setError('');
    try {
      await apiFetch(`/quizzes/${quizId}/approve`, { method: 'PATCH', body: JSON.stringify({ approved: true }) });
      setMsg('AI Quiz approved and published to students!');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const deleteQuiz = async (quizId: string) => {
    setError('');
    try {
      await apiFetch(`/quizzes/${quizId}`, { method: 'DELETE' });
      setMsg('AI draft quiz deleted.');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const loadSubmissions = async (assignmentId: string) => {
    setActiveAssignmentId(assignmentId);
    if (!assignmentId) {
      setSubmissions([]);
      return;
    }
    setError('');
    try {
      const items = await apiFetch<any[]>(`/assignments/${assignmentId}/submissions`);
      setSubmissions(items || []);
      const nextInputs: Record<string, { grade: string; feedback: string }> = {};
      for (const s of items || []) {
        nextInputs[s.id] = {
          grade: s.grade !== null && s.grade !== undefined ? String(s.grade) : '',
          feedback: s.feedback || '',
        };
      }
      setGradeInputs(nextInputs);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const saveGrade = async (submissionId: string) => {
    const entry = gradeInputs[submissionId];
    if (!entry) return;
    setError('');
    try {
      await apiFetch(`/submissions/${submissionId}/grade`, {
        method: 'PUT',
        body: JSON.stringify({
          grade: entry.grade === '' ? undefined : Number(entry.grade),
          feedback: entry.feedback.trim() || undefined,
        }),
      });
      setMsg('Submission graded!');
      if (activeAssignmentId) loadSubmissions(activeAssignmentId);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const allAssignments = courses.flatMap((c) =>
    (c.assignments || []).map((a: any) => ({ ...a, courseTitle: c.title })),
  );

  const pendingQuizzes = courses.flatMap((c) =>
    (c.modules || []).flatMap((m: any) =>
      (m.quizzes || []).filter((q: any) => !q.approved).map((q: any) => ({ ...q, courseTitle: c.title, moduleTitle: m.title })),
    ),
  );

  if (authState === 'checking') return null;
  if (authState === 'forbidden') {
    return (
      <div className="card mx-auto mt-10 max-w-md space-y-4 p-8 text-center">
        <Lock className="mx-auto h-10 w-10 text-indigo-500" />
        <h1 className="text-xl font-bold">Instructor Access Required</h1>
        <p className="text-sm opacity-75">Please sign in with an Instructor or Admin account to use the Studio.</p>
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
        <h1 className="text-2xl font-bold">Instructor Studio</h1>
        <p className="text-sm opacity-70">Create courses, upload lecture transcripts for RAG, manage assignments, approve AI quizzes, post announcements, and review analytics.</p>
      </div>

      {msg && <div className="rounded bg-emerald-500/10 p-3 text-sm text-emerald-600 dark:text-emerald-400">{msg}</div>}
      {error && <div className="rounded bg-rose-500/10 p-3 text-sm text-rose-500">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={createCourse} className="card space-y-3 p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <PlusCircle className="h-5 w-5 text-indigo-500" /> Create New Course
          </h2>
          <input className="input" placeholder="Course title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <textarea className="input" rows={2} placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} required />
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="input" placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} />
            <select className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value as any)}>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="input" placeholder="Thumbnail URL (optional)" value={thumbnailUrl} onChange={(e) => setThumbnailUrl(e.target.value)} />
            <input className="input" type="number" min="0" placeholder="Price (0 = Free)" value={price} onChange={(e) => setPrice(e.target.value)} />
          </div>
          <button type="submit" className="btn-primary">Create Course</button>
        </form>

        <form onSubmit={addModuleAndLecture} className="card space-y-3 p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <Sparkles className="h-5 w-5 text-cyan-500" /> Add Module & Lecture (Auto-RAG)
          </h2>
          <select className="input" value={selectedCourseId} onChange={(e) => setSelectedCourseId(e.target.value)}>
            <option value="">Select course...</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
          <input className="input" placeholder="Module title" value={moduleTitle} onChange={(e) => setModuleTitle(e.target.value)} required />
          <input className="input" placeholder="Lecture title" value={lectureTitle} onChange={(e) => setLectureTitle(e.target.value)} />
          <div className="space-y-1.5">
            <div className="flex gap-2">
              <input
                className="input"
                placeholder="Video URL (YouTube / Vimeo / MP4, optional)"
                value={lectureVideoUrl}
                onChange={(e) => {
                  setLectureVideoUrl(e.target.value);
                  if (videoCheck.status !== 'idle') setVideoCheck({ status: 'idle', message: '' });
                }}
                onBlur={() => {
                  if (lectureVideoUrl.trim()) checkVideoLink(lectureVideoUrl);
                }}
              />
              <button
                type="button"
                onClick={() => checkVideoLink(lectureVideoUrl)}
                disabled={!lectureVideoUrl.trim() || videoCheck.status === 'checking'}
                className="btn-secondary shrink-0 !px-3 !text-xs"
              >
                {videoCheck.status === 'checking' ? 'Checking...' : 'Check Link'}
              </button>
            </div>
            {videoCheck.status !== 'idle' && (
              <p
                className={`text-xs ${
                  videoCheck.status === 'ok'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : videoCheck.status === 'bad'
                      ? 'text-rose-500'
                      : 'opacity-70'
                }`}
              >
                {videoCheck.message}
              </p>
            )}
          </div>
          <input className="input" placeholder="PDF/Slide URLs (comma-separated, optional)" value={lectureResources} onChange={(e) => setLectureResources(e.target.value)} />
          <textarea
            className="input"
            rows={2}
            placeholder="Lecture transcript (auto-chunked for AI Tutor citations)"
            value={lectureTranscript}
            onChange={(e) => setLectureTranscript(e.target.value)}
          />
          <button type="submit" disabled={videoCheck.status === 'bad' || videoCheck.status === 'checking'} className="btn-primary">
            Save Module & Lecture
          </button>
        </form>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={createAssignment} className="card space-y-3 p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <FileText className="h-5 w-5 text-cyan-500" /> Create Assignment
          </h2>
          <input className="input" placeholder="Assignment title" value={assignTitle} onChange={(e) => setAssignTitle(e.target.value)} required />
          <textarea className="input" rows={2} placeholder="Instructions / rubric" value={assignInstructions} onChange={(e) => setAssignInstructions(e.target.value)} required />
          <input className="input" type="date" value={assignDue} onChange={(e) => setAssignDue(e.target.value)} />
          <button type="submit" className="btn-secondary">Add Assignment to Selected Course</button>
        </form>

        <form onSubmit={postAnnouncement} className="card space-y-3 p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <Megaphone className="h-5 w-5 text-indigo-500" /> Post Announcement
          </h2>
          <textarea
            className="input"
            rows={4}
            placeholder="Share an update with all students enrolled in the selected course..."
            value={announcementText}
            onChange={(e) => setAnnouncementText(e.target.value)}
            required
          />
          <button type="submit" className="btn-secondary">Send Announcement</button>
        </form>
      </div>

      {allAssignments.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <FileText className="h-5 w-5 text-cyan-500" /> Grade Assignment Submissions
          </h2>
          <div className="card space-y-3 p-5">
            <select
              className="input"
              value={activeAssignmentId}
              onChange={(e) => loadSubmissions(e.target.value)}
            >
              <option value="">Select an assignment to review submissions...</option>
              {allAssignments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title.startsWith(a.courseTitle) ? a.title : `${a.courseTitle} — ${a.title}`} ({a._count?.submissions || 0} submissions)
                </option>
              ))}
            </select>
            {activeAssignmentId && submissions.length === 0 && (
              <p className="text-xs opacity-70">No submissions yet for this assignment.</p>
            )}
            {submissions.map((s) => (
              <div key={s.id} className="space-y-2 rounded-md border p-3 text-xs" style={{ borderColor: 'var(--border)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold">{s.user?.fullName || 'Student'}</span>
                    <span className="ml-2 opacity-60">{s.user?.email}</span>
                  </div>
                  <a href={s.fileUrl} target="_blank" rel="noreferrer" className="text-indigo-500 underline">
                    View Submission
                  </a>
                </div>
                <div className="grid gap-2 sm:grid-cols-4">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className="input !py-1 !text-xs"
                    placeholder="Grade (0-100)"
                    value={gradeInputs[s.id]?.grade ?? ''}
                    onChange={(e) =>
                      setGradeInputs((prev) => ({
                        ...prev,
                        [s.id]: { grade: e.target.value, feedback: prev[s.id]?.feedback || '' },
                      }))
                    }
                  />
                  <input
                    className="input !py-1 !text-xs sm:col-span-2"
                    placeholder="Feedback for student"
                    value={gradeInputs[s.id]?.feedback ?? ''}
                    onChange={(e) =>
                      setGradeInputs((prev) => ({
                        ...prev,
                        [s.id]: { grade: prev[s.id]?.grade || '', feedback: e.target.value },
                      }))
                    }
                  />
                  <button onClick={() => saveGrade(s.id)} className="btn-primary !py-1 !text-xs">
                    Save Grade
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {pendingQuizzes.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">AI Draft Quizzes Pending Review</h2>
          <div className="space-y-2">
            {pendingQuizzes.map((q) => (
              <div key={q.id} className="card flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <div>
                  <div className="font-semibold">{q.title}</div>
                  <div className="text-xs opacity-70">{q.courseTitle} • {q.moduleTitle}</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => approveQuiz(q.id)} className="btn-primary !bg-emerald-600 !py-1.5">
                    <Check className="h-4 w-4" /> Approve Quiz
                  </button>
                  <button onClick={() => deleteQuiz(q.id)} className="btn-secondary !py-1.5 !text-rose-500">
                    <Trash2 className="h-4 w-4" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <BarChart3 className="h-5 w-5 text-indigo-500" /> Course Analytics & AI Quiz Drafts
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {analytics.map((a) => (
            <div key={a.courseId} className="card space-y-3 p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">{a.title}</h3>
                <span className="rounded bg-indigo-500/10 px-2 py-0.5 text-[11px] uppercase text-indigo-500">{a.status}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded bg-slate-500/5 p-2">
                  <div className="text-lg font-bold">{a.enrollmentCount}</div>
                  <div className="opacity-70">Students</div>
                </div>
                <div className="rounded bg-slate-500/5 p-2">
                  <div className="text-lg font-bold">{a.avgProgress}%</div>
                  <div className="opacity-70">Avg Progress</div>
                </div>
                <div className="rounded bg-slate-500/5 p-2">
                  <div className="text-lg font-bold">{a.avgQuizScore}%</div>
                  <div className="opacity-70">Avg Quiz</div>
                </div>
              </div>
              <div className="space-y-1.5 text-xs">
                {(a.lectureCompletion || []).map((l: any) => (
                  <div key={l.lectureId} className="flex items-center justify-between gap-2 rounded border px-2 py-1.5" style={{ borderColor: 'var(--border)' }}>
                    <span className="truncate">{l.title} ({l.completionRate}%)</span>
                    <button onClick={() => generateDraftQuiz(l.lectureId)} className="btn-secondary !px-2 !py-0.5 !text-[11px]">
                      AI Quiz
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
