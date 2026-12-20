import type {
  PatternMeta,
  PatternStats,
  Problem,
  ResponseValue,
  UserAttempt,
} from '../types/trainer';

export function attemptKey(unitId: string, problemId: string): string {
  return `${unitId}:${problemId}`;
}

export function hasAnswer(response: ResponseValue | null | undefined): boolean {
  if (!response) return false;
  if (response.kind === 'choice') return response.options.length > 0;
  return response.raw.trim().length > 0;
}

export function parseNumericInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return null;
  if (cleaned.includes('/')) {
    const parts = cleaned.split('/');
    if (parts.length === 2) {
      const num = Number(parts[0].trim());
      const den = Number(parts[1].trim());
      if (Number.isFinite(num) && Number.isFinite(den) && den !== 0) {
        return num / den;
      }
    }
    return null;
  }
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

export interface GradeResult {
  isCorrect: boolean;
  marksAwardedRaw: number;
  marksAwardedWithNeg: number;
  maxMarks: number;
  feedback: string;
}

export function gradeProblem(
  problem: Problem,
  response: ResponseValue,
): GradeResult {
  const maxMarks = problem.marks;

  if (problem.format === 'MCQ') {
    const selected = response.kind === 'choice' ? response.options : [];
    const target = problem.answer.options ?? [];
    const isCorrect = selected.length === 1 && target.length === 1 && selected[0] === target[0];
    return {
      isCorrect,
      marksAwardedRaw: isCorrect ? maxMarks : 0,
      marksAwardedWithNeg: isCorrect ? maxMarks : -problem.negativeMarks,
      maxMarks,
      feedback: isCorrect
        ? `Correct! +${maxMarks} mark${maxMarks > 1 ? 's' : ''}.`
        : `Incorrect. Correct answer: (${target.join(', ')}). JAM negative penalty: −${formatScore(problem.negativeMarks)}.`,
    };
  }

  if (problem.format === 'MSQ') {
    const selected = response.kind === 'choice' ? [...response.options].sort() : [];
    const target = [...(problem.answer.options ?? [])].sort();
    const isCorrect =
      selected.length === target.length &&
      selected.every((v, idx) => v === target[idx]);
    return {
      isCorrect,
      marksAwardedRaw: isCorrect ? maxMarks : 0,
      marksAwardedWithNeg: isCorrect ? maxMarks : 0,
      maxMarks,
      feedback: isCorrect
        ? `Exact match! +${maxMarks} marks.`
        : `Incorrect (no partial credit, no negative marking). Exact set: (${target.join(', ')}).`,
    };
  }

  // NAT
  const raw = response.kind === 'numeric' ? response.raw : '';
  const parsed = parseNumericInput(raw);
  if (parsed === null || problem.answer.numericValue === undefined) {
    return {
      isCorrect: false,
      marksAwardedRaw: 0,
      marksAwardedWithNeg: 0,
      maxMarks,
      feedback: 'Please enter a valid number (or fraction like 3/4).',
    };
  }

  const tol = problem.answer.tolerance ?? 1e-6;
  const isCorrect = Math.abs(parsed - problem.answer.numericValue) <= tol + 1e-12;
  const rangeNote =
    problem.answer.roundingRule === 'exact integer'
      ? `exact integer ${problem.answer.display}`
      : `${problem.answer.display} (accepted: ${problem.answer.rangeLabel})`;
  return {
    isCorrect,
    marksAwardedRaw: isCorrect ? maxMarks : 0,
    marksAwardedWithNeg: isCorrect ? maxMarks : 0,
    maxMarks,
    feedback: isCorrect
      ? `Correct! Your entry ${raw.trim()} matches ${rangeNote}.`
      : `Incorrect (no negative marking). Expected ${rangeNote}.`,
  };
}

export function formatScore(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

export function computePatternStats(
  patterns: PatternMeta[],
  problems: Problem[],
  attempts: Record<string, UserAttempt>,
  unitId: string,
): PatternStats[] {
  return patterns.map((pattern) => {
    const patProblems = problems.filter((p) => p.patternId === pattern.id);
    let attempted = 0;
    let correct = 0;
    let incorrect = 0;
    let scoreRaw = 0;
    let scoreWithNeg = 0;
    let maxAttemptedMarks = 0;

    for (const p of patProblems) {
      const att = attempts[attemptKey(unitId, p.id)];
      if (!att) continue;
      attempted += 1;
      scoreRaw += att.marksAwardedRaw;
      scoreWithNeg += att.marksAwardedWithNeg;
      maxAttemptedMarks += att.maxMarks;
      if (att.isCorrect) correct += 1;
      else incorrect += 1;
    }

    const accuracy = attempted > 0 ? (correct / attempted) * 100 : null;
    const isWeak = attempted > 0 && (incorrect >= 1 && (accuracy === null || accuracy < 70));

    return {
      pattern,
      total: patProblems.length,
      attempted,
      correct,
      incorrect,
      accuracy,
      scoreRaw,
      scoreWithNeg,
      maxAttemptedMarks,
      isWeak,
    };
  });
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}
