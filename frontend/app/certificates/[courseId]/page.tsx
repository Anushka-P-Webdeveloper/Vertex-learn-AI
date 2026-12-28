'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Award, Printer } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function CertificatePage() {
  const { courseId } = useParams<{ courseId: string }>();
  const [cert, setCert] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch(`/certificates/${courseId}/view`)
      .then(setCert)
      .catch((e) => setError(e.message));
  }, [courseId]);

  if (error) {
    return (
      <div className="card mx-auto max-w-md space-y-3 p-6 text-center">
        <p className="text-sm text-rose-500">{error}</p>
        <Link href={`/learn/${courseId}`} className="btn-primary">Back to Course</Link>
      </div>
    );
  }

  if (!cert) return <div className="py-12 text-center text-sm opacity-70">Loading certificate...</div>;

  return (
    <div className="mx-auto max-w-3xl space-y-4 py-6">
      <div className="flex justify-end gap-2 print:hidden">
        <Link href="/dashboard" className="btn-secondary">Back to Dashboard</Link>
        <button onClick={() => window.print()} className="btn-primary">
          <Printer className="h-4 w-4" /> Print / Save PDF
        </button>
      </div>

      <div className="card border-4 border-indigo-500/40 p-10 text-center space-y-5 shadow-md">
        <Award className="mx-auto h-14 w-14 text-indigo-500" />
        <div className="text-xs font-semibold uppercase tracking-[0.25em] text-indigo-500">
          Vertexon Learning Technologies • Certificate of Completion
        </div>
        <p className="text-sm opacity-70">This certifies that</p>
        <h1 className="text-4xl font-bold tracking-tight">{cert.studentName}</h1>
        <p className="text-sm opacity-70">has successfully completed the course</p>
        <h2 className="text-2xl font-semibold text-indigo-500">{cert.courseTitle}</h2>
        <div className="flex flex-wrap justify-around gap-6 border-t pt-6 text-xs opacity-80" style={{ borderColor: 'var(--border)' }}>
          <div>
            <div className="font-semibold">{cert.instructorName}</div>
            <div>Course Instructor</div>
          </div>
          <div>
            <div className="font-semibold">{new Date(cert.issuedAt).toLocaleDateString()}</div>
            <div>Date Issued</div>
          </div>
          <div>
            <div className="font-mono text-[11px]">{String(cert.id).slice(0, 8).toUpperCase()}</div>
            <div>Certificate ID</div>
          </div>
        </div>
      </div>
    </div>
  );
}
