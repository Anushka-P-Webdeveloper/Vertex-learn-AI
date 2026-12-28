type Chunk = {
  id: string;
  lectureId: string;
  lectureTitle: string;
  chunkText: string;
  timestampSeconds: number;
};

const STOP = new Set([
  'the', 'is', 'in', 'at', 'of', 'a', 'an', 'and', 'or', 'to', 'for', 'on', 'with', 'as', 'by', 'that', 'this', 'what', 'why', 'how', 'does', 'do', 'are', 'be', 'it', 'from', 'can', 'about',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
}

export function chunkTranscript(text: string, size = 420): { chunkText: string; timestampSeconds: number }[] {
  const clean = text.trim();
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.!?])\s+/);
  const chunks: { chunkText: string; timestampSeconds: number }[] = [];
  let buf = '';
  let idx = 0;
  for (const s of sentences) {
    if ((buf + ' ' + s).trim().length > size && buf.trim()) {
      chunks.push({ chunkText: buf.trim(), timestampSeconds: idx * 45 });
      buf = s;
      idx++;
    } else {
      buf = (buf + ' ' + s).trim();
    }
  }
  if (buf.trim()) chunks.push({ chunkText: buf.trim(), timestampSeconds: idx * 45 });
  return chunks;
}

export function retrieveTopChunks(question: string, chunks: Chunk[], k = 3): Chunk[] {
  const qTokens = new Set(tokenize(question));
  const scored = chunks.map((c) => {
    const cTokens = tokenize(c.chunkText);
    const hits = cTokens.filter((t) => qTokens.has(t)).length;
    const score = hits / Math.sqrt(Math.max(1, cTokens.length));
    return { chunk: c, score };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((s) => s.chunk);
}

export function buildGroundedReply(question: string, mode: string, top: Chunk[]): string {
  if (!top.length) {
    return 'I could not find relevant lecture material for this question in the current course yet. Ask your instructor to add a lecture transcript so I can give grounded citations.';
  }
  const style =
    mode === 'beginner'
      ? 'In simple terms'
      : mode === 'advanced'
        ? 'From a technical and algorithmic perspective'
        : 'Based on the course lectures';
  const evidence = top.map((c, i) => `${i + 1}. **${c.lectureTitle}** (${Math.floor(c.timestampSeconds / 60)}:${String(c.timestampSeconds % 60).padStart(2, '0')}): ${c.chunkText}`).join('\n');
  return `${style}, here is what the course material covers for "${question}":\n\n${evidence}\n\n_Tip: Switch explanation mode (beginner / intermediate / advanced) anytime above._`;
}

export async function callLlmIfConfigured(prompt: string): Promise<string | null> {
  const aiUrl = process.env.AI_SERVICE_URL;
  if (aiUrl) {
    try {
      const r = await fetch(`${aiUrl.replace(/\/+$/, '')}/health`, { signal: AbortSignal.timeout(800) });
      if (!r.ok) return null;
    } catch {
      return null;
    }
  }
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': process.env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: 'claude-3-5-haiku-latest',
          max_tokens: 500,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (r.ok) {
        const j = (await r.json()) as { content?: { text?: string }[] };
        return j.content?.[0]?.text || null;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function summarizeText(title: string, text: string): string[] {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);
  if (!sentences.length) return [`Core concepts introduced in ${title}.`];
  return sentences.slice(0, 5);
}

export function generateQuizDraftFromText(title: string, transcript: string) {
  const points = summarizeText(title, transcript);
  return points.slice(0, 3).map((p, i) => ({
    questionText: `Which statement best matches key concept #${i + 1} from "${title}"?`,
    questionType: 'mcq' as const,
    options: [
      { optionText: p.slice(0, 120), isCorrect: true },
      { optionText: `This concept is unrelated to ${title}.`, isCorrect: false },
      { optionText: 'It applies only to non-digital systems.', isCorrect: false },
      { optionText: 'It replaces all prerequisites automatically.', isCorrect: false },
    ],
  }));
}

export function generateFlashcardsFromText(moduleTitle: string, combined: string) {
  const points = summarizeText(moduleTitle, combined);
  return points.slice(0, 4).map((p, i) => ({
    question: `Key takeaway #${i + 1} in ${moduleTitle}?`,
    answer: p,
  }));
}
