import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Play,
  Trophy,
  XCircle,
} from 'lucide-react';
import type {
  MistakeEntry,
  MockResultItem,
  MockSessionRecord,
  Problem,
  ResponseValue,
  UnitData,
} from '../types/trainer';
import {
  attemptKey,
  formatDuration,
  formatScore,
  gradeProblem,
  hasAnswer,
} from '../utils/grading';
import { hasModifierKey, isEditableTarget } from '../utils/keyboard';
import { QuestionCard } from './QuestionCard';

interface MockPreset {
  id: string;
  label: string;
  description: string | ((unit: UnitData) => string);
  durationMinutes: number | ((unit: UnitData) => number);
  highlight?: boolean;
  select: (problems: Problem[]) => Problem[];
}

function resolveDuration(preset: MockPreset, unit: UnitData): number {
  return typeof preset.durationMinutes === 'function'
    ? preset.durationMinutes(unit)
    : preset.durationMinutes;
}

function resolveDescription(preset: MockPreset, unit: UnitData): string {
  return typeof preset.description === 'function'
    ? preset.description(unit)
    : preset.description;
}

function deterministicPick(problems: Problem[], count: number): Problem[] {
  const step = problems.length / count;
  const picked: Problem[] = [];
  for (let i = 0; i < count; i++) {
    picked.push(problems[Math.min(problems.length - 1, Math.floor(i * step))]);
  }
  return picked;
}

const PRESETS: MockPreset[] = [
  {
    id: 'full-set',
    label: 'Full-Length Test (All Questions)',
    description: (u) =>
      `Complete ${u.title} problem set: all ${u.totalProblems} questions across all ${u.totalPatterns} patterns in one timed sitting.`,
    durationMinutes: (u) =>
      u.totalTargetMinutes || u.problems.reduce((sum, p) => sum + p.targetMinutes, 0),
    highlight: true,
    select: (ps) => [...ps],
  },
  {
    id: 'sprint-15',
    label: '15-Q CBT Sprint',
    description: 'Balanced cross-module drill mirroring MCQ/MSQ/NAT mix.',
    durationMinutes: 30,
    select: (ps) => deterministicPick(ps, Math.min(15, ps.length)),
  },
  {
    id: 'full-30',
    label: '30-Q Balanced CBT Mock',
    description: 'Balanced Estimation mock spanning all 22 patterns.',
    durationMinutes: 60,
    select: (ps) => deterministicPick(ps, Math.min(30, ps.length)),
  },
  {
    id: 'trap-gauntlet',
    label: 'Trap-Heavy Gauntlet',
    description: 'All Trap-Heavy edge-case problems for boundary & sign mastery.',
    durationMinutes: 45,
    select: (ps) => ps.filter((p) => p.difficulty === 'Trap-Heavy').slice(0, 22),
  },
  {
    id: 'mod-a',
    label: 'Module A Sprint (UBE, MSE, Consistency)',
    description: 'Q1–Q22 · Patterns P01–P04',
    durationMinutes: 42,
    select: (ps) => ps.filter((p) => p.moduleId === 'A'),
  },
  {
    id: 'mod-b',
    label: 'Module B Sprint (Suff, Comp, Ancillary)',
    description: 'Q23–Q43 · Patterns P05–P08',
    durationMinutes: 40,
    select: (ps) => ps.filter((p) => p.moduleId === 'B'),
  },
  {
    id: 'mod-c',
    label: 'Module C Sprint (CRLB, RB, UMVUE)',
    description: 'Q44–Q70 · Patterns P09–P13',
    durationMinutes: 54,
    select: (ps) => ps.filter((p) => p.moduleId === 'C'),
  },
  {
    id: 'mod-d',
    label: 'Module D Sprint (MoM, MLE, SLR)',
    description: 'Q71–Q97 · Patterns P14–P18',
    durationMinutes: 52,
    select: (ps) => ps.filter((p) => p.moduleId === 'D'),
  },
  {
    id: 'mod-e',
    label: 'Module E Sprint (Confidence Intervals)',
    description: 'Q98–Q118 · Patterns P19–P22',
    durationMinutes: 40,
    select: (ps) => ps.filter((p) => p.moduleId === 'E'),
  },
];

interface MockViewProps {
  unit: UnitData;
  mistakes: Record<string, MistakeEntry>;
  history: MockSessionRecord[];
  negativeMarking: boolean;
  onCompleteMock: (record: MockSessionRecord, problems: Problem[]) => void;
  onOpenDrawer: (problem: Problem) => void;
  onToggleFlag: (problem: Problem) => void;
}

