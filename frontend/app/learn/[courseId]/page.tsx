'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Award, BookmarkPlus, CheckCircle2, FileText, MessageSquare, StickyNote } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import AiTutorPanel from '@/components/AiTutorPanel';

function fmtTime(sec: number) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function getYouTubeEmbedUrl(url?: string | null): string | null {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match ? `https://www.youtube.com/embed/${match[1]}?rel=0` : null;
}

export default function LearnPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [course, setCourse] = useState<any>(null);
  const [activeLecture, setActiveLecture] = useState<any>(null);
  const [savedPositions, setSavedPositions] = useState<Record<string, number>>({});
  const [speed, setSpeed] = useState(1);
  const [notes, setNotes] = useState<any[]>([]);
  const [bookmarks, setBookmarks] = useState<any[]>([]);
  const [noteText, setNoteText] = useState('');
  const [bookmarkLabel, setBookmarkLabel] = useState('');
  const [progress, setProgress] = useState<number>(0);
  const [certReady, setCertReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch(`/courses/${courseId}`)
      .then((c) => {
        setCourse(c);
        const first = c?.modules?.[0]?.lectures?.[0];
        if (first) setActiveLecture(first);
      })
      .catch((e) => setError(e.message));

    apiFetch<any[]>('/enrollments/me')
      .then((enrs) => {
        const match = (enrs || []).find((e) => e.courseId === courseId);
        if (match) {
          const pct = Math.round(match.progressPercent || 0);
          setProgress(pct);
          if (pct === 100) setCertReady(true);
          const pos: Record<string, number> = {};
          for (const lp of match.lectureProgress || []) {
            pos[lp.lectureId] = lp.watchedSeconds || 0;
          }
          setSavedPositions(pos);
        }
      })
      .catch(() => {});
  }, [courseId]);

  useEffect(() => {
    if (!activeLecture?.id) return;
    apiFetch<any[]>(`/lectures/${activeLecture.id}/notes`).then(setNotes).catch(() => setNotes([]));
    apiFetch<any[]>(`/lectures/${activeLecture.id}/bookmarks`).then(setBookmarks).catch(() => setBookmarks([]));
  }, [activeLecture?.id]);

  const applySpeed = (nextSpeed: number) => {
    setSpeed(nextSpeed);
    if (videoRef.current) videoRef.current.playbackRate = nextSpeed;
  };

  const handleVideoLoaded = () => {
    if (!videoRef.current || !activeLecture) return;
    videoRef.current.playbackRate = speed;
    const resumeAt = savedPositions[activeLecture.id] || 0;
    if (resumeAt > 2 && resumeAt < (videoRef.current.duration || Infinity) - 2) {
      videoRef.current.currentTime = resumeAt;
    }
  };

  const savePosition = async () => {
    if (!activeLecture || !videoRef.current) return;
    const watchedSeconds = Math.floor(videoRef.current.currentTime || 0);
    setSavedPositions((prev) => ({ ...prev, [activeLecture.id]: watchedSeconds }));
    try {
      await apiFetch(`/lectures/${activeLecture.id}/progress`, {
        method: 'POST',
        body: JSON.stringify({ watchedSeconds, completed: false }),
      });
    } catch {
      // ignore background position save errors
    }
  };

  const markComplete = async () => {
    if (!activeLecture) return;
    try {
      const res = await apiFetch<any>(`/lectures/${activeLecture.id}/progress`, {
        method: 'POST',
        body: JSON.stringify({ watchedSeconds: activeLecture.durationSeconds || 60, completed: true }),
      });
      setProgress(Math.round(res.progressPercent || 0));
      if (res.certificateIssued || res.progressPercent === 100) setCertReady(true);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const jumpTo = (sec: number) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = sec;
    videoRef.current.play().catch(() => {});
  };

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = noteText.trim();
    if (!content || !activeLecture) return;
    setError('');
    const timestampSeconds = Math.floor(videoRef.current?.currentTime || 0);
    try {
      const n = await apiFetch(`/lectures/${activeLecture.id}/notes`, {
        method: 'POST',
        body: JSON.stringify({ content, timestampSeconds }),
      });
      setNotes((prev) => [...prev, n]);
      setNoteText('');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const addBookmark = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = bookmarkLabel.trim();
    if (!label || !activeLecture) return;
    setError('');
    const timestampSeconds = Math.floor(videoRef.current?.currentTime || 0);
    try {
      const b = await apiFetch(`/lectures/${activeLecture.id}/bookmarks`, {
        method: 'POST',
        body: JSON.stringify({ label, timestampSeconds }),
      });
      setBookmarks((prev) => [...prev, b]);
      setBookmarkLabel('');
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (!course) {
    return (
      <div className="py-12 text-center text-sm opacity-70">
        {error ? <span className="text-rose-500">{error}</span> : 'Loading classroom...'}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{course.title}</h1>
          <p className="text-xs opacity-70">
            {activeLecture ? `Now watching: ${activeLecture.title}` : 'Select a lecture'} • Progress: {progress}%
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/forum/${courseId}`} className="btn-secondary !py-1.5">
            <MessageSquare className="h-4 w-4" /> Forum
          </Link>
          {certReady && (
            <Link href={`/certificates/${courseId}`} className="btn-secondary !border-emerald-500/40 !py-1.5 !text-emerald-600 dark:!text-emerald-400">
              <Award className="h-4 w-4" /> Certificate
            </Link>
          )}
          <button onClick={markComplete} className="btn-primary !py-1.5">
            <CheckCircle2 className="h-4 w-4" /> Mark Complete
          </button>
        </div>
      </div>

      {certReady && (
        <div className="card flex flex-wrap items-center justify-between gap-2 border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-600 dark:text-emerald-400">
          <span className="flex items-center gap-2">
            <Award className="h-5 w-5" /> Course 100% completed! Your certificate is ready.
          </span>
          <Link href={`/certificates/${courseId}`} className="underline font-medium">
            View & Download PDF
          </Link>
        </div>
      )}
      {error && <div className="rounded bg-rose-500/10 p-2 text-xs text-rose-500">{error}</div>}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <div className="card overflow-hidden">
            {(() => {
              const ytUrl = getYouTubeEmbedUrl(activeLecture?.videoUrl);
              if (ytUrl) {
                return (
                  <iframe
                    key={activeLecture.id}
                    src={ytUrl}
                    title={activeLecture.title}
                    className="aspect-video w-full bg-black"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                );
              }
              if (activeLecture?.videoUrl) {
                return (
                  <video
                    ref={videoRef}
                    key={activeLecture.id}
                    controls
                    onLoadedMetadata={handleVideoLoaded}
                    onPause={savePosition}
                    className="aspect-video w-full bg-black"
                  >
                    <source src={activeLecture.videoUrl} type="video/mp4" />
                  </video>
                );
              }
              return (
                <div className="flex aspect-video items-center justify-center bg-slate-900 text-sm text-slate-300">
                  No video URL attached to this lecture.
                </div>
              );
            })()}
            <div className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">{activeLecture?.title}</h2>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="opacity-70">Speed:</span>
                  {[0.75, 1, 1.25, 1.5, 2].map((s) => (
                    <button
                      key={s}
                      onClick={() => applySpeed(s)}
                      className={`rounded px-2 py-0.5 border ${
                        speed === s ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500 font-semibold' : ''
                      }`}
                      style={speed !== s ? { borderColor: 'var(--border)' } : undefined}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-xs leading-relaxed opacity-75">{activeLecture?.transcript || 'No transcript provided yet.'}</p>
              {(activeLecture?.resourceUrls || []).length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {activeLecture.resourceUrls.map((url: string, idx: number) => (
                    <a key={idx} href={url} target="_blank" rel="noreferrer" className="btn-secondary !px-2.5 !py-1 !text-xs">
                      <FileText className="h-3.5 w-3.5" /> Resource {idx + 1}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="card space-y-3 p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                <StickyNote className="h-4 w-4 text-indigo-500" /> Timestamped Notes
              </h3>
              <form onSubmit={addNote} className="flex gap-2">
                <input
                  className="input !py-1.5 !text-xs"
                  placeholder="Write a note at current time..."
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  required
                />
                <button
                  type="submit"
                  disabled={!noteText.trim()}
                  className="btn-primary !px-3 !py-1.5 !text-xs"
                >
                  Save
                </button>
              </form>
              <div className="max-h-36 space-y-1.5 overflow-y-auto text-xs">
                {notes.map((n) => (
                  <div key={n.id} className="flex items-start gap-2 rounded border p-2" style={{ borderColor: 'var(--border)' }}>
                    <button onClick={() => jumpTo(n.timestampSeconds)} className="shrink-0 font-mono text-indigo-500 hover:underline">
                      {fmtTime(n.timestampSeconds)}
                    </button>
                    <span>{n.content}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card space-y-3 p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                <BookmarkPlus className="h-4 w-4 text-cyan-500" /> Timestamped Bookmarks
              </h3>
              <form onSubmit={addBookmark} className="flex gap-2">
                <input
                  className="input !py-1.5 !text-xs"
                  placeholder="Bookmark label..."
                  value={bookmarkLabel}
                  onChange={(e) => setBookmarkLabel(e.target.value)}
                  required
                />
                <button
                  type="submit"
                  disabled={!bookmarkLabel.trim()}
                  className="btn-secondary !px-3 !py-1.5 !text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Add
                </button>
              </form>
              <div className="max-h-36 space-y-1.5 overflow-y-auto text-xs">
                {bookmarks.map((b) => (
                  <div key={b.id} className="flex items-center gap-2 rounded border p-2" style={{ borderColor: 'var(--border)' }}>
                    <button onClick={() => jumpTo(b.timestampSeconds)} className="shrink-0 font-mono text-cyan-500 hover:underline">
                      {fmtTime(b.timestampSeconds)}
                    </button>
                    <span>{b.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card space-y-3 p-4">
            <h3 className="text-sm font-semibold">Course Lectures & Quizzes</h3>
            {(course.modules || []).map((m: any) => (
              <div key={m.id} className="space-y-1.5">
                <div className="text-xs font-semibold opacity-70">{m.title}</div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {(m.lectures || []).map((l: any) => (
                    <button
                      key={l.id}
                      onClick={() => {
                        savePosition();
                        setActiveLecture(l);
                      }}
                      className={`rounded-md border px-3 py-2 text-left text-xs transition ${
                        activeLecture?.id === l.id ? 'border-indigo-500 bg-indigo-500/10 font-medium text-indigo-500' : ''
                      }`}
                      style={activeLecture?.id !== l.id ? { borderColor: 'var(--border)' } : undefined}
                    >
                      {l.title}
                    </button>
                  ))}
                  {(m.quizzes || []).map((q: any) => (
                    <Link
                      key={q.id}
                      href={`/quizzes/${q.id}`}
                      className="rounded-md border border-emerald-500/40 bg-emerald-500/5 px-3 py-2 text-xs font-medium text-emerald-600 dark:text-emerald-400"
                    >
                      Quiz: {q.title}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <AiTutorPanel
            courseId={courseId}
            activeLectureId={activeLecture?.id}
            activeLectureTitle={activeLecture?.title}
          />
        </div>
      </div>
    </div>
  );
}
