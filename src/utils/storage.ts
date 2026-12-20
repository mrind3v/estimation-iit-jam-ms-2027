import type {
  MistakeEntry,
  MockSessionRecord,
  Problem,
  TrainerSettings,
  UserAttempt,
} from '../types/trainer';

const KEYS = {
  attempts: 'jam-ms-2027-attempts-v1',
  mistakes: 'jam-ms-2027-mistakes-v1',
  mockHistory: 'jam-ms-2027-mock-history-v1',
  settings: 'jam-ms-2027-settings-v1',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

export function loadAttempts(): Record<string, UserAttempt> {
  return readJson<Record<string, UserAttempt>>(KEYS.attempts, {});
}

export function saveAttempts(attempts: Record<string, UserAttempt>): void {
  writeJson(KEYS.attempts, attempts);
}

export function loadMistakes(): Record<string, MistakeEntry> {
  return readJson<Record<string, MistakeEntry>>(KEYS.mistakes, {});
}

export function saveMistakes(mistakes: Record<string, MistakeEntry>): void {
  writeJson(KEYS.mistakes, mistakes);
}

export function loadMockHistory(): MockSessionRecord[] {
  return readJson<MockSessionRecord[]>(KEYS.mockHistory, []);
}

export function saveMockHistory(records: MockSessionRecord[]): void {
  writeJson(KEYS.mockHistory, records);
}

export function loadSettings(): TrainerSettings {
  return readJson<TrainerSettings>(KEYS.settings, {
    negativeMarking: true,
    autoLogMistakes: true,
  });
}

export function saveSettings(settings: TrainerSettings): void {
  writeJson(KEYS.settings, settings);
}

function triggerDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportMistakesJson(
  entries: MistakeEntry[],
  problemMap: Map<string, Problem>,
  unitId: string,
): void {
  const enriched = entries.map((e) => {
    const p = problemMap.get(e.problemId);
    return {
      ...e,
      answer: p?.answer.display ?? '',
      commonMistake: p?.solution.commonMistake ?? '',
      spotItFast: p?.solution.spotItFast ?? '',
    };
  });
  triggerDownload(
    `jam-ms-2027-${unitId}-mistake-log.json`,
    JSON.stringify(enriched, null, 2),
    'application/json;charset=utf-8',
  );
}

function csvCell(v: string): string {
  const s = v.replace(/\r?\n/g, ' ').replace(/"/g, '""');
  return `"${s}"`;
}

export function exportMistakesCsv(
  entries: MistakeEntry[],
  problemMap: Map<string, Problem>,
  unitId: string,
): void {
  const headers = [
    'Problem',
    'Pattern',
    'Format',
    'Difficulty',
    'Status',
    'Answer',
    'My Note',
    'Common Mistake',
    'Spot It Fast',
    'Logged At',
    'Updated At',
  ];
  const rows = entries.map((e) => {
    const p = problemMap.get(e.problemId);
    return [
      e.problemId,
      e.patternId,
      e.format,
      e.difficulty,
      e.resolved ? 'Resolved' : 'Unresolved',
      p?.answer.display ?? '',
      e.note,
      p?.solution.commonMistake ?? '',
      p?.solution.spotItFast ?? '',
      e.loggedAt,
      e.updatedAt,
    ]
      .map(csvCell)
      .join(',');
  });
  triggerDownload(
    `jam-ms-2027-${unitId}-mistake-log.csv`,
    [headers.map(csvCell).join(','), ...rows].join('\n'),
    'text/csv;charset=utf-8',
  );
}
