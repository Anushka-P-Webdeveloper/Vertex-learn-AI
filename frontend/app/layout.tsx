import type { Metadata } from 'next';
import Link from 'next/link';
import { GraduationCap } from 'lucide-react';
import './globals.css';
import Navbar from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'Vertex Learn AI — Intelligent Learning Management System',
  description: 'Role-based LMS with course-grounded RAG AI Tutor, quizzes, flashcards, and analytics.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col antialiased">
        <Navbar />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6 lg:px-8">{children}</main>
        <footer className="mt-12 border-t print:hidden" style={{ borderColor: 'var(--border)' }}>
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs opacity-70 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 font-medium">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-indigo-600 to-cyan-500 text-white">
                <GraduationCap className="h-3.5 w-3.5" />
              </span>
              <span>Vertex Learn AI • Vertexon Learning Technologies</span>
            </div>
            <div className="flex items-center gap-5">
              <Link href="/courses" className="hover:opacity-100">Catalog</Link>
              <Link href="/dashboard" className="hover:opacity-100">Dashboard</Link>
              <Link href="/instructor" className="hover:opacity-100">Instructor Studio</Link>
              <Link href="/admin" className="hover:opacity-100">Admin</Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
