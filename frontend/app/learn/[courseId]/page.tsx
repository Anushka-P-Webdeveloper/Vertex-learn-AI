'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, BookmarkPlus, CheckCircle2, FileText, Lock, MessageSquare, StickyNote } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import AiTutorPanel from '@/components/AiTutorPanel';

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

function fmtTime(sec: number) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function getYouTubeId(url?: string | null): string | null {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

let ytApiPromise: Promise<void> | null = null;
function loadYouTubeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => {
        ytApiPromise = null;
        reject(new Error('Failed to load YouTube player API'));
      };
      document.head.appendChild(tag);
    }

    const start = Date.now();
    const poll = setInterval(() => {
      if (window.YT?.Player) {
        clearInterval(poll);
        resolve();
      } else if (Date.now() - start > 8000) {
        clearInterval(poll);
        ytApiPromise = null;
        reject(new Error('Timed out loading YouTube player API'));
      }
    }, 80);
  });

  return ytApiPromise;
}

export default function LearnPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<any>(null);
  const lastSavedRef = useRef<number>(0);

  const [course, setCourse] = useState<any>(null);
  const [activeLecture, setActiveLecture] = useState<any>(null);
  const [savedPositions, setSavedPositions] = useState<Record<string, number>>({});
  const [completedLectures, setCompletedLectures] = useState<Record<string, boolean>>({});
  const [watchPct, setWatchPct] = useState<number>(0);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [speed, setSpeed] = useState(1);
  const [notes, setNotes] = useState<any[]>([]);
  const [bookmarks, setBookmarks] = useState<any[]>([]);
  const [noteText, setNoteText] = useState('');
  const [bookmarkLabel, setBookmarkLabel] = useState('');
  const [progress, setProgress] = useState<number>(0);
  const [breakdown, setBreakdown] = useState<{
    videoPercent: number;
    quizPercent: number;
    completedLectures: number;
    totalLectures: number;
    solvedQuizzes: number;
    totalQuizzes: number;
  } | null>(null);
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
          const done: Record<string, boolean> = {};
          for (const lp of match.lectureProgress || []) {
            pos[lp.lectureId] = lp.watchedSeconds || 0;
            if (lp.completed) done[lp.lectureId] = true;
          }
          setSavedPositions(pos);
          setCompletedLectures(done);
        }
      })
      .catch(() => {});
  }, [courseId]);

  const applyBreakdown = useCallback((res: any) => {
    setProgress(Math.round(res.progressPercent || 0));
    if (typeof res.totalLectures === 'number') {
      setBreakdown({
        videoPercent: res.videoPercent || 0,
        quizPercent: res.quizPercent || 0,
        completedLectures: res.completedLectures || 0,
        totalLectures: res.totalLectures || 0,
        solvedQuizzes: res.solvedQuizzes || 0,
        totalQuizzes: res.totalQuizzes || 0,
      });
    }
    if (res.certificateIssued || res.progressPercent === 100) setCertReady(true);
  }, []);

  const persistProgress = useCallback(
    async (lectureId: string, watchedSeconds: number, completed: boolean, durationSeconds?: number) => {
      try {
        const res = await apiFetch<any>(`/lectures/${lectureId}/progress`, {
          method: 'POST',
          body: JSON.stringify({
            watchedSeconds: Math.floor(watchedSeconds),
            completed,
            ...(durationSeconds && durationSeconds > 0 ? { durationSeconds: Math.floor(durationSeconds) } : {}),
          }),
        });
        applyBreakdown(res);
        if (completed && res.progress?.completed) {
          setCompletedLectures((prev) => ({ ...prev, [lectureId]: true }));
        }
      } catch (e: any) {
        if (completed) setError(e.message);
      }
    },
    [applyBreakdown],
  );

  // Sync notes & bookmarks when switching lectures
  useEffect(() => {
    if (!activeLecture?.id) return;
    setError('');
    setWatchPct(completedLectures[activeLecture.id] ? 100 : 0);
    setVideoDuration(0); // wait for real player duration before calculating %
    apiFetch<any[]>(`/lectures/${activeLecture.id}/notes`).then(setNotes).catch(() => setNotes([]));
    apiFetch<any[]>(`/lectures/${activeLecture.id}/bookmarks`).then(setBookmarks).catch(() => setBookmarks([]));
  }, [activeLecture?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Recompute watchPct accurately from real duration + saved progress
  useEffect(() => {
    if (!activeLecture?.id) return;
    if (completedLectures[activeLecture.id]) {
      setWatchPct(100);
      return;
    }
    if (videoDuration <= 0) return; // avoid bogus % from placeholder seed duration
    const saved = savedPositions[activeLecture.id] || 0;
    const pct = Math.min(99, Math.round((saved / videoDuration) * 100));
    setWatchPct(pct);
  }, [activeLecture?.id, savedPositions, completedLectures, videoDuration]);

  // Track real playback time for YouTube embeds via YouTube IFrame API (race-free loader)
  const ytId = getYouTubeId(activeLecture?.videoUrl);
  useEffect(() => {
    if (!ytId || !activeLecture?.id) return;

    let timer: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;
    const lectureId = activeLecture.id;
    const initialStart = Math.floor(savedPositions[lectureId] || 0);

    loadYouTubeApi()
      .then(() => {
        if (cancelled || !ytContainerRef.current || !window.YT?.Player) return;

        if (ytPlayerRef.current) {
          try {
            ytPlayerRef.current.destroy();
          } catch {
            // ignore
          }
          ytPlayerRef.current = null;
        }

        const container = ytContainerRef.current;
        container.innerHTML = '';
        const mount = document.createElement('div');
        mount.style.width = '100%';
        mount.style.height = '100%';
        container.appendChild(mount);

        ytPlayerRef.current = new window.YT.Player(mount, {
          videoId: ytId,
          width: '100%',
          height: '100%',
          playerVars: {
            rel: 0,
            enablejsapi: 1,
            playsinline: 1,
            origin: window.location.origin,
            ...(initialStart > 2 ? { start: initialStart } : {}),
          },
          events: {
            onReady: (e: any) => {
              if (cancelled) return;
              const d = Number(e.target.getDuration?.() || 0);
              if (d > 0) setVideoDuration(d);
              try {
                e.target.setPlaybackRate?.(speed);
              } catch {
                // ignore
              }
            },
            onStateChange: (e: any) => {
              if (e.data === window.YT?.PlayerState?.ENDED) {
                const d = Number(e.target.getDuration?.() || 0);
                if (d > 0) {
                  setWatchPct(100);
                  persistProgress(lectureId, d, true, d);
                }
              }
            },
            onError: () => {
              if (!cancelled) {
                setError('This YouTube video failed to play here. Try another lecture or ask the instructor to replace the link.');
              }
            },
          },
        });

        timer = setInterval(() => {
          const player = ytPlayerRef.current;
          if (!player?.getCurrentTime || !player?.getDuration) return;
          const curr = Number(player.getCurrentTime() || 0);
          const dur = Number(player.getDuration() || 0);
          if (dur > 0) {
            const pct = Math.min(100, Math.round((curr / dur) * 100));
            setVideoDuration(dur);
            setWatchPct(completedLectures[lectureId] ? 100 : pct);
            setSavedPositions((prev) => ({ ...prev, [lectureId]: Math.max(prev[lectureId] || 0, Math.floor(curr)) }));
            if (Date.now() - lastSavedRef.current > 10000 && curr > 0) {
              lastSavedRef.current = Date.now();
              persistProgress(lectureId, curr, pct >= 95, dur);
            }
          }
        }, 1500);
      })
      .catch(() => {
        // Fallback: render a plain YouTube iframe so the student never sees a black screen
        if (!cancelled && ytContainerRef.current) {
          ytContainerRef.current.innerHTML = `<iframe src="https://www.youtube.com/embed/${ytId}?rel=0" style="width:100%;height:100%;border:0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
        }
      });

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      if (ytPlayerRef.current) {
        try {
          const finalCurr = Number(ytPlayerRef.current.getCurrentTime?.() || 0);
          const finalDur = Number(ytPlayerRef.current.getDuration?.() || 0);
          if (finalCurr > 1 && finalDur > 0) {
            persistProgress(lectureId, finalCurr, false, finalDur);
          }
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
    };
  }, [ytId, activeLecture?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const getCurrentSeconds = () => {
    if (ytPlayerRef.current?.getCurrentTime) {
      return Math.floor(Number(ytPlayerRef.current.getCurrentTime() || 0));
    }
    return Math.floor(videoRef.current?.currentTime || 0);
  };

  const applySpeed = (nextSpeed: number) => {
    setSpeed(nextSpeed);
    if (videoRef.current) videoRef.current.playbackRate = nextSpeed;
    if (ytPlayerRef.current?.setPlaybackRate) {
      try {
        ytPlayerRef.current.setPlaybackRate(nextSpeed);
      } catch {
        // ignore
      }
    }
  };

  const handleVideoLoaded = () => {
    if (!videoRef.current || !activeLecture) return;
    videoRef.current.playbackRate = speed;
    const dur = videoRef.current.duration || activeLecture.durationSeconds || 0;
    if (dur > 0) setVideoDuration(dur);
    const resumeAt = savedPositions[activeLecture.id] || 0;
    if (resumeAt > 2 && resumeAt < (videoRef.current.duration || Infinity) - 2) {
      videoRef.current.currentTime = resumeAt;
    }
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current || !activeLecture) return;
    const curr = videoRef.current.currentTime || 0;
    const dur = videoRef.current.duration || activeLecture.durationSeconds || 0;
    if (dur > 0) {
      const pct = Math.min(100, Math.round((curr / dur) * 100));
      setWatchPct((prev) => Math.max(prev, pct));
      setSavedPositions((prev) => ({ ...prev, [activeLecture.id]: Math.max(prev[activeLecture.id] || 0, Math.floor(curr)) }));
      if (Date.now() - lastSavedRef.current > 10000 && curr > 0) {
        lastSavedRef.current = Date.now();
        persistProgress(activeLecture.id, curr, pct >= 95, dur);
      }
    }
  };

  const savePosition = async () => {
    if (!activeLecture) return;
    const watchedSeconds = getCurrentSeconds();
    if (watchedSeconds <= 0) return;
    setSavedPositions((prev) => ({ ...prev, [activeLecture.id]: Math.max(prev[activeLecture.id] || 0, watchedSeconds) }));
    await persistProgress(activeLecture.id, watchedSeconds, false, videoDuration || undefined);
  };

  const markComplete = async () => {
    if (!activeLecture) return;
    const curr = Math.max(getCurrentSeconds(), savedPositions[activeLecture.id] || 0);
    if (watchPct < 95 && !completedLectures[activeLecture.id]) {
      setError(`Watch the full video (100%) before marking complete. Currently ${watchPct}% watched.`);
      return;
    }
    setError('');
    await persistProgress(activeLecture.id, curr, true, videoDuration || undefined);
  };

  const jumpTo = (sec: number) => {
    if (ytPlayerRef.current?.seekTo) {
      ytPlayerRef.current.seekTo(sec, true);
      ytPlayerRef.current.playVideo?.();
      return;
    }
    if (!videoRef.current) return;
    videoRef.current.currentTime = sec;
    videoRef.current.play().catch(() => {});
  };

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = noteText.trim();
    if (!content || !activeLecture) return;
    setError('');
    const timestampSeconds = getCurrentSeconds();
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
    const timestampSeconds = getCurrentSeconds();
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

  const isLectureDone = activeLecture ? Boolean(completedLectures[activeLecture.id]) : false;
  const canComplete = isLectureDone || watchPct >= 95;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{course.title}</h1>
          <p className="text-xs opacity-70">
            {activeLecture ? `Now watching: ${activeLecture.title}` : 'Select a lecture'} • Progress: <strong>{progress}%</strong>
            {breakdown
              ? breakdown.totalQuizzes > 0
                ? ` (Videos ${breakdown.completedLectures}/${breakdown.totalLectures}: ${breakdown.videoPercent}%/80% • Quizzes ${breakdown.solvedQuizzes}/${breakdown.totalQuizzes}: ${breakdown.quizPercent}%/20%)`
                : ` (Videos ${breakdown.completedLectures}/${breakdown.totalLectures}: ${breakdown.videoPercent}%)`
              : ' (80% videos + 20% quizzes)'}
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
          <button
            onClick={markComplete}
            disabled={!canComplete || isLectureDone}
            title={canComplete ? 'Mark this lecture completed' : `Watch full video first (${watchPct}% watched)`}
            className="btn-primary !py-1.5"
          >
            {isLectureDone ? (
              <>
                <CheckCircle2 className="h-4 w-4" /> Completed
              </>
            ) : canComplete ? (
              <>
                <CheckCircle2 className="h-4 w-4" /> Mark Complete
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" /> Watched {watchPct}% (Complete at 100%)
              </>
            )}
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
            {ytId ? (
              <div ref={ytContainerRef} className="aspect-video w-full bg-black" />
            ) : activeLecture?.videoUrl ? (
              <video
                ref={videoRef}
                key={activeLecture.id}
                controls
                onLoadedMetadata={handleVideoLoaded}
                onTimeUpdate={handleTimeUpdate}
                onPause={savePosition}
                onEnded={() => {
                  setWatchPct(100);
                  persistProgress(activeLecture.id, videoDuration || activeLecture.durationSeconds || 0, true);
                }}
                className="aspect-video w-full bg-black"
              >
                <source src={activeLecture.videoUrl} type="video/mp4" />
              </video>
            ) : (
              <div className="flex aspect-video items-center justify-center bg-slate-900 text-sm text-slate-300">
                No video URL attached to this lecture.
              </div>
            )}
            <div className="space-y-3 p-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] opacity-70">
                  <span>Lecture Watch Progress</span>
                  <span>{isLectureDone ? '100%' : `${watchPct}%`}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${isLectureDone ? 'bg-emerald-500' : 'bg-indigo-500'}`}
                    style={{ width: `${isLectureDone ? 100 : watchPct}%` }}
                  />
                </div>
              </div>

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
                <button type="submit" disabled={!noteText.trim()} className="btn-primary !px-3 !py-1.5 !text-xs">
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
                      className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs transition ${
                        activeLecture?.id === l.id ? 'border-indigo-500 bg-indigo-500/10 font-medium text-indigo-500' : ''
                      }`}
                      style={activeLecture?.id !== l.id ? { borderColor: 'var(--border)' } : undefined}
                    >
                      <span className="truncate">{l.title}</span>
                      {completedLectures[l.id] && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />}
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
