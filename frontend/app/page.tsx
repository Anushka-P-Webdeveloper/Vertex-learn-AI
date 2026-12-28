import Link from 'next/link';
import { Award, Bot, BookOpen, CheckCircle2, Layers, ShieldCheck } from 'lucide-react';

export default function HomePage() {
  const features = [
    {
      icon: Bot,
      title: 'Course-Grounded AI Tutor',
      desc: 'Ask questions inside every lesson and get answers grounded in lecture transcripts with exact citations.',
    },
    {
      icon: Layers,
      title: 'Quizzes, Flashcards & Study Plans',
      desc: 'Auto-graded quizzes, topic mastery tracking, AI-generated flashcards, and personalized weekly study plans.',
    },
    {
      icon: Award,
      title: 'Progress, Streaks & Certificates',
      desc: 'Track lesson completion, earn badges like Quiz Master & Course Finisher, and generate completion certificates.',
    },
    {
      icon: ShieldCheck,
      title: '3 Role-Based Workspaces',
      desc: 'Dedicated dashboards for Students, Instructors (Studio + AI Quiz Generator), and Admins (Approvals & Moderation).',
    },
  ];

  return (
    <div className="space-y-12 py-8">
      <section className="card relative overflow-hidden p-8 sm:p-14">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="relative max-w-2xl space-y-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-500">
            <BookOpen className="h-3.5 w-3.5" /> Vertexon Learning Technologies • LMS-AI v1.0
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            Learn faster with a <span className="text-indigo-500">course-grounded</span> AI Tutor.
          </h1>
          <p className="text-base opacity-80 sm:text-lg">
            Vertex Learn AI combines structured video courses, auto-graded quizzes, threaded discussions,
            gamification, and a RAG-powered AI assistant in one clean platform.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/courses" className="btn-primary !px-6 !py-2.5">
              Browse Courses
            </Link>
            <Link href="/login" className="btn-secondary !px-6 !py-2.5">
              Sign in with Demo Account
            </Link>
          </div>
          <div className="flex flex-wrap gap-4 pt-3 text-xs opacity-75">
            <span className="flex items-center gap-1"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Student Portal</span>
            <span className="flex items-center gap-1"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Instructor Studio</span>
            <span className="flex items-center gap-1"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Admin Moderation</span>
          </div>
        </div>
      </section>

      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((f) => (
          <div key={f.title} className="card space-y-3 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-500">
              <f.icon className="h-5 w-5" />
            </div>
            <h2 className="font-semibold">{f.title}</h2>
            <p className="text-sm opacity-75">{f.desc}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
