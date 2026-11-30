import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import YAML from 'yaml';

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

function esc(s) {
  if (s === null || s === undefined) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toneClass(tone) {
  if (!tone) return 'tone-sky';
  if (['rose', 'red', 'amber', 'emerald', 'green', 'sky', 'cyan', 'violet'].includes(tone)) {
    return `tone-${tone}`;
  }
  return 'tone-sky';
}

function renderListItems(items) {
  if (!Array.isArray(items) || !items.length) return '';
  return (
    '<ul class="v-list">' +
    items
      .map((it) => {
        if (typeof it === 'string') return `<li>${esc(it)}</li>`;
        if (it && typeof it === 'object') {
          const label = it.title || it.label || it.name || '';
          const desc = it.desc || it.detail || it.description || it.text || '';
          return `<li>${label ? `<strong>${esc(label)}:</strong> ` : ''}${esc(desc)}</li>`;
        }
        return '';
      })
      .join('') +
    '</ul>'
  );
}

function renderVisualObject(v) {
  if (!v || typeof v !== 'object') return '';
  const kind = v.kind || 'card';
  const title = v.title || '';
  const subtitle = v.subtitle || '';
  const badge = v.badge || kind;

  let body = '';

  if (kind === 'illustration') {
    if (v.src) {
      body += `<div class="v-img-wrap"><img class="v-img" src="${esc(v.src)}" alt="${esc(v.alt || title)}" loading="lazy" /></div>`;
    }
    if (v.caption) {
      body += `<p class="v-caption">${esc(v.caption)}</p>`;
    }
    if (Array.isArray(v.callouts) && v.callouts.length) {
      body += '<div class="v-callouts">';
      for (const c of v.callouts) {
        body +=
          `<div class="v-callout ${toneClass(c.tone)}">` +
          `<span class="v-num">${esc(c.num || '•')}</span>` +
          `<div class="v-callout-text"><strong>${esc(c.label || '')}</strong>` +
          (c.desc ? `<div>${esc(c.desc)}</div>` : '') +
          `</div></div>`;
      }
      body += '</div>';
    }
  } else if (kind === 'compare' && (v.left || v.right)) {
    body += '<div class="v-cols">';
    for (const side of [v.left, v.right].filter(Boolean)) {
      body +=
        `<div class="v-col ${toneClass(side.tone)}">` +
        (side.badge ? `<div class="v-col-badge">${esc(side.badge)}</div>` : '') +
        (side.title ? `<div class="v-col-title">${esc(side.title)}</div>` : '') +
        (side.code ? `<pre class="v-code"><code>${esc(side.code)}</code></pre>` : '') +
        renderListItems(side.bullets || side.items) +
        `</div>`;
    }
    body += '</div>';
  } else if (kind === 'layers' && Array.isArray(v.columns)) {
    body += '<div class="v-cols">';
    for (const col of v.columns) {
      body +=
        `<div class="v-col ${toneClass(col.tone)}">` +
        (col.badge ? `<div class="v-col-badge">${esc(col.badge)}</div>` : '') +
        (col.title ? `<div class="v-col-title">${esc(col.title)}</div>` : '') +
        (Array.isArray(col.layers)
          ? col.layers
              .map(
                (ly) =>
                  `<div class="v-layer ${toneClass(ly.tone || col.tone)}">` +
                  `<strong>${esc(ly.label || '')}</strong>` +
                  (ly.detail ? `<div class="v-layer-detail">${esc(ly.detail)}</div>` : '') +
                  `</div>`
              )
              .join('')
          : '') +
        `</div>`;
    }
    body += '</div>';
  } else if (Array.isArray(v.items) || Array.isArray(v.steps) || Array.isArray(v.nodes)) {
    const arr = v.items || v.steps || v.nodes;
    body += '<div class="v-grid">';
    for (const it of arr) {
      if (typeof it === 'string') {
        body += `<div class="v-mini">${esc(it)}</div>`;
      } else if (it && typeof it === 'object') {
        body +=
          `<div class="v-mini ${toneClass(it.tone || it.highlightColor)}">` +
          (it.num || it.badge ? `<div class="v-col-badge">${esc(it.num || it.badge)}</div>` : '') +
          (it.title || it.label ? `<div class="v-col-title">${esc(it.title || it.label)}</div>` : '') +
          (it.desc || it.detail || it.subtitle || it.summary
            ? `<div class="v-layer-detail">${esc(it.desc || it.detail || it.subtitle || it.summary)}</div>`
            : '') +
          (it.code ? `<pre class="v-code"><code>${esc(it.code)}</code></pre>` : '') +
          renderListItems(it.bullets) +
          `</div>`;
      }
    }
    body += '</div>';
  } else {
    if (v.summary || v.desc || v.description || v.message) {
      body += `<p class="v-desc">${esc(v.summary || v.desc || v.description || v.message)}</p>`;
    }
    if (v.code) {
      body += `<pre class="v-code"><code>${esc(v.code)}</code></pre>`;
    }
    if (Array.isArray(v.bullets)) {
      body += renderListItems(v.bullets);
    }
    if (Array.isArray(v.points)) {
      body += renderListItems(v.points);
    }
    if (Array.isArray(v.sections)) {
      for (const sec of v.sections) {
        body +=
          `<div class="v-layer">` +
          (sec.title || sec.label ? `<strong>${esc(sec.title || sec.label)}</strong>` : '') +
          (sec.desc || sec.detail ? `<div class="v-layer-detail">${esc(sec.desc || sec.detail)}</div>` : '') +
          (sec.code ? `<pre class="v-code"><code>${esc(sec.code)}</code></pre>` : '') +
          renderListItems(sec.bullets || sec.items) +
          `</div>`;
      }
    }
  }

  return (
    `<!--VISUAL_START-->` +
    `<div class="v-card ${toneClass(v.tone)}">` +
    `<div class="v-head">` +
    (badge ? `<span class="v-badge">${esc(badge)}</span>` : '') +
    (title ? `<div class="v-title">${esc(title)}</div>` : '') +
    (subtitle ? `<div class="v-sub">${esc(subtitle)}</div>` : '') +
    `</div>` +
    body +
    `</div>` +
    `<!--VISUAL_END-->`
  );
}

function preprocessVisualBlocks(md) {
  if (!md) return '';
  return String(md).replace(/```visual\r?\n([\s\S]*?)```/g, (_, rawYaml) => {
    try {
      const parsed = YAML.parse(rawYaml);
      const rendered = renderVisualObject(parsed);
      if (rendered) return `\n\n${rendered}\n\n`;
    } catch {
      // Fallback if YAML has minor syntax quirks
    }
    return `\n\n\`\`\`yaml\n${rawYaml}\n\`\`\`\n\n`;
  });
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
  if (Array.isArray(lesson.diagrams) && lesson.diagrams.length > 0) {
    for (const d of lesson.diagrams) {
      parts.push(
        renderVisualObject({
          kind: d.type || 'diagram',
          badge: 'Sơ đồ',
          title: d.title,
          subtitle: d.subtitle,
          items: d.nodes || [],
        })
      );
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
    logo: '/logos/pymastery-logo.svg',
    accent: '#eab308',
    levels,
    modules,
  };
}

function buildJsonCourse(id, title, subtitle, logo, accent) {
  const filePath = path.join(ROOT, 'src', 'data', 'courses', id, 'curriculum.json');
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const modules = (raw.modules || []).map((m, idx) => ({
    id: m.id || `${id}-${idx}`,
    level: m.level ?? 0,
    order: m.order ?? idx,
    title: m.title || '',
    summary: m.summary || '',
    tags: Array.isArray(m.tags) ? m.tags : [],
    lesson: preprocessVisualBlocks(m.lesson || ''),
    quiz: Array.isArray(m.quiz) ? m.quiz.map(normalizeQuizItem) : [],
    cards: Array.isArray(m.cards) ? m.cards.map(normalizeCardItem) : [],
  }));

  return {
    id,
    title,
    subtitle,
    logo,
    accent,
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
    buildJsonCourse('redis', 'Redis Mastery', 'In-Memory · Event Loop · Streams · Cluster', '/logos/redismastery-logo.svg', '#f43f5e'),
    buildJsonCourse('kube', 'Docker & K8s Mastery', 'Containers · Pods · Scheduling · Production', '/logos/kubemastery-logo.svg', '#38bdf8'),
    buildJsonCourse('cicd', 'CI/CD Architecture', 'Pipelines · GitOps · Supply Chain · Release', '/logos/cicdmastery-logo.svg', '#a855f7'),
    buildJsonCourse('pmp', 'PMP Mastery', 'ECO 2026 · PMBOK 8 · Situational Mindset', '/logos/pmpmastery-logo.svg', '#f59e0b'),
    buildJsonCourse('sysdesign', 'System Design Mastery', 'Scalability · Distributed · Case Studies', '/logos/learning-gate-logo.svg', '#10b981'),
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
      logo: course.logo,
      accent: course.accent,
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
