'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function QuizPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const [quiz, setQuiz] = useState<any>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch(`/quizzes/${quizId}`)
      .then((q) => setQuiz(q))
      .catch((e) => setError(e.message));
  }, [quizId]);

  const start = async () => {
    setError('');
    try {
      const a = await apiFetch<{ id: string }>(`/quizzes/${quizId}/attempt`, { method: 'POST' });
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
      const res = await apiFetch(`/attempts/${attemptId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers: payload }),
      });
      setResult(res);
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (!quiz) {
    return (
      <div className="py-12 text-center text-sm opacity-70">
        {error ? <span className="text-rose-500">{error}</span> : 'Loading quiz...'}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="card space-y-2 p-6">
        <h1 className="text-2xl font-bold">{quiz.title}</h1>
        <p className="text-xs opacity-70">Topic: {quiz.topic} • {quiz.questions?.length || 0} questions</p>
      </div>

      {error && <div className="rounded bg-rose-500/10 p-3 text-sm text-rose-500">{error}</div>}

      {result ? (
        <div className="card space-y-3 p-6 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
          <div className="text-2xl font-bold">Score: {Math.round(result.score || 0)}%</div>
          <p className="text-sm opacity-75">
            {result.correctCount} / {result.total} correct. Your topic mastery and progress have been updated.
          </p>
          <Link href="/dashboard" className="btn-primary">Back to Dashboard</Link>
        </div>
      ) : !attemptId ? (
        <div className="card p-6 text-center">
          <button onClick={start} className="btn-primary">Start Quiz Attempt</button>
        </div>
      ) : (
        <div className="space-y-4">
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
