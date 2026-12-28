'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CheckCircle2, Lock, RotateCcw, XCircle } from 'lucide-react';
import { apiFetch, getStoredUser } from '@/lib/api';

type QuestionResult = {
  questionId: string;
  isCorrect: boolean;
  selectedOptionTexts?: string[];
  correctOptionTexts?: string[];
  textAnswer?: string | null;
};

type QuizResult = {
  score: number;
  correctCount: number;
  wrongCount: number;
  total: number;
  results?: QuestionResult[];
  attemptsUsed?: number;
  maxAttempts?: number;
  attemptsRemaining?: number;
  canReattempt?: boolean;
  progress?: {
    progressPercent: number;
    videoPercent: number;
    quizPercent: number;
  };
};

export default function QuizPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const [quiz, setQuiz] = useState<any>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [attemptsUsed, setAttemptsUsed] = useState(0);
  const [maxAttempts, setMaxAttempts] = useState(3);
  const [attemptsRemaining, setAttemptsRemaining] = useState(3);
  const [error, setError] = useState('');
  const [needsAuth, setNeedsAuth] = useState(false);

  useEffect(() => {
    if (!getStoredUser()) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.replace(`/login?next=${next}`);
      return;
    }
    apiFetch<any>(`/quizzes/${quizId}`)
      .then((q) => {
        setQuiz(q);
        setAttemptsUsed(q?.attemptsUsed ?? 0);
        setMaxAttempts(q?.maxAttempts ?? 3);
        setAttemptsRemaining(q?.attemptsRemaining ?? 3);
        if (q?.userAttempt) {
          setResult({
            score: Math.round(q.userAttempt.score || 0),
            correctCount: q.userAttempt.correctCount ?? 0,
            wrongCount: q.userAttempt.wrongCount ?? 0,
            total: q.userAttempt.total ?? q.questions?.length ?? 0,
            results: q.userAttempt.results || [],
          });
        }
      })
      .catch((e) => {
        const msg = e?.message || 'Unable to load quiz.';
        if (/token|auth|unauthorized/i.test(msg)) setNeedsAuth(true);
        setError(msg);
      });
  }, [quizId]);

  const start = async () => {
    setError('');
    try {
      const a = await apiFetch<{ id: string }>(`/quizzes/${quizId}/attempt`, { method: 'POST' });
      setAnswers({});
      setTextAnswers({});
      setResult(null);
      setAttemptId(a.id);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const toggle = (qId: string, optId: string, multi: boolean) => {
    setAnswers((prev) => {
      const curr = prev[qId] || [];
      if (!multi) return { ...prev, [qId]: [optId] };
      return {
        ...prev,
        [qId]: curr.includes(optId) ? curr.filter((x) => x !== optId) : [...curr, optId],
      };
    });
  };

  const submit = async () => {
    if (!attemptId) return;
    setError('');
    try {
      const payload = (quiz.questions || []).map((q: any) => ({
        questionId: q.id,
        selectedOptionIds: answers[q.id] || [],
        textAnswer: textAnswers[q.id] || undefined,
      }));
      const res = await apiFetch<QuizResult>(`/attempts/${attemptId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers: payload }),
      });
      setResult(res);
      setAttemptId(null);
      if (typeof res.attemptsUsed === 'number') setAttemptsUsed(res.attemptsUsed);
      if (typeof res.maxAttempts === 'number') setMaxAttempts(res.maxAttempts);
      if (typeof res.attemptsRemaining === 'number') setAttemptsRemaining(res.attemptsRemaining);
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (!quiz) {
    if (needsAuth) {
      return (
        <div className="card mx-auto mt-10 max-w-md space-y-4 p-8 text-center">
          <Lock className="mx-auto h-10 w-10 text-indigo-500" />
          <h1 className="text-xl font-bold">Sign in required</h1>
          <p className="text-sm opacity-75">{error || 'Please sign in to access this quiz.'}</p>
          <div className="flex justify-center gap-2 pt-1">
            <Link href="/login" className="btn-primary">Sign in</Link>
            <Link href="/register" className="btn-secondary">Create Account</Link>
          </div>
        </div>
      );
    }
    return (
      <div className="py-12 text-center text-sm opacity-70">
        {error ? <span className="text-rose-500">{error}</span> : 'Loading quiz...'}
      </div>
    );
  }

  const isEnrolled = quiz.enrolled !== false;
  const locked = attemptsRemaining <= 0;
  const resultMap = new Map((result?.results || []).map((r) => [r.questionId, r]));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="card space-y-2 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">{quiz.title}</h1>
          {locked ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-3 py-1 text-xs font-semibold text-rose-500">
              <Lock className="h-3.5 w-3.5" /> Locked ({attemptsUsed}/{maxAttempts})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/12 px-3 py-1 text-xs font-semibold text-indigo-500">
              Attempts: {attemptsUsed}/{maxAttempts} ({attemptsRemaining} left)
            </span>
          )}
        </div>
        <p className="text-xs opacity-70">
          Topic: {quiz.topic} • {quiz.questions?.length || 0} questions • Max {maxAttempts} attempts
        </p>
      </div>

      {error && <div className="rounded bg-rose-500/10 p-3 text-sm text-rose-500">{error}</div>}

      {!isEnrolled ? (
        <div className="card space-y-4 p-8 text-center">
          <Lock className="mx-auto h-10 w-10 text-indigo-500" />
          <h2 className="text-lg font-bold">Enroll Required</h2>
          <p className="text-sm opacity-75">Please enroll in this course before attempting its quiz.</p>
          <div className="flex justify-center gap-2 pt-1">
            {quiz.module?.course?.id && (
              <Link href={`/courses/${quiz.module.course.id}`} className="btn-primary">
                Go to Course & Enroll
              </Link>
            )}
            <Link href="/courses" className="btn-secondary">Browse Courses</Link>
          </div>
        </div>
      ) : result && !attemptId ? (
        <div className="space-y-5">
          <div className="card space-y-4 p-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
            <div className="text-3xl font-bold">Score: {Math.round(result.score || 0)}%</div>
            <div className="flex flex-wrap justify-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/12 px-3 py-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" /> Correct: {result.correctCount}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/12 px-3 py-1.5 font-semibold text-rose-600 dark:text-rose-400">
                <XCircle className="h-4 w-4" /> Wrong: {result.wrongCount}
              </span>
              <span className="inline-flex items-center rounded-lg bg-slate-500/10 px-3 py-1.5 font-medium">
                Total: {result.total}
              </span>
            </div>
            <p className="text-xs opacity-70">
              {locked
                ? `You have used all ${maxAttempts} attempts. This quiz is now locked.`
                : `You have used ${attemptsUsed} of ${maxAttempts} attempts (${attemptsRemaining} remaining).`}
            </p>
            {result.progress && (
              <p className="text-xs font-medium text-indigo-500">
                Course completion: {result.progress.progressPercent}% (Videos: {result.progress.videoPercent}%/80% • Quizzes: {result.progress.quizPercent}%/20%)
              </p>
            )}
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {!locked && (
                <button onClick={start} className="btn-primary">
                  <RotateCcw className="h-4 w-4" /> Reattempt Quiz ({attemptsRemaining} left)
                </button>
              )}
              {quiz.module?.course?.id && (
                <Link href={`/learn/${quiz.module.course.id}`} className="btn-secondary">
                  Back to Course
                </Link>
              )}
              <Link href="/dashboard" className="btn-secondary">
                Back to Dashboard
              </Link>
            </div>
          </div>

          {resultMap.size > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-semibold opacity-80">Question Review (Latest Attempt)</h2>
              {(quiz.questions || []).map((q: any, idx: number) => {
                const detail = resultMap.get(q.id);
                const isRight = Boolean(detail?.isCorrect);
                const yourAnswer =
                  (detail?.selectedOptionTexts || []).length > 0
                    ? detail!.selectedOptionTexts!.join(', ')
                    : detail?.textAnswer?.trim() || 'No answer selected';
                const rightAnswer = (detail?.correctOptionTexts || []).join(', ');
                return (
                  <div
                    key={q.id}
                    className={`card space-y-2 p-4 text-sm ${
                      isRight ? 'border-emerald-500/35' : 'border-rose-500/35'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span>
                        <strong>{idx + 1}.</strong> {q.questionText}
                      </span>
                      {isRight ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-emerald-500/12 px-2 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-rose-500/12 px-2 py-0.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                          <XCircle className="h-3.5 w-3.5" /> Wrong
                        </span>
                      )}
                    </div>
                    {!isRight && (
                      <div className="space-y-1 border-t pt-2 text-xs" style={{ borderColor: 'var(--border)' }}>
                        <div className="text-rose-600 dark:text-rose-400">
                          <strong>Your answer:</strong> {yourAnswer}
                        </div>
                        {rightAnswer && (
                          <div className="text-emerald-600 dark:text-emerald-400">
                            <strong>Correct answer:</strong> {rightAnswer}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : !attemptId ? (
        <div className="card space-y-3 p-6 text-center">
          <p className="text-xs opacity-70">
            You have {attemptsRemaining} of {maxAttempts} attempts remaining. Review all questions before submitting.
          </p>
          <button onClick={start} disabled={locked} className="btn-primary">
            Start Quiz Attempt
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="text-xs font-medium opacity-70">
            Attempt {Math.min(maxAttempts, attemptsUsed + 1)} of {maxAttempts}
          </div>
          {(quiz.questions || []).map((q: any, idx: number) => (
            <div key={q.id} className="card space-y-3 p-5">
              <div className="font-medium">
                {idx + 1}. {q.questionText}
                {q.questionType === 'multi_select' && (
                  <span className="ml-2 text-xs font-normal opacity-60">(Select all that apply)</span>
                )}
              </div>
              {q.questionType === 'short_answer' ? (
                <textarea
                  className="input"
                  rows={3}
                  placeholder="Type your short answer..."
                  value={textAnswers[q.id] || ''}
                  onChange={(e) => setTextAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                />
              ) : (
                <div className="space-y-2">
                  {(q.options || []).map((o: any) => {
                    const selected = (answers[q.id] || []).includes(o.id);
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => toggle(q.id, o.id, q.questionType === 'multi_select')}
                        className={`w-full rounded-md border px-3 py-2 text-left text-sm transition ${
                          selected ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500' : ''
                        }`}
                        style={!selected ? { borderColor: 'var(--border)' } : undefined}
                      >
                        {o.optionText}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
          <button onClick={submit} className="btn-primary w-full">Submit Quiz</button>
        </div>
      )}
    </div>
  );
}
