'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Search, Star, Users } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ScrollReveal, TiltCard } from '@/components/MotionPrimitives';

const GRADIENTS = [
  'from-indigo-600 via-violet-600 to-purple-500',
  'from-cyan-600 via-sky-600 to-indigo-500',
  'from-emerald-600 via-teal-600 to-cyan-500',
  'from-amber-500 via-orange-500 to-rose-500',
];

export default function CoursesCatalogPage() {
  const [courses, setCourses] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [rating, setRating] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async (search = q, cat = category, diff = difficulty, minRating = rating) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('q', search.trim());
      if (cat) params.set('category', cat);
      if (diff) params.set('difficulty', diff);
      if (minRating) params.set('rating', minRating);
      const data = await apiFetch<any[]>(`/courses?${params.toString()}`);
      setCourses(Array.isArray(data) ? data : []);
    } catch {
      setCourses([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load('', '', '', '');
  }, []);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Course Catalog</h1>
          <p className="mt-1 text-sm opacity-70">Discover approved courses with built-in AI Tutor citations, quizzes, and certificates.</p>
        </div>
        <span className="rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
          {courses.length} {courses.length === 1 ? 'Course' : 'Courses'}
        </span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
        className="card flex flex-wrap gap-3 p-4"
      >
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 opacity-50" />
          <input
            className="input !pl-9"
            placeholder="Search courses by title, topic, or skill..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select
          className="input !w-auto"
          aria-label="Filter by category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            load(q, e.target.value, difficulty, rating);
          }}
        >
          <option value="">All Categories</option>
          <option value="AI & Data Science">AI & Data Science</option>
          <option value="Web Development">Web Development</option>
          <option value="Cloud & AI Systems">Cloud & AI Systems</option>
        </select>
        <select
          className="input !w-auto"
          aria-label="Filter by difficulty"
          value={difficulty}
          onChange={(e) => {
            setDifficulty(e.target.value);
            load(q, category, e.target.value, rating);
          }}
        >
          <option value="">All Levels</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
        <select
          className="input !w-auto"
          aria-label="Filter by minimum rating"
          value={rating}
          onChange={(e) => {
            setRating(e.target.value);
            load(q, category, difficulty, e.target.value);
          }}
        >
          <option value="">Any Rating</option>
          <option value="4.5">4.5+ ★</option>
          <option value="4.8">4.8+ ★</option>
        </select>
        <button type="submit" className="btn-primary">Filter</button>
      </form>

      {loading ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card overflow-hidden p-5 space-y-3">
              <div className="shimmer-bg h-28 rounded-xl" />
              <div className="shimmer-bg h-5 w-3/4 rounded" />
              <div className="shimmer-bg h-4 w-full rounded" />
              <div className="shimmer-bg h-9 w-full rounded-lg" />
            </div>
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="card p-12 text-center text-sm opacity-70">No courses match your filters. Try clearing your search.</div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((c, idx) => (
            <ScrollReveal key={c.id} variant="fade-up" delay={idx * 80}>
              <TiltCard maxTilt={6} className="card h-full overflow-hidden">
                <div className="flex h-full flex-col">
                  <div className={`relative flex h-28 items-end justify-between bg-gradient-to-br ${GRADIENTS[idx % GRADIENTS.length]} p-4 text-white`}>
                    <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
                      {c.category}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
                      <Star className="h-3 w-3 fill-amber-300 text-amber-300" /> {Number(c.rating || 4.7).toFixed(1)}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide opacity-60">
                        <span>{c.difficulty}</span>
                        <span>•</span>
                        <span>{c.price > 0 ? `₹${c.price}` : 'Free'}</span>
                      </div>
                      <h2 className="text-lg font-semibold leading-snug tracking-tight">{c.title}</h2>
                      <p className="line-clamp-3 text-sm leading-relaxed opacity-75">{c.description}</p>
                    </div>

                    <div className="space-y-3 border-t pt-3.5" style={{ borderColor: 'var(--border)' }}>
                      <div className="flex items-center justify-between text-xs opacity-70">
                        <span className="flex items-center gap-1">
                          <BookOpen className="h-3.5 w-3.5 text-indigo-500" /> {c._count?.modules || 0} modules
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-cyan-500" /> {c._count?.enrollments || 0} enrolled
                        </span>
                      </div>
                      <Link href={`/courses/${c.id}`} className="btn-primary w-full justify-between">
                        <span>View Syllabus</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </div>
              </TiltCard>
            </ScrollReveal>
          ))}
        </div>
      )}
    </div>
  );
}
