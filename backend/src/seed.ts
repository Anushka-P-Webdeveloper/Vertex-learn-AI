import bcrypt from 'bcryptjs';
import { prisma } from './lib/prisma';
import { chunkTranscript } from './lib/rag';

const SEED_PASSWORD = process.env.SEED_PASSWORD || 'demopassword';

async function main() {
  console.log('Seeding Vertex Learn AI database...');
  const hash = await bcrypt.hash(SEED_PASSWORD, 10);

  const [student, instructor, admin] = await Promise.all([
    prisma.user.upsert({
      where: { email: 'student@vertex.test' },
      update: {},
      create: { fullName: 'Aarav Sharma', email: 'student@vertex.test', passwordHash: hash, role: 'student' },
    }),
    prisma.user.upsert({
      where: { email: 'instructor@vertex.test' },
      update: {},
      create: { fullName: 'Dr. Maya Patel', email: 'instructor@vertex.test', passwordHash: hash, role: 'instructor' },
    }),
    prisma.user.upsert({
      where: { email: 'admin@vertex.test' },
      update: {},
      create: { fullName: 'Rohan Kulkarni', email: 'admin@vertex.test', passwordHash: hash, role: 'admin' },
    }),
  ]);

  const badgeDefs = [
    { name: 'Course Finisher', description: 'Completed 100% of a course.', icon: '🎓' },
    { name: 'Quiz Master', description: 'Scored 90% or higher on a quiz.', icon: '🏆' },
    { name: '7-Day Streak', description: 'Learned for 7 consecutive days.', icon: '🔥' },
  ];
  for (const b of badgeDefs) {
    await prisma.badge.upsert({ where: { name: b.name }, update: {}, create: b });
  }

  const existingCourses = await prisma.course.count();
  if (existingCourses > 0) {
    console.log('Courses already seeded. Skipping duplicate creation.');
    return;
  }

  const coursesData = [
    {
      title: 'Foundations of Machine Learning',
      description: 'Learn supervised learning, gradient descent, evaluation metrics, and practical model building with grounded AI tutor explanations.',
      category: 'AI & Data Science',
      difficulty: 'beginner' as const,
      status: 'approved' as const,
      rating: 4.9,
      modules: [
        {
          title: 'Module 1: Core ML Concepts',
          lectures: [
            {
              title: 'Supervised vs Unsupervised Learning',
              durationSeconds: 420,
              videoUrl: 'https://www.youtube.com/watch?v=ukzFI9rgwfU',
              transcript:
                'Supervised learning trains models on labeled examples where every input has a known target output. Common tasks include classification and regression. Unsupervised learning discovers hidden structure in unlabeled data using clustering or dimensionality reduction such as k-means and PCA. Always split data into training, validation, and test sets to avoid overfitting.',
            },
            {
              title: 'Gradient Descent Intuition',
              durationSeconds: 510,
              videoUrl: 'https://www.youtube.com/watch?v=IHZwWFHWa-w',
              transcript:
                'Gradient descent is an iterative optimization algorithm that minimizes a loss function by stepping in the opposite direction of the gradient. The learning rate controls step size: too large causes divergence, while too small makes convergence slow. Stochastic gradient descent updates weights using small mini-batches for faster training on large datasets.',
            },
          ],
          quiz: {
            title: 'Core ML Check-In',
            topic: 'Core ML Concepts',
            questions: [
              {
                questionText: 'Which learning type uses labeled input-output pairs?',
                options: [
                  { optionText: 'Supervised learning', isCorrect: true },
                  { optionText: 'Unsupervised clustering', isCorrect: false },
                  { optionText: 'Random initialization', isCorrect: false },
                  { optionText: 'Data shuffling', isCorrect: false },
                ],
              },
              {
                questionText: 'What happens when the learning rate in gradient descent is too large?',
                options: [
                  { optionText: 'Training can overshoot and diverge', isCorrect: true },
                  { optionText: 'The dataset automatically doubles', isCorrect: false },
                  { optionText: 'Loss becomes negative immediately', isCorrect: false },
                  { optionText: 'Labels are deleted', isCorrect: false },
                ],
              },
              {
                questionText: 'Which algorithm is commonly used for unsupervised clustering?',
                options: [
                  { optionText: 'K-Means', isCorrect: true },
                  { optionText: 'Linear Regression', isCorrect: false },
                  { optionText: 'Logistic Regression', isCorrect: false },
                  { optionText: 'Support Vector Classifier', isCorrect: false },
                ],
              },
              {
                questionText: 'Why should data be split into training, validation, and test sets?',
                options: [
                  { optionText: 'To evaluate generalization and avoid overfitting', isCorrect: true },
                  { optionText: 'To make the dataset smaller so training fails', isCorrect: false },
                  { optionText: 'To remove all input features', isCorrect: false },
                  { optionText: 'To replace the loss function', isCorrect: false },
                ],
              },
              {
                questionText: 'In gradient descent, which direction do weights move relative to the gradient?',
                options: [
                  { optionText: 'Opposite direction of the gradient', isCorrect: true },
                  { optionText: 'Same direction as the gradient', isCorrect: false },
                  { optionText: 'Random orthogonal direction', isCorrect: false },
                  { optionText: 'Weights never change', isCorrect: false },
                ],
              },
              {
                questionText: 'What is a typical example of a classification task?',
                options: [
                  { optionText: 'Predicting whether an email is spam or not', isCorrect: true },
                  { optionText: 'Grouping unlabeled customer logs', isCorrect: false },
                  { optionText: 'Compressing images with PCA', isCorrect: false },
                  { optionText: 'Shuffling CSV rows', isCorrect: false },
                ],
              },
              {
                questionText: 'What happens if the learning rate is extremely small?',
                options: [
                  { optionText: 'Convergence becomes very slow', isCorrect: true },
                  { optionText: 'Model skips training entirely', isCorrect: false },
                  { optionText: 'Overfitting becomes impossible', isCorrect: false },
                  { optionText: 'All weights reset to zero', isCorrect: false },
                ],
              },
              {
                questionText: 'Why does Stochastic Gradient Descent (SGD) use mini-batches?',
                options: [
                  { optionText: 'For faster iterative updates on large datasets', isCorrect: true },
                  { optionText: 'To avoid calculating any loss', isCorrect: false },
                  { optionText: 'To eliminate labels from supervised data', isCorrect: false },
                  { optionText: 'To guarantee zero test error', isCorrect: false },
                ],
              },
            ],
          },
        },
      ],
    },
    {
      title: 'Full-Stack Web Engineering with Next.js',
      description: 'Build responsive web applications using App Router, REST APIs, relational databases, and modern authentication patterns.',
      category: 'Web Development',
      difficulty: 'intermediate' as const,
      status: 'approved' as const,
      rating: 4.8,
      modules: [
        {
          title: 'Module 1: Architecture & Routing',
          lectures: [
            {
              title: 'Server vs Client Components',
              durationSeconds: 480,
              videoUrl: 'https://www.youtube.com/watch?v=mTz0GXj8NN0',
              transcript:
                'In Next.js App Router, components are Server Components by default, which keeps client JavaScript bundles smaller. Add the use client directive only when a component needs React state, browser APIs, or event handlers. Combining Server Components with interactive islands improves performance and maintainability.',
            },
            {
              title: 'Designing RESTful API Contracts',
              durationSeconds: 540,
              videoUrl: 'https://www.youtube.com/watch?v=lsMQRaeKNDk',
              transcript:
                'Clean REST APIs use predictable resource nouns, HTTP verbs like GET, POST, PUT, and DELETE, and consistent error envelopes containing a code and message. Always validate request payloads on the server with schemas such as Zod and enforce role-based access control middleware on protected routes.',
            },
          ],
          quiz: {
            title: 'Next.js Architecture Quiz',
            topic: 'Architecture & Routing',
            questions: [
              {
                questionText: 'When should you add "use client" to a Next.js App Router component?',
                options: [
                  { optionText: 'When it uses React hooks, state, or browser event handlers', isCorrect: true },
                  { optionText: 'On every single file automatically', isCorrect: false },
                  { optionText: 'Only inside CSS files', isCorrect: false },
                  { optionText: 'Never, even for interactive forms', isCorrect: false },
                ],
              },
              {
                questionText: 'By default, components inside the Next.js App Router are:',
                options: [
                  { optionText: 'Server Components', isCorrect: true },
                  { optionText: 'Client Components', isCorrect: false },
                  { optionText: 'Web Workers', isCorrect: false },
                  { optionText: 'Static HTML comments', isCorrect: false },
                ],
              },
              {
                questionText: 'What is a primary benefit of keeping components as Server Components?',
                options: [
                  { optionText: 'Smaller JavaScript bundles sent to the browser', isCorrect: true },
                  { optionText: 'Direct access to window.localStorage', isCorrect: false },
                  { optionText: 'Automatic removal of all CSS', isCorrect: false },
                  { optionText: 'No server needed at runtime', isCorrect: false },
                ],
              },
              {
                questionText: 'Which HTTP verb is standard for creating a new resource in a REST API?',
                options: [
                  { optionText: 'POST', isCorrect: true },
                  { optionText: 'GET', isCorrect: false },
                  { optionText: 'HEAD', isCorrect: false },
                  { optionText: 'OPTIONS', isCorrect: false },
                ],
              },
              {
                questionText: 'Why should REST APIs validate incoming payloads with a schema like Zod?',
                options: [
                  { optionText: 'To reject malformed data and protect backend logic', isCorrect: true },
                  { optionText: 'To skip authentication checks', isCorrect: false },
                  { optionText: 'To convert JSON into images', isCorrect: false },
                  { optionText: 'To slow down client rendering', isCorrect: false },
                ],
              },
              {
                questionText: 'What should a consistent REST error envelope include?',
                options: [
                  { optionText: 'A structured error code and clear message', isCorrect: true },
                  { optionText: 'Raw database passwords', isCorrect: false },
                  { optionText: 'Only an empty HTTP 200 body', isCorrect: false },
                  { optionText: 'Full server source code', isCorrect: false },
                ],
              },
              {
                questionText: 'What enforces who can call protected instructor or admin routes?',
                options: [
                  { optionText: 'Role-Based Access Control (RBAC) middleware', isCorrect: true },
                  { optionText: 'Client-side CSS opacity', isCorrect: false },
                  { optionText: 'Browser dark mode', isCorrect: false },
                  { optionText: 'Changing the font family', isCorrect: false },
                ],
              },
              {
                questionText: 'Which HTTP method is typically used to remove a resource?',
                options: [
                  { optionText: 'DELETE', isCorrect: true },
                  { optionText: 'GET', isCorrect: false },
                  { optionText: 'TRACE', isCorrect: false },
                  { optionText: 'CONNECT', isCorrect: false },
                ],
              },
            ],
          },
        },
      ],
    },
    {
      title: 'Cloud Systems & RAG Pipelines',
      description: 'Understand containerization, caching with Redis, document chunking, retrieval augmented generation, and observability.',
      category: 'Cloud & AI Systems',
      difficulty: 'advanced' as const,
      status: 'approved' as const,
      rating: 4.8,
      modules: [
        {
          title: 'Module 1: Grounded AI Systems',
          lectures: [
            {
              title: 'Chunking & Citation Retrieval',
              durationSeconds: 600,
              videoUrl: 'https://www.youtube.com/watch?v=T-D1OfcDW1M',
              transcript:
                'Retrieval Augmented Generation grounds AI responses in verified course transcripts. Documents are split into overlapping chunks with metadata like lecture ID and timestamps. At query time, top relevant chunks are retrieved and passed to the answer generator so learners receive verifiable citations instead of hallucinations.',
            },
          ],
          quiz: {
            title: 'RAG Fundamentals Quiz',
            topic: 'Grounded AI Systems',
            questions: [
              {
                questionText: 'Why does RAG attach lecture IDs and timestamps to document chunks?',
                options: [
                  { optionText: 'To provide verifiable source citations in AI answers', isCorrect: true },
                  { optionText: 'To slow down database queries', isCorrect: false },
                  { optionText: 'To replace video playback completely', isCorrect: false },
                  { optionText: 'To hide lecture titles from students', isCorrect: false },
                ],
              },
              {
                questionText: 'What does the "R" in RAG stand for?',
                options: [
                  { optionText: 'Retrieval', isCorrect: true },
                  { optionText: 'Randomization', isCorrect: false },
                  { optionText: 'Replication', isCorrect: false },
                  { optionText: 'Rendering', isCorrect: false },
                ],
              },
              {
                questionText: 'Why are lecture transcripts split into smaller chunks before retrieval?',
                options: [
                  { optionText: 'So only the most relevant excerpts are passed to the model', isCorrect: true },
                  { optionText: 'To delete half of the course content', isCorrect: false },
                  { optionText: 'To avoid storing text in PostgreSQL', isCorrect: false },
                  { optionText: 'To increase hallucinations', isCorrect: false },
                ],
              },
              {
                questionText: 'What major LLM problem does grounding answers in course excerpts reduce?',
                options: [
                  { optionText: 'Hallucinations (unsupported made-up answers)', isCorrect: true },
                  { optionText: 'Browser scrollbars', isCorrect: false },
                  { optionText: 'CSS specificity', isCorrect: false },
                  { optionText: 'Static typing', isCorrect: false },
                ],
              },
              {
                questionText: 'Why is Redis commonly used in front of catalog and leaderboard endpoints?',
                options: [
                  { optionText: 'To cache frequent reads and reduce database latency', isCorrect: true },
                  { optionText: 'To replace relational foreign keys', isCorrect: false },
                  { optionText: 'To render React JSX on the GPU', isCorrect: false },
                  { optionText: 'To record video lectures', isCorrect: false },
                ],
              },
              {
                questionText: 'When a student asks a question, what happens right before answer generation?',
                options: [
                  { optionText: 'Top matching chunks are retrieved and added as context', isCorrect: true },
                  { optionText: 'The entire LLM is retrained from scratch', isCorrect: false },
                  { optionText: 'All user accounts are logged out', isCorrect: false },
                  { optionText: 'Course certificates are revoked', isCorrect: false },
                ],
              },
              {
                questionText: 'What is an advantage of updating a RAG knowledge base over retraining an LLM?',
                options: [
                  { optionText: 'New lectures become searchable immediately at low cost', isCorrect: true },
                  { optionText: 'It requires months of GPU clusters per sentence', isCorrect: false },
                  { optionText: 'It disables all API rate limits', isCorrect: false },
                  { optionText: 'It removes the need for transcripts', isCorrect: false },
                ],
              },
              {
                questionText: 'Why is a vector extension like pgvector useful in a RAG system?',
                options: [
                  { optionText: 'It supports semantic similarity search over embeddings inside Postgres', isCorrect: true },
                  { optionText: 'It automatically compresses MP4 videos', isCorrect: false },
                  { optionText: 'It replaces JWT signing keys', isCorrect: false },
                  { optionText: 'It hosts frontend static assets', isCorrect: false },
                ],
              },
            ],
          },
        },
      ],
    },
    {
      title: 'Prompt Engineering for Educators',
      description: 'Draft course pending admin approval — demonstrates the admin moderation & approval workflow.',
      category: 'AI & Data Science',
      difficulty: 'beginner' as const,
      status: 'pending' as const,
      rating: 4.6,
      modules: [
        {
          title: 'Module 1: Effective Prompts',
          lectures: [
            {
              title: 'Structuring Instructional Prompts',
              durationSeconds: 300,
              videoUrl: 'https://www.youtube.com/watch?v=aircAruvnKk',
              transcript:
                'Clear instructional prompts specify the learner level, target topic, desired format, and grounding constraints so AI assistants produce accurate study aids.',
            },
          ],
        },
      ],
    },
  ];

  const createdCourses = [];
  for (const c of coursesData) {
    const course = await prisma.course.create({
      data: {
        instructorId: instructor.id,
        title: c.title,
        description: c.description,
        category: c.category,
        difficulty: c.difficulty,
        status: c.status,
        rating: c.rating,
      },
    });
    createdCourses.push(course);

    for (let mi = 0; mi < c.modules.length; mi++) {
      const m = c.modules[mi];
      const mod = await prisma.module.create({
        data: { courseId: course.id, title: m.title, orderIndex: mi },
      });

      for (let li = 0; li < m.lectures.length; li++) {
        const l = m.lectures[li];
        const lecture = await prisma.lecture.create({
          data: {
            moduleId: mod.id,
            title: l.title,
            videoUrl: l.videoUrl,
            transcript: l.transcript,
            durationSeconds: l.durationSeconds,
            orderIndex: li,
          },
        });
        const chunks = chunkTranscript(l.transcript);
        if (chunks.length) {
          await prisma.documentChunk.createMany({
            data: chunks.map((ch) => ({
              courseId: course.id,
              lectureId: lecture.id,
              chunkText: ch.chunkText,
              timestampSeconds: ch.timestampSeconds,
            })),
          });
        }
      }

      if ('quiz' in m && m.quiz) {
        await prisma.quiz.create({
          data: {
            moduleId: mod.id,
            title: m.quiz.title,
            topic: m.quiz.topic,
            isAiGenerated: false,
            approved: true,
            questions: {
              create: m.quiz.questions.map((q, qi) => ({
                questionText: q.questionText,
                questionType: 'mcq',
                orderIndex: qi,
                options: { create: q.options },
              })),
            },
          },
        });
      }

      await prisma.flashcard.createMany({
        data: [
          { moduleId: mod.id, question: `What is the main focus of ${m.title}?`, answer: c.description },
          { moduleId: mod.id, question: `How does Vertex Learn AI help in ${c.title}?`, answer: 'It retrieves relevant transcript chunks and answers with lecture citations.' },
        ],
      });
    }

    await prisma.assignment.create({
      data: {
        courseId: course.id,
        title: `${c.title} — Reflection Assignment`,
        instructions: 'Submit a link to your short summary or mini-project covering the key concepts from Module 1.',
      },
    });
  }

  // Enroll demo student in first course
  await prisma.enrollment.create({
    data: { userId: student.id, courseId: createdCourses[0].id, progressPercent: 0 },
  });
  await prisma.streak.upsert({
    where: { userId: student.id },
    update: {},
    create: { userId: student.id, currentStreak: 3, longestStreak: 5 },
  });

  await prisma.discussionThread.create({
    data: {
      courseId: createdCourses[0].id,
      createdBy: student.id,
      title: 'Best intuition for choosing a learning rate?',
      posts: {
        create: [
          { userId: student.id, content: 'How do you usually pick a starting learning rate in gradient descent?' },
          { userId: instructor.id, content: 'Start around 0.01 or 0.001, plot the loss curve, and adjust if it oscillates or drops too slowly!' },
        ],
      },
    },
  });

  await prisma.announcement.create({
    data: {
      courseId: createdCourses[0].id,
      postedBy: instructor.id,
      content: 'Welcome to Foundations of Machine Learning! Try asking the AI Tutor about supervised learning or gradient descent inside the lesson viewer.',
    },
  });

  await prisma.notification.create({
    data: {
      userId: student.id,
      title: 'Welcome to Vertex Learn AI!',
      body: 'You are enrolled in Foundations of Machine Learning. Resume learning anytime from your dashboard.',
    },
  });

  console.log('Seed complete!');
  console.log('Demo accounts (password:', SEED_PASSWORD, ')');
  console.log('  Student:    student@vertex.test');
  console.log('  Instructor: instructor@vertex.test');
  console.log('  Admin:      admin@vertex.test');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
