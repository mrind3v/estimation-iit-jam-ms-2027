import { AlertTriangle, ArrowRight, RotateCcw, Target } from 'lucide-react';
import type {
  PatternStats,
  UnitData,
  UserAttempt,
} from '../types/trainer';
import { attemptKey, formatScore } from '../utils/grading';

interface AnalyticsViewProps {
  unit: UnitData;
  attempts: Record<string, UserAttempt>;
  patternStats: PatternStats[];
  negativeMarking: boolean;
  onLaunchWeakQueue: () => void;
  onPracticePattern: (patternId: string) => void;
  onResetUnitProgress: () => void;
}

export function AnalyticsView({
  unit,
  attempts,
  patternStats,
  negativeMarking,
  onLaunchWeakQueue,
  onPracticePattern,
  onResetUnitProgress,
}: AnalyticsViewProps) {
  let attempted = 0;
  let correct = 0;
  let incorrect = 0;
  let rawScore = 0;
  let negScore = 0;
  let maxAttempted = 0;
  let totalPossible = 0;

  const byFormat: Record<string, { tot: number; att: number; ok: number }> = {
    MCQ: { tot: 0, att: 0, ok: 0 },
    MSQ: { tot: 0, att: 0, ok: 0 },
    NAT: { tot: 0, att: 0, ok: 0 },
  };
  const byDiff: Record<string, { tot: number; att: number; ok: number }> = {
    Core: { tot: 0, att: 0, ok: 0 },
    'Exam-Standard': { tot: 0, att: 0, ok: 0 },
    'Trap-Heavy': { tot: 0, att: 0, ok: 0 },
  };

  for (const p of unit.problems) {
    totalPossible += p.marks;
    byFormat[p.format].tot += 1;
    byDiff[p.difficulty].tot += 1;
    const att = attempts[attemptKey(unit.unitId, p.id)];
    if (!att) continue;
    attempted += 1;
    byFormat[p.format].att += 1;
    byDiff[p.difficulty].att += 1;
    rawScore += att.marksAwardedRaw;
    negScore += att.marksAwardedWithNeg;
    maxAttempted += att.maxMarks;
    if (att.isCorrect) {
      correct += 1;
      byFormat[p.format].ok += 1;
      byDiff[p.difficulty].ok += 1;
    } else {
      incorrect += 1;
    }
  }

  const weakPatterns = patternStats.filter((s) => s.isWeak);
  const overallAcc = attempted > 0 ? Math.round((correct / attempted) * 100) : null;

  return (
    <div className="analytics-view">
      <div className="audit-toolbar">
        <div>
          <h2 className="section-heading">Performance Analytics &amp; Weak-Pattern Queue</h2>
          <p className="section-sub">
            Tracks exact accuracy, raw vs. JAM negative-marked score, and mastery across all {unit.totalPatterns} patterns.
          </p>
        </div>
        <div className="nav-btns">
          <button
            type="button"
            className="btn btn-primary"
            disabled={weakPatterns.length === 0}
            onClick={onLaunchWeakQueue}
          >
            <Target size={15} aria-hidden="true" /> Weak-Pattern Queue ({weakPatterns.length})
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              if (window.confirm(`Reset all attempts for ${unit.title}? Your Mistake Log will be kept unless deleted separately.`)) {
                onResetUnitProgress();
              }
            }}
          >
            <RotateCcw size={15} aria-hidden="true" /> Reset Progress
          </button>
        </div>
      </div>

      <div className="kpi-row">
        <div className="kpi-box">
          <span>Attempted</span>
          <strong>
            {attempted} / {unit.totalProblems}
          </strong>
        </div>
        <div className="kpi-box kpi-ok">
          <span>Overall Accuracy</span>
          <strong>{overallAcc !== null ? `${overallAcc}%` : '—'}</strong>
        </div>
        <div className="kpi-box">
          <span>{negativeMarking ? 'JAM Neg-Marked' : 'Raw Score'}</span>
          <strong>
            {formatScore(negativeMarking ? negScore : rawScore)} / {maxAttempted || 0}
          </strong>
          <small className="muted">
            (Total bank: {totalPossible} m · {negativeMarking ? `Raw: ${formatScore(rawScore)}` : `Neg: ${formatScore(negScore)}`})
          </small>
        </div>
        <div className="kpi-box kpi-bad">
          <span>Weak Patterns</span>
          <strong>{weakPatterns.length}</strong>
          <small className="muted">&lt;70% accuracy &amp; ≥1 miss</small>
        </div>
      </div>

      <div className="split-2">
        <section className="table-card">
          <h3>Accuracy by Format</h3>
          <div className="bar-list">
            {Object.entries(byFormat).map(([fmt, d]) => {
              const pct = d.att > 0 ? Math.round((d.ok / d.att) * 100) : 0;
              return (
                <div key={fmt} className="bar-row">
                  <div className="bar-meta">
                    <strong>{fmt}</strong>
                    <span className="muted">
                      {d.ok}/{d.att} correct ({d.att}/{d.tot} tried) {d.att > 0 ? `· ${pct}%` : ''}
                    </span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="table-card">
          <h3>Accuracy by Difficulty</h3>
          <div className="bar-list">
            {Object.entries(byDiff).map(([diff, d]) => {
              const pct = d.att > 0 ? Math.round((d.ok / d.att) * 100) : 0;
              return (
                <div key={diff} className="bar-row">
                  <div className="bar-meta">
                    <strong>{diff}</strong>
                    <span className="muted">
                      {d.ok}/{d.att} correct ({d.att}/{d.tot} tried) {d.att > 0 ? `· ${pct}%` : ''}
                    </span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill bar-fill-alt" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="table-card">
        <h3>Pattern-by-Pattern Mastery ({unit.totalPatterns} Patterns)</h3>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Pattern</th>
                <th>Tried</th>
                <th>Correct / Wrong</th>
                <th>Accuracy</th>
                <th>Score ({negativeMarking ? 'Neg' : 'Raw'})</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {patternStats.map((s) => (
                <tr key={s.pattern.id} className={s.isWeak ? 'row-weak' : ''}>
                  <td>
                    <div className="pat-cell">
                      <strong>{s.pattern.id}</strong>
                      {s.isWeak && (
                        <span className="badge badge-trap">
                          <AlertTriangle size={11} aria-hidden="true" /> Weak
                        </span>
                      )}
                      {s.pattern.flaggedUnderRepresented && (
                        <span className="badge badge-hybrid">Flagged</span>
                      )}
                    </div>
                    <span className="muted small">{s.pattern.title}</span>
                  </td>
                  <td>
                    {s.attempted} / {s.total}
                  </td>
                  <td>
                    {s.correct} / {s.incorrect}
                  </td>
                  <td>
                    {s.accuracy !== null ? (
                      <strong>{Math.round(s.accuracy)}%</strong>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td>
                    {formatScore(negativeMarking ? s.scoreWithNeg : s.scoreRaw)} / {s.maxAttemptedMarks}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onPracticePattern(s.pattern.id)}
                    >
                      Drill <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {attempted > 0 && (
        <p className="muted small">
          Summary across attempted questions: {correct} correct, {incorrect} incorrect, {unit.totalProblems - attempted} unattempted.
        </p>
      )}
    </div>
  );
}
