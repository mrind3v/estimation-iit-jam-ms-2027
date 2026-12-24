import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Eye,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  MistakeEntry,
  Problem,
  ResponseValue,
  UserAttempt,
} from '../types/trainer';
import { formatScore, gradeProblem, hasAnswer } from '../utils/grading';
import { MathText } from './MathText';

interface QuestionCardProps {
  problem: Problem;
  response: ResponseValue | null;
  attempt: UserAttempt | undefined;
  mistake: MistakeEntry | undefined;
  negativeMarking: boolean;
  onChangeResponse: (val: ResponseValue) => void;
  onCheck: () => void;
  onClear: () => void;
  onOpenDrawer: () => void;
  onToggleFlag: () => void;
  hideCheck?: boolean;
  readOnly?: boolean;
}

export function QuestionCard({
  problem,
  response,
  attempt,
  mistake,
  negativeMarking,
  onChangeResponse,
  onCheck,
  onClear,
  onOpenDrawer,
  onToggleFlag,
  hideCheck = false,
  readOnly = false,
}: QuestionCardProps) {
  const selectedOptions = response?.kind === 'choice' ? response.options : [];
  const numericRaw = response?.kind === 'numeric' ? response.raw : '';
  const answered = hasAnswer(response);
  const graded = attempt && !hideCheck ? gradeProblem(problem, attempt.response) : null;
  const targetSet = new Set(problem.answer.options ?? []);

  const handleSingleSelect = (label: string) => {
    if (readOnly) return;
    onChangeResponse({ kind: 'choice', options: [label] });
  };

  const handleMultiToggle = (label: string) => {
    if (readOnly) return;
    const next = selectedOptions.includes(label)
      ? selectedOptions.filter((l) => l !== label)
      : [...selectedOptions, label].sort();
    onChangeResponse({ kind: 'choice', options: next });
  };

  const diffClass =
    problem.difficulty === 'Core'
      ? 'badge-core'
      : problem.difficulty === 'Exam-Standard'
        ? 'badge-std'
        : 'badge-trap';

  return (
    <article className="q-card" aria-labelledby={`q-heading-${problem.id}`}>
      <header className="q-header">
        <div className="q-title-row">
          <h2 id={`q-heading-${problem.id}`} className="q-number">
            {problem.id}
          </h2>
          <div className="badge-row">
            <span className="badge badge-pat">{problem.patternId}</span>
            <span className={`badge badge-fmt badge-${problem.format.toLowerCase()}`}>
              {problem.format}
            </span>
            <span className={`badge ${diffClass}`}>{problem.difficulty}</span>
            <span className="badge badge-muted">{problem.targetMinutes} min</span>
            <span className="badge badge-muted">{problem.styleTag}</span>
            {problem.isHybrid && (
              <span className="badge badge-hybrid">
                <Sparkles size={12} aria-hidden="true" /> Hybrid/Twist
              </span>
            )}
          </div>
        </div>
        <div className="q-marks">
          <span className="marks-pos">+{problem.marks} mark{problem.marks > 1 ? 's' : ''}</span>
          {problem.format === 'MCQ' ? (
            <span className="marks-neg">
              {negativeMarking ? `−${formatScore(problem.negativeMarks)}` : '0 neg (off)'}
            </span>
          ) : (
            <span className="marks-zero">0 neg</span>
          )}
        </div>
      </header>

      <div className="q-stem">
        <MathText text={problem.stem} />
      </div>

      {problem.format === 'MCQ' || problem.format === 'MSQ' ? (
        <fieldset className="opt-fieldset" disabled={readOnly}>
          <legend className="sr-only">
            {problem.format === 'MCQ'
              ? 'Select one correct option'
              : 'Select one or more correct options'}
          </legend>
          <p className="opt-hint">
            {problem.format === 'MCQ'
              ? 'Choose ONE option.'
              : 'Choose ALL correct options (no partial credit, no negative marking).'}
          </p>
          <div className="opt-list">
            {problem.options.map((opt) => {
              const checked = selectedOptions.includes(opt.label);
              let stateClass = '';
              if (graded) {
                if (targetSet.has(opt.label)) stateClass = 'opt-correct';
                else if (checked) stateClass = 'opt-wrong';
              } else if (checked) {
                stateClass = 'opt-selected';
              }
              return (
                <label
                  key={opt.label}
                  className={`opt-item ${stateClass}`}
                >
                  <input
                    type={problem.format === 'MCQ' ? 'radio' : 'checkbox'}
                    name={`opt-${problem.id}`}
                    value={opt.label}
                    checked={checked}
                    onChange={() =>
                      problem.format === 'MCQ'
                        ? handleSingleSelect(opt.label)
                        : handleMultiToggle(opt.label)
                    }
                  />
                  <span className="opt-label">({opt.label})</span>
                  <span className="opt-text">
                    <MathText text={opt.text} />
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : (
        <div className="nat-block">
          <label htmlFor={`nat-${problem.id}`} className="nat-label">
            Numerical Answer ({problem.answer.roundingRule ?? 'exact value'})
          </label>
          <div className="nat-row">
            <input
              id={`nat-${problem.id}`}
              type="text"
              inputMode="decimal"
              className="nat-input"
              placeholder="e.g. 1.60 or 27 or 3/4"
              value={numericRaw}
              disabled={readOnly}
              onChange={(e) =>
                onChangeResponse({ kind: 'numeric', raw: e.target.value })
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !hideCheck && answered && !readOnly) {
                  e.preventDefault();
                  onCheck();
                }
              }}
            />
            {problem.answer.roundingRule && (
              <span className="nat-hint">
                Rounding: {problem.answer.roundingRule}
              </span>
            )}
          </div>
        </div>
      )}

      {graded && (
        <div
          className={`feedback-banner ${graded.isCorrect ? 'fb-correct' : 'fb-wrong'}`}
          role="status"
          aria-live="polite"
        >
          {graded.isCorrect ? (
            <CheckCircle2 size={18} aria-hidden="true" />
          ) : (
            <XCircle size={18} aria-hidden="true" />
          )}
          <div>
            <strong>{graded.feedback}</strong>
            {!graded.isCorrect && (
              <span className="fb-sub">
                {' '}
                Auto-logged? Open the Solution Drawer to add your reflection note.
              </span>
            )}
          </div>
        </div>
      )}

      <footer className="q-actions">
        <div className="q-actions-left">
          {!hideCheck && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!answered}
              title="Submit / Check Answer (Enter)"
              onClick={onCheck}
            >
              Check Answer <kbd className="kbd">↵</kbd>
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!answered || readOnly}
            onClick={onClear}
          >
            <RotateCcw size={15} aria-hidden="true" /> Clear
          </button>
          <button
            type="button"
            className={`btn btn-secondary ${mistake && !mistake.resolved ? 'btn-flagged' : ''}`}
            title="Toggle Flag Mistake (F)"
            onClick={onToggleFlag}
          >
            <Bookmark size={15} aria-hidden="true" />
            {mistake && !mistake.resolved ? 'In Mistake Log' : 'Flag Mistake'}
            <kbd className="kbd">F</kbd>
          </button>
        </div>
        {!hideCheck && (
          <button
            type="button"
            className="btn btn-ghost"
            title="Toggle Solution & Trap Drawer (S)"
            onClick={onOpenDrawer}
          >
            <Eye size={15} aria-hidden="true" /> Solution &amp; Trap Drawer
            <kbd className="kbd">S</kbd>
          </button>
        )}
      </footer>

      {!hideCheck && mistake && !mistake.resolved && (
        <div className="inline-note-chip">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>
            Flagged in Mistake Log
            {mistake.note ? `: “${mistake.note}”` : ' — click Solution Drawer to record what tripped you up.'}
          </span>
        </div>
      )}
    </article>
  );
}
