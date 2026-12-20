import fs from 'node:fs';
import path from 'node:path';
import katex from 'katex';

const file = path.resolve('src/data/problems.json');
const raw = fs.readFileSync(file, 'utf8');
const data = JSON.parse(raw);

const errors = [];
let katexCount = 0;

function check(cond, msg) {
  if (!cond) errors.push(msg);
}

function validateMath(str, label) {
  if (typeof str !== 'string') return;
  let i = 0;
  while (i < str.length) {
    if (str[i] === '\\' && str[i + 1] === '$') {
      i += 2;
      continue;
    }
    if (str[i] === '$' && str[i + 1] === '$') {
      const end = str.indexOf('$$', i + 2);
      if (end === -1) {
        errors.push(`Unclosed $$ in ${label}`);
        return;
      }
      const tex = str.slice(i + 2, end);
      try {
        katex.renderToString(tex, { displayMode: true, throwOnError: true, strict: false });
        katexCount += 1;
      } catch (err) {
        errors.push(`KaTeX error in ${label}: ${err.message} | TEX: ${tex}`);
      }
      i = end + 2;
      continue;
    }
    if (str[i] === '$') {
      let end = i + 1;
      while (end < str.length) {
        if (str[end] === '\\' && str[end + 1] === '$') {
          end += 2;
          continue;
        }
        if (str[end] === '$') break;
        end += 1;
      }
      if (end >= str.length) {
        errors.push(`Unclosed $ in ${label}`);
        return;
      }
      const tex = str.slice(i + 1, end);
      try {
        katex.renderToString(tex, { displayMode: false, throwOnError: true, strict: false });
        katexCount += 1;
      } catch (err) {
        errors.push(`KaTeX error in ${label}: ${err.message} | TEX: ${tex}`);
      }
      i = end + 1;
      continue;
    }
    i += 1;
  }
}

const prohibited = /\b(bayesian|bayes estimator|posterior|prior distribution|minimax|admissible|bhattacharyya|multiple linear regression|likelihood ratio test|neyman[- ]pearson|ump test|gmm|minimum chi[- ]square)\b/i;

check(data.unitId === 'estimation', 'unitId must be estimation');
check(Array.isArray(data.problems) && data.problems.length === 118, `Expected 118 problems, got ${data.problems?.length}`);
check(Array.isArray(data.patterns) && data.patterns.length === 22, `Expected 22 patterns, got ${data.patterns?.length}`);

const patIds = new Set(data.patterns.map((p) => p.id));
function validateStringArray(arr, label, checkProhibited = false) {
  check(Array.isArray(arr) && arr.length > 0, `${label} must be a non-empty array`);
  if (!Array.isArray(arr)) return;
  arr.forEach((item, idx) => {
    check(typeof item === 'string' && item.trim().length > 0, `${label}[${idx}] must be a non-empty string`);
    validateMath(item, `${label}[${idx}]`);
    if (checkProhibited) {
      check(!prohibited.test(item), `${label}[${idx}] contains prohibited out-of-syllabus term`);
    }
  });
}

for (const pat of data.patterns) {
  validateMath(pat.title, `${pat.id}.title`);
  validateMath(pat.theorem, `${pat.id}.theorem`);
  validateMath(pat.spotItFast, `${pat.id}.spotItFast`);
  validateMath(pat.traps, `${pat.id}.traps`);
  check(typeof pat.archetypeOverview === 'string' && pat.archetypeOverview.trim().length > 0, `${pat.id}.archetypeOverview missing`);
  check(typeof pat.syllabusVsPyqNote === 'string' && pat.syllabusVsPyqNote.trim().length > 0, `${pat.id}.syllabusVsPyqNote missing`);
  validateMath(pat.archetypeOverview, `${pat.id}.archetypeOverview`);
  validateMath(pat.syllabusVsPyqNote, `${pat.id}.syllabusVsPyqNote`);
  validateStringArray(pat.theoremPoints, `${pat.id}.theoremPoints`);
  validateStringArray(pat.spotItFastPoints, `${pat.id}.spotItFastPoints`);
  validateStringArray(pat.trapPoints, `${pat.id}.trapPoints`);
}

for (const p of data.problems) {
  check(patIds.has(p.patternId), `${p.id} invalid patternId ${p.patternId}`);
  check(['MCQ', 'MSQ', 'NAT'].includes(p.format), `${p.id} invalid format`);
  check(['Core', 'Exam-Standard', 'Trap-Heavy'].includes(p.difficulty), `${p.id} invalid difficulty`);
  if (p.format === 'MCQ' || p.format === 'MSQ') {
    check(p.options.length === 4, `${p.id} must have 4 options`);
    check(Array.isArray(p.answer.options) && p.answer.options.length >= 1, `${p.id} missing answer options`);
    for (const o of p.options) {
      validateMath(o.text, `${p.id}.opt.${o.label}`);
      check(!prohibited.test(o.text), `${p.id}.opt.${o.label} contains prohibited out-of-syllabus term`);
    }
  } else {
    check(typeof p.answer.numericValue === 'number' && Number.isFinite(p.answer.numericValue), `${p.id} NAT numericValue missing`);
  }
  validateMath(p.stem, `${p.id}.stem`);
  validateMath(p.solution.explanation, `${p.id}.solution.explanation`);
  validateMath(p.solution.commonMistake, `${p.id}.solution.commonMistake`);
  check(typeof p.solution.shortcut === 'string' && p.solution.shortcut.trim().length > 0, `${p.id}.solution.shortcut missing`);
  validateMath(p.solution.shortcut, `${p.id}.solution.shortcut`);
  check(!prohibited.test(p.solution.shortcut), `${p.id}.solution.shortcut contains prohibited out-of-syllabus term`);
  validateStringArray(p.solution.fastSteps, `${p.id}.solution.fastSteps`, true);
  validateStringArray(p.solution.standardSteps, `${p.id}.solution.standardSteps`, true);
  validateStringArray(p.solution.otherApproaches, `${p.id}.solution.otherApproaches`, true);
  validateStringArray(p.solution.commonMistakes, `${p.id}.solution.commonMistakes`, true);
  validateStringArray(p.solution.spotItFastPoints, `${p.id}.solution.spotItFastPoints`, false);
  validateStringArray(p.solution.patternTrapPoints, `${p.id}.solution.patternTrapPoints`, false);
  check(!prohibited.test(p.stem), `${p.id}.stem contains prohibited out-of-syllabus term`);
}

if (errors.length > 0) {
  console.error(`VALIDATION FAILED (${errors.length} errors):`);
  for (const e of errors.slice(0, 30)) console.error('  -', e);
  process.exit(1);
}

console.log(`VALIDATED: ${data.problems.length} problems, ${data.patterns.length} patterns, ${katexCount} KaTeX spans, 0 schema errors, 0 KaTeX errors, 0 out-of-syllabus terms`);
