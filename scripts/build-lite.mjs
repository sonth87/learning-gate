import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'lite-data');
const TMP_DIR = path.join(ROOT, '.tmp-lite-build');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data), 'utf8');
}

/**
 * Compile a TypeScript data entry using esbuild so we can import it cleanly in Node.
 */
async function loadTsModule(entryRelPath, outName) {
  ensureDir(TMP_DIR);
  const outFile = path.join(TMP_DIR, `${outName}.mjs`);
  await build({
    entryPoints: [path.join(ROOT, entryRelPath)],
    outfile: outFile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node18',
    alias: {
      '@': path.join(ROOT, 'src'),
    },
    logLevel: 'silent',
  });
  const mod = await import(`${pathToFileURL(outFile).href}?t=${Date.now()}`);
  return mod;
}

function normalizeQuizItem(q, idx) {
  const choices = Array.isArray(q.choices)
    ? q.choices.map((c) => (typeof c === 'string' ? c : c.text || String(c)))
    : Array.isArray(q.options)
      ? q.options.map((o) => o.text || String(o))
      : [];

  let answerIndex = 0;
  if (typeof q.answer === 'number') {
    answerIndex = q.answer;
  } else if (typeof q.correctOptionId === 'string' && Array.isArray(q.options)) {
    const found = q.options.findIndex((o) => o.id === q.correctOptionId);
    answerIndex = found >= 0 ? found : 0;
  }

  return {
    id: q.id || `q-${idx}`,
    q: q.q || q.question || '',
    code: q.code || q.codeSnippet || '',
    choices,
    answerIndex,
    explain: q.explain || q.overallExplanation || '',
  };
}

function normalizeCardItem(c, idx) {
  return {
    id: c.id || `c-${idx}`,
    front: c.front || c.q || c.frontQuestion || c.term || '',
    hint: c.hint || c.frontHint || '',
    back: c.back || c.a || c.backAnswer || c.answer || '',
    extra: c.extra || c.backAnalogy || c.explain || '',
    code: c.code || c.codeSnippet || '',
  };
}

function pythonLessonToMarkdown(lesson) {
  const parts = [];
  if (lesson.shortDescription) {
    parts.push(`> ${lesson.shortDescription}`);
  }
  if (Array.isArray(lesson.theoryParagraphs) && lesson.theoryParagraphs.length > 0) {
    parts.push('## Lý thuyết cốt lõi');
    for (const p of lesson.theoryParagraphs) {
      parts.push(p);
    }
  }
  if (lesson.analogy && lesson.analogy.title) {
    parts.push(`## Liên hệ trực quan: ${lesson.analogy.title}`);
    if (lesson.analogy.realWorldScenario) {
      parts.push(lesson.analogy.realWorldScenario);
    }
    if (Array.isArray(lesson.analogy.mappingPoints)) {
      for (const mp of lesson.analogy.mappingPoints) {
        parts.push(`- **${mp.realWorld}** → \`${mp.pythonEquivalent}\`: ${mp.explanation}`);
      }
    }
    if (lesson.analogy.mentalModelTip) {
      parts.push(`> [!TIP]\n> ${lesson.analogy.mentalModelTip}`);
    }
  }
  if (Array.isArray(lesson.codeExamples) && lesson.codeExamples.length > 0) {
    parts.push('## Ví dụ minh họa');
    for (const ex of lesson.codeExamples) {
      parts.push(`### ${ex.title}`);
      if (ex.description) parts.push(ex.description);
      if (ex.code) parts.push(`\`\`\`python\n${ex.code}\n\`\`\``);
      if (ex.output) parts.push(`**Output:**\n\`\`\`text\n${ex.output}\n\`\`\``);
    }
  }
  if (Array.isArray(lesson.commonIssues) && lesson.commonIssues.length > 0) {
    parts.push('## Lỗi thường gặp');
    for (const issue of lesson.commonIssues) {
      parts.push(`### ${issue.title}`);
      if (issue.symptom) parts.push(`- **Triệu chứng:** ${issue.symptom}`);
      if (issue.whyItHappens) parts.push(`- **Nguyên nhân:** ${issue.whyItHappens}`);
      if (issue.wrongCode) parts.push(`**Cách sai:**\n\`\`\`python\n${issue.wrongCode}\n\`\`\``);
      if (issue.rightCode) parts.push(`**Cách đúng:**\n\`\`\`python\n${issue.rightCode}\n\`\`\``);
      if (issue.fixExplanation) parts.push(issue.fixExplanation);
    }
  }
  if (Array.isArray(lesson.tipsAndBestPractices) && lesson.tipsAndBestPractices.length > 0) {
    parts.push('## Best Practices');
    for (const tip of lesson.tipsAndBestPractices) {
      parts.push(`- ${tip}`);
    }
  }
  return parts.join('\n\n');
}

const STAGE_TITLES = {
  'stage-1': 'Stage 1: Nền tảng & Cú pháp cốt lõi',
  'stage-2': 'Stage 2: Cấu trúc dữ liệu & Cơ chế lõi',
  'stage-3': 'Stage 3: Kỹ thuật lập trình & OOP',
  'stage-4': 'Stage 4: Web API & FastAPI',
  'stage-5': 'Stage 5: Concurrency & Async',
  'stage-6': 'Stage 6: Chuyên sâu & Hệ sinh thái',
  'stage-7': 'Stage 7: Production & Kiến trúc',
};

