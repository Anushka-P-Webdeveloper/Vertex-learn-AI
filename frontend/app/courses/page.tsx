'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Search, Star } from 'lucide-react';
import { apiFetch } from '@/lib/api';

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Course Catalog</h1>
          <p className="text-sm opacity-70">Discover approved courses with built-in AI Tutor support.</p>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
        className="card flex flex-wrap gap-3 p-4"
      >
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 opacity-50" />
          <input
            className="input !pl-9"
            placeholder="Search courses..."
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
        <div className="py-12 text-center text-sm opacity-70">Loading courses...</div>
      ) : courses.length === 0 ? (
        <div className="card p-10 text-center text-sm opacity-70">No courses match your filters.</div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (
            <div key={c.id} className="card flex flex-col justify-between gap-4 p-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="rounded bg-indigo-500/10 px-2 py-0.5 font-medium text-indigo-500">{c.category}</span>
                  <span className="flex items-center gap-1 font-medium text-amber-500">
                    <Star className="h-3.5 w-3.5 fill-current" /> {Number(c.rating || 4.7).toFixed(1)}
                  </span>
                </div>
                <h2 className="text-lg font-semibold">{c.title}</h2>
                <p className="line-clamp-3 text-sm opacity-75">{c.description}</p>
                <div className="text-xs opacity-60">
                  Instructor: {c.instructor?.fullName || 'Faculty'} • <span className="capitalize">{c.difficulty}</span>
                  {c.price > 0 ? ` • ₹${c.price}` : ' • Free'}
                </div>
              </div>
              <Link href={`/courses/${c.id}`} className="btn-primary w-full">
                View Syllabus
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
