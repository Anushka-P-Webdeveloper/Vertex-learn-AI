import Link from 'next/link';
import {
  ArrowRight,
  Award,
  Bot,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Layers,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';

export default function HomePage() {
  const features = [
    {
      icon: Bot,
      color: 'from-indigo-500 to-violet-500',
      title: 'Course-Grounded AI Tutor',
      desc: 'Ask questions inside every lesson and get answers grounded in lecture transcripts with exact timestamp citations.',
    },
    {
      icon: Layers,
      color: 'from-cyan-500 to-blue-500',
      title: 'Quizzes, Flashcards & Plans',
      desc: 'Auto-graded MCQ, multi-select & short-answer quizzes, topic mastery tracking, flashcards, and weekly study plans.',
    },
    {
      icon: Award,
      color: 'from-amber-500 to-orange-500',
      title: 'Streaks, Badges & Certificates',
      desc: 'Stay consistent with daily streaks, unlock badges like Quiz Master & 7-Day Streak, and download PDF certificates.',
    },
    {
      icon: ShieldCheck,
      color: 'from-emerald-500 to-teal-500',
      title: 'Governance & Analytics',
      desc: 'Course approval workflows, user role management, flagged-post moderation, and per-lecture drop-off analytics.',
    },
  ];

  const workspaces = [
    {
      role: 'Student Workspace',
      icon: GraduationCap,
      href: '/dashboard',
      cta: 'Open Dashboard',
      points: ['Resume-from-last-position video player', 'Timestamped notes, bookmarks & forum', 'AI Tutor with Beginner / Intermediate / Advanced modes'],
    },
    {
      role: 'Instructor Studio',
      icon: BookOpen,
      href: '/instructor',
      cta: 'Open Studio',
      points: ['Create courses, modules, lectures & auto-RAG transcripts', 'AI Draft Quiz generator with review & approval', 'Assignment grading & per-lecture completion analytics'],
    },
    {
      role: 'Admin Console',
      icon: ShieldCheck,
      href: '/admin',
      cta: 'Open Admin',
      points: ['Approve or reject newly submitted courses', 'Manage roles, suspend or remove accounts', 'Platform KPIs & flagged forum moderation'],
    },
  ];

  return (
    <div className="space-y-14 py-4">
      <section className="card relative overflow-hidden p-7 sm:p-12 lg:p-14 animate-fade-up">
        <div className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-indigo-500/18 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-cyan-500/14 blur-3xl" />

        <div className="relative grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              <Sparkles className="h-3.5 w-3.5" /> Vertexon Learning Technologies • LMS-AI v1.0
            </span>

            <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              Learn faster with a <span className="gradient-text">course-grounded</span> AI Tutor.
            </h1>

            <p className="max-w-xl text-base leading-relaxed opacity-80 sm:text-lg">
              Vertex Learn AI pairs structured video courses, auto-graded assessments, and discussions with a
              RAG-powered AI assistant that cites exact lectures and timestamps.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/courses" className="btn-primary !px-6 !py-3 !text-sm">
                Browse Courses <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/login" className="btn-secondary !px-6 !py-3 !text-sm">
                Try Demo Account
              </Link>
            </div>

            <div className="grid max-w-lg grid-cols-3 gap-4 border-t pt-5 text-xs" style={{ borderColor: 'var(--border)' }}>
              <div>
                <div className="text-xl font-bold">&lt; 10s</div>
                <div className="opacity-70">AI Doubt Resolution</div>
              </div>
              <div>
                <div className="text-xl font-bold">3 Roles</div>
                <div className="opacity-70">Student • Inst • Admin</div>
              </div>
              <div>
                <div className="text-xl font-bold">RAG Cited</div>
                <div className="opacity-70">Lecture Timestamps</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="card space-y-4 border-indigo-500/20 p-5 shadow-xl" style={{ backgroundColor: 'var(--surface)' }}>
              <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-500 text-white">
                    <Bot className="h-4 w-4" />
                  </span>
                  AI Tutor Preview
                </div>
                <span className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Intermediate Mode
                </span>
              </div>

              <div className="ml-auto max-w-[88%] rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 px-3.5 py-2.5 text-xs text-white shadow-sm">
                Why does gradient descent need a tuned learning rate?
              </div>

              <div className="space-y-2 rounded-xl border p-3.5 text-xs leading-relaxed" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-muted)' }}>
                <p>
                  If the learning rate is too large, updates overshoot the minimum and diverge. If it is too small,
                  convergence becomes very slow.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/12 px-2 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                    <BookOpen className="h-3 w-3" /> Gradient Descent Basics • 02:15
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px] font-medium">
                  <span className="flex items-center gap-1 opacity-75">
                    <TrendingUp className="h-3.5 w-3.5 text-emerald-500" /> Topic Mastery: Optimization
                  </span>
                  <span className="text-indigo-500">86%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div className="h-full w-[86%] rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Everything required to teach and master faster</h2>
            <p className="text-sm opacity-70">Designed for modern engineering, data science, and university cohorts.</p>
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div key={f.title} className="card card-interactive space-y-3.5 p-5">
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${f.color} text-white shadow-md`}>
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold tracking-tight">{f.title}</h3>
              <p className="text-sm leading-relaxed opacity-75">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-5">
        <h2 className="text-2xl font-bold tracking-tight">Three purpose-built workspaces</h2>
        <div className="grid gap-5 lg:grid-cols-3">
          {workspaces.map((ws) => (
            <div key={ws.role} className="card card-interactive flex flex-col justify-between gap-5 p-6">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
                    <ws.icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-semibold">{ws.role}</h3>
                </div>
                <ul className="space-y-2.5 text-sm opacity-80">
                  {ws.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link href={ws.href} className="btn-secondary w-full justify-between">
                <span>{ws.cta}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
