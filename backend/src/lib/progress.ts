import { prisma } from './prisma';

export type ProgressBreakdown = {
  progressPercent: number;
  videoPercent: number;
  quizPercent: number;
  completedLectures: number;
  totalLectures: number;
  solvedQuizzes: number;
  totalQuizzes: number;
  certificateIssued: boolean;
};

export async function recalculateCourseProgress(userId: string, courseId: string): Promise<ProgressBreakdown | null> {
  const enrollment = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
  });
  if (!enrollment) return null;

  const [totalLectures, completedLectures, courseQuizzes] = await Promise.all([
    prisma.lecture.count({ where: { module: { courseId } } }),
    prisma.lectureProgress.count({ where: { enrollmentId: enrollment.id, completed: true } }),
    prisma.quiz.findMany({ where: { module: { courseId }, approved: true }, select: { id: true } }),
  ]);

  const totalQuizzes = courseQuizzes.length;
  let solvedQuizzes = 0;

  if (totalQuizzes > 0) {
    const solved = await prisma.quizAttempt.findMany({
      where: {
        userId,
        quizId: { in: courseQuizzes.map((q) => q.id) },
        submittedAt: { not: null },
      },
      select: { quizId: true },
      distinct: ['quizId'],
    });
    solvedQuizzes = solved.length;
  }

  let videoPercent = 0;
  let quizPercent = 0;

  if (totalLectures > 0 && totalQuizzes > 0) {
    videoPercent = Math.round((completedLectures / totalLectures) * 80);
    quizPercent = Math.round((solvedQuizzes / totalQuizzes) * 20);
  } else if (totalLectures > 0) {
    videoPercent = Math.round((completedLectures / totalLectures) * 100);
  } else if (totalQuizzes > 0) {
    quizPercent = Math.round((solvedQuizzes / totalQuizzes) * 100);
  }

  const progressPercent = Math.min(100, videoPercent + quizPercent);

  await prisma.enrollment.update({
    where: { id: enrollment.id },
    data: { progressPercent },
  });

  let certificateIssued = false;
  if (progressPercent === 100) {
    certificateIssued = true;
    await prisma.certificate.upsert({
      where: { userId_courseId: { userId, courseId } },
      update: {},
      create: {
        userId,
        courseId,
        certificateUrl: `/api/v1/certificates/${courseId}/view`,
      },
    });
    const badge = await prisma.badge.findUnique({ where: { name: 'Course Finisher' } });
    if (badge) {
      await prisma.userBadge.upsert({
        where: { userId_badgeId: { userId, badgeId: badge.id } },
        update: {},
        create: { userId, badgeId: badge.id },
      });
    }
  }

  return {
    progressPercent,
    videoPercent,
    quizPercent,
    completedLectures,
    totalLectures,
    solvedQuizzes,
    totalQuizzes,
    certificateIssued,
  };
}
