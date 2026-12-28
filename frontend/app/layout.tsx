import type { Metadata } from 'next';
import './globals.css';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { ScrollProgressBar } from '@/components/MotionPrimitives';

export const metadata: Metadata = {
  title: 'Vertex Learn AI — Intelligent Learning Management System',
  description: 'Role-based LMS with course-grounded RAG AI Tutor, quizzes, flashcards, and analytics.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col antialiased">
        <ScrollProgressBar />
        <Navbar />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6 lg:px-8">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