export function MockView({
  unit,
  mistakes,
  history,
  negativeMarking,
  onCompleteMock,
  onOpenDrawer,
  onToggleFlag,
}: MockViewProps) {
  const [activePreset, setActivePreset] = useState<MockPreset | null>(null);
  const [sessionProblems, setSessionProblems] = useState<Problem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [responses, setResponses] = useState<Record<string, ResponseValue>>({});
  const [markedReview, setMarkedReview] = useState<Set<string>>(new Set());
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [lastRecord, setLastRecord] = useState<MockSessionRecord | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);

  const isRunning = activePreset !== null && sessionProblems.length > 0;

  const finishMock = () => {
    if (!activePreset) return;
    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    let scoreRaw = 0;
    let scoreWithNeg = 0;
    let maxScore = 0;
    const items: MockResultItem[] = [];

    for (const p of sessionProblems) {
      maxScore += p.marks;
      const resp = responses[p.id];
      if (!hasAnswer(resp)) {
        unattemptedCount += 1;
        items.push({
          problemId: p.id,
          patternId: p.patternId,
          format: p.format,
          status: 'unattempted',
          marksRaw: 0,
          marksWithNeg: 0,
          maxMarks: p.marks,
          response: null,
        });
        continue;
      }
      const g = gradeProblem(p, resp!);
      if (g.isCorrect) correctCount += 1;
      else incorrectCount += 1;
      scoreRaw += g.marksAwardedRaw;
      scoreWithNeg += g.marksAwardedWithNeg;
      items.push({
        problemId: p.id,
        patternId: p.patternId,
        format: p.format,
        status: g.isCorrect ? 'correct' : 'incorrect',
        marksRaw: g.marksAwardedRaw,
        marksWithNeg: g.marksAwardedWithNeg,
        maxMarks: p.marks,
        response: resp!,
      });
    }

    const record: MockSessionRecord = {
      id: `mock-${Date.now()}`,
      unitId: unit.unitId,
      presetName: activePreset.label,
      completedAt: new Date().toISOString(),
      durationSeconds,
      elapsedSeconds: Math.max(0, durationSeconds - secondsLeft),
      totalQuestions: sessionProblems.length,
      correctCount,
      incorrectCount,
      unattemptedCount,
      scoreRaw,
      scoreWithNeg,
      maxScore,
      items,
    };

    onCompleteMock(record, sessionProblems);
    setLastRecord(record);
    setActivePreset(null);
    setSessionProblems([]);
    setConfirmSubmit(false);
  };

  useEffect(() => {
    if (!isRunning) return;
    if (secondsLeft <= 0) {
      finishMock();
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, secondsLeft]);

  useEffect(() => {
    if (!isRunning) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (confirmSubmit) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setConfirmSubmit(false);
        }
        return;
      }
      if (hasModifierKey(e) || isEditableTarget(e.target)) return;
      const key = e.key.toLowerCase();
      if (key === 'n') {
        if (currentIdx < sessionProblems.length - 1) {
          e.preventDefault();
          setCurrentIdx((i) => Math.min(sessionProblems.length - 1, i + 1));
        }
      } else if (key === 'p') {
        if (currentIdx > 0) {
          e.preventDefault();
          setCurrentIdx((i) => Math.max(0, i - 1));
        }
      } else if (key === 'f') {
        e.preventDefault();
        onToggleFlag(sessionProblems[currentIdx]);
      } else if (key === 'r') {
        e.preventDefault();
        const pid = sessionProblems[currentIdx].id;
        setMarkedReview((prev) => {
          const next = new Set(prev);
          if (next.has(pid)) next.delete(pid);
          else next.add(pid);
          return next;
        });
      } else if (e.key === 'Enter' && e.shiftKey) {
        e.preventDefault();
        setConfirmSubmit(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRunning, confirmSubmit, currentIdx, sessionProblems, onToggleFlag]);

  const startPreset = (preset: MockPreset) => {
    const selected = preset.select(unit.problems);
    const totalSec = resolveDuration(preset, unit) * 60;
    setActivePreset(preset);
    setSessionProblems(selected);
    setCurrentIdx(0);
    setResponses({});
    setMarkedReview(new Set());
    setDurationSeconds(totalSec);
    setSecondsLeft(totalSec);
    setLastRecord(null);
    setConfirmSubmit(false);
  };

  const problemMap = useMemo(
    () => new Map(unit.problems.map((p) => [p.id, p])),
    [unit.problems],
  );

  const unitHistory = useMemo(
    () => history.filter((h) => h.unitId === unit.unitId),
    [history, unit.unitId],
  );

  // Active timed exam screen
  if (isRunning && activePreset) {
    const current = sessionProblems[currentIdx];
    const isLowTime = secondsLeft < 300;
    const isMarked = markedReview.has(current.id);
    const answeredCount = sessionProblems.filter((p) => hasAnswer(responses[p.id])).length;

    return (
      <div className="mock-running">
        <div className="mock-bar">
          <div>
            <strong>{activePreset.label}</strong>
            <span className="muted">
              {' '}
              · {answeredCount}/{sessionProblems.length} answered
            </span>
          </div>
          <div className={`timer-pill ${isLowTime ? 'timer-low' : ''}`} role="timer">
            <Clock size={16} aria-hidden="true" />
            <span>{formatDuration(secondsLeft)}</span>
          </div>
          <div className="mock-bar-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              title="Toggle Mark for Review (R)"
              onClick={() => {
                setMarkedReview((prev) => {
                  const next = new Set(prev);
                  if (next.has(current.id)) next.delete(current.id);
                  else next.add(current.id);
                  return next;
                });
              }}
            >
              <Flag size={14} aria-hidden="true" />
              {isMarked ? 'Unmark Review' : 'Mark for Review'}
              <kbd className="kbd">R</kbd>
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              title="Submit Mock (Shift+Enter)"
              onClick={() => setConfirmSubmit(true)}
            >
              Submit Mock <kbd className="kbd">Shift+↵</kbd>
            </button>
          </div>
        </div>

        {confirmSubmit && (
          <div className="confirm-strip" role="alert">
            <span>
              Submit now? You have answered {answeredCount} of {sessionProblems.length} questions.
            </span>
            <div className="nav-btns">
              <button type="button" className="btn btn-danger btn-sm" onClick={finishMock}>
                Yes, Submit
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setConfirmSubmit(false)}
              >
                Keep Working
              </button>
            </div>
          </div>
        )}

        <div className="mock-grid">
          <aside className="mock-palette-panel" aria-label="Mock question palette">
            <h3>CBT Palette</h3>
            <div className="q-palette">
              {sessionProblems.map((p, idx) => {
                const ans = hasAnswer(responses[p.id]);
                const rev = markedReview.has(p.id);
                const cls = [
                  'pal-btn',
                  idx === currentIdx ? 'pal-active' : '',
                  rev ? 'pal-review' : ans ? 'pal-answered' : '',
                ]
                  .filter(Boolean)
                  .join(' ');
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={cls}
                    onClick={() => setCurrentIdx(idx)}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <div className="palette-legend">
              <span><i className="leg-dot leg-ans" /> Answered</span>
              <span><i className="leg-dot leg-rev" /> Review</span>
              <span><i className="leg-dot" /> Unanswered</span>
            </div>
          </aside>

          <div>
            <div className="practice-topbar">
              <span className="muted">
                Mock Question <strong>{currentIdx + 1}</strong> of{' '}
                <strong>{sessionProblems.length}</strong> ({current.id})
              </span>
              <div className="nav-btns">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={currentIdx <= 0}
                  title="Previous question (P)"
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                >
                  <ChevronLeft size={15} aria-hidden="true" /> Prev <kbd className="kbd">P</kbd>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={currentIdx >= sessionProblems.length - 1}
                  title="Next question (N)"
                  onClick={() =>
                    setCurrentIdx((i) => Math.min(sessionProblems.length - 1, i + 1))
                  }
                >
                  Next <kbd className="kbd">N</kbd> <ChevronRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
            <p className="shortcut-hint" aria-label="Keyboard shortcuts">
              Shortcuts: <kbd className="kbd">P</kbd> Prev ·{' '}
              <kbd className="kbd">N</kbd> Next ·{' '}
              <kbd className="kbd">F</kbd> Flag ·{' '}
              <kbd className="kbd">R</kbd> Review ·{' '}
              <kbd className="kbd">Shift+↵</kbd> Submit Mock
            </p>

            <QuestionCard
              problem={current}
              response={responses[current.id] ?? null}
              attempt={undefined}
              mistake={mistakes[attemptKey(unit.unitId, current.id)]}
              negativeMarking={negativeMarking}
              hideCheck
              onChangeResponse={(val) =>
                setResponses((prev) => ({ ...prev, [current.id]: val }))
              }
              onCheck={() => {}}
              onClear={() =>
                setResponses((prev) => {
                  const next = { ...prev };
                  delete next[current.id];
                  return next;
                })
              }
              onOpenDrawer={() => {}}
              onToggleFlag={() => onToggleFlag(current)}
            />
          </div>
        </div>
      </div>
    );
  }

  // Preset picker + scorecard
  return (
    <div className="mock-lobby">
      {lastRecord && (
        <section className="scorecard-card" aria-label="Mock scorecard">
          <div className="scorecard-head">
            <div>
              <p className="drawer-eyebrow">Completed · {formatDuration(lastRecord.elapsedSeconds)} elapsed</p>
              <h2>
                <Trophy size={20} aria-hidden="true" /> {lastRecord.presetName} — Scorecard
              </h2>
            </div>
            <div className="score-big">
              <strong>
                {formatScore(negativeMarking ? lastRecord.scoreWithNeg : lastRecord.scoreRaw)} / {lastRecord.maxScore}
              </strong>
              <span>
                {negativeMarking ? 'JAM Negative-Marked' : 'Raw Score'} (Raw: {formatScore(lastRecord.scoreRaw)}, Neg: {formatScore(lastRecord.scoreWithNeg)})
              </span>
            </div>
          </div>

          <div className="kpi-row">
            <div className="kpi-box kpi-ok">
              <span>Correct</span>
              <strong>{lastRecord.correctCount}</strong>
            </div>
            <div className="kpi-box kpi-bad">
              <span>Incorrect</span>
              <strong>{lastRecord.incorrectCount}</strong>
            </div>
            <div className="kpi-box">
              <span>Unattempted</span>
              <strong>{lastRecord.unattemptedCount}</strong>
            </div>
            <div className="kpi-box">
              <span>Accuracy (Attempted)</span>
              <strong>
                {lastRecord.correctCount + lastRecord.incorrectCount > 0
                  ? `${Math.round((lastRecord.correctCount / (lastRecord.correctCount + lastRecord.incorrectCount)) * 100)}%`
                  : '—'}
              </strong>
            </div>
          </div>

          <div className="review-list">
            {lastRecord.items.map((it) => {
              const p = problemMap.get(it.problemId);
              if (!p) return null;
              return (
                <div key={it.problemId} className={`review-row rev-${it.status}`}>
                  <div className="review-meta">
                    {it.status === 'correct' ? (
                      <CheckCircle2 size={16} aria-hidden="true" />
                    ) : it.status === 'incorrect' ? (
                      <XCircle size={16} aria-hidden="true" />
                    ) : (
                      <Clock size={16} aria-hidden="true" />
                    )}
                    <strong>{it.problemId}</strong>
                    <span className="badge badge-pat">{it.patternId}</span>
                    <span className="badge badge-muted">{it.format}</span>
                    <span className="muted">
                      {formatScore(negativeMarking ? it.marksWithNeg : it.marksRaw)} / {it.maxMarks}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onOpenDrawer(p)}
                  >
                    Open Solution
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <h2 className="section-heading">Timed CBT Mock Presets</h2>
        <p className="section-sub">
          Full exam-hall simulation: instant check and solution drawer are locked until submission. Results feed directly into your Analytics and Mistake Log.
        </p>
        <div className="preset-grid">
          {PRESETS.map((preset) => {
            const count = preset.select(unit.problems).length;
            const mins = resolveDuration(preset, unit);
            const desc = resolveDescription(preset, unit);
            return (
              <div
                key={preset.id}
                className={`preset-card ${preset.highlight ? 'preset-card-featured' : ''}`}
              >
                <div>
                  <div className="badge-row">
                    <h3>{preset.label}</h3>
                    {preset.highlight && <span className="badge badge-pat">All Qs</span>}
                  </div>
                  <p>{desc}</p>
                </div>
                <div className="preset-foot">
                  <span className="muted">
                    {count} Qs · {mins} min
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => startPreset(preset)}
                  >
                    <Play size={14} aria-hidden="true" /> Start Mock
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {unitHistory.length > 0 && (
        <section className="table-card">
          <h3>Recent Mock Attempts ({unitHistory.length})</h3>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Preset</th>
                  <th>Completed</th>
                  <th>Correct / Wrong / Blank</th>
                  <th>Raw Score</th>
                  <th>JAM Neg-Marked</th>
                  <th>Elapsed</th>
                </tr>
              </thead>
              <tbody>
                {unitHistory.slice(0, 10).map((h) => (
                  <tr key={h.id}>
                    <td><strong>{h.presetName}</strong></td>
                    <td>{new Date(h.completedAt).toLocaleString()}</td>
                    <td>{h.correctCount} / {h.incorrectCount} / {h.unattemptedCount}</td>
                    <td>{formatScore(h.scoreRaw)} / {h.maxScore}</td>
                    <td><strong>{formatScore(h.scoreWithNeg)} / {h.maxScore}</strong></td>
                    <td>{formatDuration(h.elapsedSeconds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
