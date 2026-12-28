'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Flag, MessageSquare } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function ForumPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const [threads, setThreads] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const load = () => {
    apiFetch<any[]>(`/courses/${courseId}/threads`)
      .then((t) => setThreads(Array.isArray(t) ? t : []))
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    load();
  }, [courseId]);

  const createThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await apiFetch(`/courses/${courseId}/threads`, {
        method: 'POST',
        body: JSON.stringify({ title: title.trim(), content: content.trim() || undefined }),
      });
      setTitle('');
      setContent('');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const reply = async (threadId: string) => {
    const text = (replyText[threadId] || '').trim();
    if (!text) return;
    try {
      await apiFetch(`/threads/${threadId}/posts`, {
        method: 'POST',
        body: JSON.stringify({ content: text }),
      });
      setReplyText((prev) => ({ ...prev, [threadId]: '' }));
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const flagPost = async (postId: string) => {
    try {
      await apiFetch(`/posts/${postId}/flag`, { method: 'POST' });
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <MessageSquare className="h-6 w-6 text-indigo-500" /> Course Discussion Forum
        </h1>
        <p className="text-sm opacity-70">Ask peers and instructors, share insights, or flag inappropriate posts.</p>
      </div>

      {error && <div className="rounded bg-rose-500/10 p-3 text-sm text-rose-500">{error}</div>}

      <form onSubmit={createThread} className="card space-y-3 p-5">
        <div className="text-sm font-semibold">Start a New Thread</div>
        <input className="input" placeholder="Thread title..." value={title} onChange={(e) => setTitle(e.target.value)} required />
        <textarea className="input" rows={2} placeholder="Write your question..." value={content} onChange={(e) => setContent(e.target.value)} />
        <button type="submit" className="btn-primary">Post Thread</button>
      </form>

      <div className="space-y-4">
        {threads.map((t) => (
          <div key={t.id} className="card space-y-3 p-5">
            <div>
              <h2 className="font-semibold">{t.title}</h2>
              <div className="text-xs opacity-60">Started by {t.author?.fullName || 'Member'}</div>
            </div>
            <div className="space-y-2 border-l-2 pl-4" style={{ borderColor: 'var(--border)' }}>
              {(t.posts || []).map((p: any) => (
                <div key={p.id} className="flex items-start justify-between gap-3 rounded-md bg-slate-500/5 p-3 text-sm">
                  <div>
                    <div className="text-xs font-semibold opacity-75">
                      {p.author?.fullName} <span className="uppercase opacity-60">({p.author?.role})</span>
                      {p.isFlagged && <span className="ml-2 text-rose-500">[Flagged]</span>}
                    </div>
                    <p className="mt-1">{p.content}</p>
                  </div>
                  {!p.isFlagged && (
                    <button onClick={() => flagPost(p.id)} className="opacity-50 hover:text-rose-500 hover:opacity-100" title="Flag post">
                      <Flag className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                className="input !py-1.5 !text-xs"
                placeholder="Write a reply..."
                value={replyText[t.id] || ''}
                onChange={(e) => setReplyText((prev) => ({ ...prev, [t.id]: e.target.value }))}
              />
              <button onClick={() => reply(t.id)} className="btn-secondary !py-1.5 !text-xs">Reply</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
