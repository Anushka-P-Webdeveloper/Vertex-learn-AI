'use client';

import { useEffect, useState } from 'react';
import { Bot, Calendar, FileText, Send, Sparkles } from 'lucide-react';
import { apiFetch } from '@/lib/api';

type Message = {
  id: string;
  sender: string;
  content: string;
  sourceLectureIds?: string[];
};

type Citation = {
  lectureId: string;
  lectureTitle: string;
  timestampSeconds: number;
  excerpt: string;
};

export default function AiTutorPanel({
  courseId,
  activeLectureId,
  activeLectureTitle,
}: {
  courseId: string;
  activeLectureId?: string;
  activeLectureTitle?: string;
}) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [mode, setMode] = useState<'beginner' | 'intermediate' | 'advanced'>('intermediate');
  const [messages, setMessages] = useState<Message[]>([]);
  const [citations, setCitations] = useState<Citation[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<string[] | null>(null);
  const [studyPlan, setStudyPlan] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await apiFetch<{ id: string; mode: 'beginner' | 'intermediate' | 'advanced' }>(
          '/ai/chat/sessions',
          { method: 'POST', body: JSON.stringify({ courseId, mode: 'intermediate' }) },
        );
        if (cancelled) return;
        setSessionId(s.id);
        setMode(s.mode);
        const hist = await apiFetch<{ messages: Message[] }>(`/ai/chat/sessions/${s.id}/messages`);
        if (!cancelled) setMessages(hist.messages || []);
      } catch (e: any) {
        if (!cancelled) setError(e.message || 'Sign in to use the AI Tutor.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  const changeMode = async (next: 'beginner' | 'intermediate' | 'advanced') => {
    setMode(next);
    if (!sessionId) return;
    try {
      await apiFetch(`/ai/chat/sessions/${sessionId}/mode`, {
        method: 'PUT',
        body: JSON.stringify({ mode: next }),
      });
    } catch {
      // ignore
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !sessionId || loading) return;
    const text = input.trim();
    setInput('');
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ userMessage: Message; assistantMessage: Message; citations: Citation[] }>(
        `/ai/chat/sessions/${sessionId}/messages`,
        { method: 'POST', body: JSON.stringify({ content: text }) },
      );
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      setCitations(res.citations || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSummarize = async () => {
    if (!activeLectureId) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ summaryBullets: string[] }>(`/ai/lectures/${activeLectureId}/summarize`, {
        method: 'POST',
      });
      setSummary(res.summaryBullets || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStudyPlan = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ planJson: any }>('/ai/study-plan', {
        method: 'POST',
        body: JSON.stringify({ courseId }),
      });
      setStudyPlan(res.planJson);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card flex h-[640px] flex-col overflow-hidden border-indigo-500/20 shadow-lg">
      <div
        className="flex items-center justify-between border-b px-4 py-3"
        style={{
          borderColor: 'var(--border)',
          backgroundImage: 'linear-gradient(135deg, rgba(99,102,241,0.1) 0%, rgba(6,182,212,0.08) 100%)',
        }}
      >
        <div className="flex items-center gap-2.5 font-semibold">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-500 text-white shadow-sm">
            <Bot className="h-4 w-4" />
          </span>
          <span>AI Tutor (RAG)</span>
        </div>
        <select
          value={mode}
          onChange={(e) => changeMode(e.target.value as any)}
          className="rounded-lg border px-2.5 py-1 text-xs font-medium"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
          aria-label="Explanation difficulty"
        >
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
      </div>

      <div className="flex flex-wrap gap-2 border-b px-3 py-2" style={{ borderColor: 'var(--border)' }}>
        <button onClick={handleSummarize} disabled={!activeLectureId || loading} className="btn-secondary !px-2.5 !py-1 !text-xs">
          <FileText className="h-3.5 w-3.5" /> Summarize Lecture
        </button>
        <button onClick={handleStudyPlan} disabled={loading} className="btn-secondary !px-2.5 !py-1 !text-xs">
          <Calendar className="h-3.5 w-3.5" /> Study Plan
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
        {error && <div className="rounded-md bg-rose-500/10 p-2 text-xs text-rose-500">{error}</div>}

        {summary && (
          <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/5 p-3 text-xs">
            <div className="mb-1 flex items-center justify-between font-semibold text-indigo-500">
              <span className="flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5" /> Summary: {activeLectureTitle}
              </span>
              <button onClick={() => setSummary(null)}>×</button>
            </div>
            <ul className="list-disc space-y-1 pl-4">
              {summary.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          </div>
        )}

        {studyPlan && (
          <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/5 p-3 text-xs">
            <div className="mb-1 flex items-center justify-between font-semibold text-cyan-500">
              <span>Personalized Study Plan</span>
              <button onClick={() => setStudyPlan(null)}>×</button>
            </div>
            <div className="space-y-1">
              {(studyPlan.days || []).map((d: any) => (
                <div key={d.day} className="rounded bg-black/5 px-2 py-1 dark:bg-white/5">
                  <strong>Day {d.day}:</strong> {d.module} ({d.estimatedMinutes} min — {d.priority})
                </div>
              ))}
            </div>
          </div>
        )}

        {messages.length === 0 && (
          <div className="py-10 text-center text-xs opacity-60">
            Ask anything about this course. Answers are grounded in lecture transcripts with citations.
          </div>
        )}

        {messages.map((m) => (
          <div
            key={m.id}
            className={`max-w-[92%] whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs ${
              m.sender === 'user'
                ? 'ml-auto bg-gradient-to-br from-indigo-600 to-violet-600 text-white'
                : 'border'
            }`}
            style={
              m.sender !== 'user'
                ? { borderColor: 'var(--border)', backgroundColor: 'var(--surface-muted)' }
                : undefined
            }
          >
            {m.content}
          </div>
        ))}

        {citations.length > 0 && (
          <div className="rounded-md border p-2 text-[11px] opacity-80" style={{ borderColor: 'var(--border)' }}>
            <div className="mb-1 font-semibold">Latest Sources Cited:</div>
            {citations.map((c, idx) => (
              <div key={idx}>
                • {c.lectureTitle} ({Math.floor(c.timestampSeconds / 60)}:{String(c.timestampSeconds % 60).padStart(2, '0')})
              </div>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={sendMessage} className="flex gap-2 border-t p-3" style={{ borderColor: 'var(--border)' }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about this lecture..."
          className="input !py-2 !text-xs"
        />
        <button type="submit" disabled={loading || !sessionId} className="btn-primary !px-3">
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
