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
import { AnimatedCounter, ScrollReveal, TiltCard } from '@/components/MotionPrimitives';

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
      desc: 'Auto-graded 8-question quizzes (max 3 attempts), correct-answer review, flashcards, and personalized study plans.',
    },
    {
      icon: Award,
      color: 'from-amber-500 to-orange-500',
      title: 'Streaks, Badges & Certificates',
      desc: '80% video + 20% quiz completion tracking, daily streaks, badges like Quiz Master & 7-Day Streak, and PDF certificates.',
    },
    {
      icon: ShieldCheck,
      color: 'from-emerald-500 to-teal-500',
      title: 'Governance & Analytics',
      desc: 'Course approval workflows, live video embeddability checks, flagged-post moderation, and per-lecture drop-off analytics.',
    },
  ];

  const workspaces = [
    {
      role: 'Student Workspace',
      icon: GraduationCap,
      href: '/dashboard',
      cta: 'Open Dashboard',
      points: [
        '100% watch-gated video player (YouTube & MP4)',
        'Timestamped notes, bookmarks & threaded forum',
        'AI Tutor with Beginner / Intermediate / Advanced modes',
      ],
    },
    {
      role: 'Instructor Studio',
      icon: BookOpen,
      href: '/instructor',
      cta: 'Open Studio',
      points: [
        'Live video embeddability check + auto-RAG transcripts',
        'Deduplicated AI Draft Quiz generator with approve/delete',
        'Assignment grading & per-lecture completion analytics',
      ],
    },
    {
      role: 'Admin Console',
      icon: ShieldCheck,
      href: '/admin',
      cta: 'Open Admin',
      points: [
        'Approve or reject newly submitted courses',
        'Manage roles, suspend or remove accounts',
        'Platform KPIs & flagged forum moderation',
      ],
    },
  ];

  return (
    <div className="space-y-20 py-4">
      <section className="card glow-border relative overflow-hidden p-7 sm:p-12 lg:p-16">
        <div className="orb-a pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-indigo-500/22 blur-3xl" />
        <div className="orb-b pointer-events-none absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-cyan-500/18 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(99,102,241,0.08)_1px,transparent_1px)] [background-size:26px_26px] opacity-60" />

        <div className="relative z-10 grid items-center gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7 animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              <span className="pulse-dot h-2 w-2 rounded-full bg-emerald-500" />
              <Sparkles className="h-3.5 w-3.5" /> Vertexon Learning Technologies • LMS-AI v1.0
            </span>

            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Learn faster with a <span className="gradient-text-animated">course-grounded</span> AI Tutor.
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

            <div className="grid max-w-lg grid-cols-3 gap-4 border-t pt-6 text-xs" style={{ borderColor: 'var(--border)' }}>
              <div>
                <div className="text-2xl font-extrabold tracking-tight">
                  <AnimatedCounter to={10} prefix="< " suffix="s" />
                </div>
                <div className="opacity-70">AI Doubt Resolution</div>
              </div>
              <div>
                <div className="text-2xl font-extrabold tracking-tight">
                  <AnimatedCounter to={3} suffix=" Roles" />
                </div>
                <div className="opacity-70">Student • Inst • Admin</div>
              </div>
              <div>
                <div className="text-2xl font-extrabold tracking-tight">
                  <AnimatedCounter to={100} suffix="%" />
                </div>
                <div className="opacity-70">RAG Cited Answers</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <ScrollReveal variant="zoom-in" delay={140}>
              <div className="float-slow">
                <TiltCard maxTilt={7} className="card glow-border border-indigo-500/25 p-5 shadow-2xl">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border)' }}>
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-500 text-white shadow-md shadow-indigo-500/30">
                          <Bot className="h-4 w-4" />
                        </span>
                        AI Tutor Preview
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Intermediate
                      </span>
                    </div>

                    <div className="ml-auto max-w-[88%] rounded-2xl rounded-tr-sm bg-gradient-to-br from-indigo-600 to-violet-600 px-3.5 py-2.5 text-xs text-white shadow-md">
                      Why does gradient descent need a tuned learning rate?
                    </div>

                    <div
                      className="space-y-2 rounded-2xl rounded-tl-sm border p-3.5 text-xs leading-relaxed"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-muted)' }}
                    >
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
                        <span className="font-semibold text-indigo-500">
                          <AnimatedCounter to={86} suffix="%" duration={1400} />
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div className="animate-bar-fill h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400" />
                      </div>
                    </div>
                  </div>
                </TiltCard>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <ScrollReveal variant="blur-in">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-3xl font-bold tracking-tight">
                Everything required to <span className="gradient-text">teach & master</span> faster
              </h2>
              <p className="mt-1 text-sm opacity-70">Designed for modern engineering, data science, and university cohorts.</p>
            </div>
          </div>
        </ScrollReveal>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f, idx) => (
            <ScrollReveal key={f.title} variant="fade-up" delay={idx * 90}>
              <TiltCard maxTilt={8} className="card h-full p-5">
                <div className="space-y-3.5">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${f.color} text-white shadow-lg`}>
                    <f.icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold tracking-tight">{f.title}</h3>
                  <p className="text-sm leading-relaxed opacity-75">{f.desc}</p>
                </div>
              </TiltCard>
            </ScrollReveal>
          ))}
        </div>
      </section>

      <section className="space-y-6">
        <ScrollReveal variant="blur-in">
          <h2 className="text-3xl font-bold tracking-tight">Three purpose-built workspaces</h2>
        </ScrollReveal>

        <div className="grid gap-6 lg:grid-cols-3">
          {workspaces.map((ws, idx) => (
            <ScrollReveal
              key={ws.role}
              variant={idx === 0 ? 'slide-left' : idx === 2 ? 'slide-right' : 'zoom-in'}
              delay={idx * 110}
            >
              <TiltCard maxTilt={6} className="card h-full p-6">
                <div className="flex h-full flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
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
              </TiltCard>
            </ScrollReveal>
          ))}
        </div>
      </section>
    </div>
  );
}