async function buildPythonCourse() {
  const [currMod, cardsMod, examsMod] = await Promise.all([
    loadTsModule('src/data/curriculum/index.ts', 'py-curr'),
    loadTsModule('src/data/flashcards/flashcardsData.ts', 'py-cards'),
    loadTsModule('src/data/exams/examsData.ts', 'py-exams'),
  ]);

  const lessons = currMod.ALL_LESSONS || [];
  const allCards = cardsMod.ALL_FLASHCARDS || [];
  const allExams = examsMod.ALL_EXAMS || [];

  const cardsByStage = {};
  for (const c of allCards) {
    const k = c.stageId || 'stage-1';
    if (!cardsByStage[k]) cardsByStage[k] = [];
    cardsByStage[k].push(normalizeCardItem(c, cardsByStage[k].length));
  }

  const quizByStage = {};
  for (const ex of allExams) {
    const k = ex.targetStage || 'stage-1';
    if (!quizByStage[k]) quizByStage[k] = [];
    for (const q of ex.questions || []) {
      quizByStage[k].push(normalizeQuizItem(q, quizByStage[k].length));
    }
  }

  const levels = {};
  const stageOrder = ['stage-1', 'stage-2', 'stage-3', 'stage-4', 'stage-5', 'stage-6', 'stage-7'];
  stageOrder.forEach((s, idx) => {
    levels[String(idx)] = STAGE_TITLES[s] || s;
  });

  const stageAttached = new Set();
  const modules = lessons.map((l, idx) => {
    const stageIdx = Math.max(0, stageOrder.indexOf(l.stageId));
    const attachExtras = !stageAttached.has(l.stageId);
    if (attachExtras) stageAttached.add(l.stageId);

    return {
      id: l.id || `py-${idx}`,
      level: stageIdx,
      order: l.order ?? idx,
      title: l.title,
      summary: l.shortDescription || '',
      tags: [l.level, l.stageId].filter(Boolean),
      lesson: pythonLessonToMarkdown(l),
      quiz: attachExtras ? (quizByStage[l.stageId] || []) : [],
      cards: attachExtras ? (cardsByStage[l.stageId] || []) : [],
    };
  });

  return {
    id: 'python',
    title: 'Python Mastery',
    subtitle: 'Từ Zero đến Production · FastAPI · Async',
    levels,
    modules,
  };
}

function buildJsonCourse(id, title, subtitle) {
  const filePath = path.join(ROOT, 'src', 'data', 'courses', id, 'curriculum.json');
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const modules = (raw.modules || []).map((m, idx) => ({
    id: m.id || `${id}-${idx}`,
    level: m.level ?? 0,
    order: m.order ?? idx,
    title: m.title || '',
    summary: m.summary || '',
    tags: Array.isArray(m.tags) ? m.tags : [],
    lesson: m.lesson || '',
    quiz: Array.isArray(m.quiz) ? m.quiz.map(normalizeQuizItem) : [],
    cards: Array.isArray(m.cards) ? m.cards.map(normalizeCardItem) : [],
  }));

  return {
    id,
    title,
    subtitle,
    levels: raw.levels || {},
    modules,
  };
}

async function buildGlossary() {
  const glossaryMod = await loadTsModule('src/data/glossary/index.ts', 'glossary');
  const terms = glossaryMod.ALL_GLOSSARY_TERMS || [];
  return terms.map((t) => ({
    id: t.id,
    term: t.term,
    category: t.category,
    summary: t.shortSummary || '',
    detail: t.detailedExplanation || '',
    syntax: t.syntaxExample || '',
    gotcha: t.commonGotcha || '',
  }));
}

async function main() {
  ensureDir(OUT_DIR);

  const courses = [
    await buildPythonCourse(),
    buildJsonCourse('redis', 'Redis Mastery', 'In-Memory · Event Loop · Streams · Cluster'),
    buildJsonCourse('kube', 'Docker & K8s Mastery', 'Containers · Pods · Scheduling · Production'),
    buildJsonCourse('cicd', 'CI/CD Architecture', 'Pipelines · GitOps · Supply Chain · Release'),
    buildJsonCourse('pmp', 'PMP Mastery', 'ECO 2026 · PMBOK 8 · Situational Mindset'),
    buildJsonCourse('sysdesign', 'System Design Mastery', 'Scalability · Distributed · Case Studies'),
  ];

  const manifest = {
    generatedAt: new Date().toISOString(),
    courses: [],
    glossaryCount: 0,
  };

  for (const course of courses) {
    writeJson(path.join(OUT_DIR, `course-${course.id}.json`), course);
    let quizCount = 0;
    let cardCount = 0;
    for (const m of course.modules) {
      quizCount += m.quiz.length;
      cardCount += m.cards.length;
    }
    manifest.courses.push({
      id: course.id,
      title: course.title,
      subtitle: course.subtitle,
      moduleCount: course.modules.length,
      quizCount,
      cardCount,
    });
  }

  const glossary = await buildGlossary();
  writeJson(path.join(OUT_DIR, 'glossary.json'), glossary);
  manifest.glossaryCount = glossary.length;

  writeJson(path.join(OUT_DIR, 'manifest.json'), manifest);
  fs.rmSync(TMP_DIR, { recursive: true, force: true });

  console.log('Lite data built successfully:');
  for (const c of manifest.courses) {
    console.log(`  - ${c.id}: ${c.moduleCount} modules, ${c.quizCount} quiz, ${c.cardCount} cards`);
  }
  console.log(`  - glossary: ${manifest.glossaryCount} terms`);
}

main().catch((err) => {
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  console.error(err);
  process.exit(1);
});
