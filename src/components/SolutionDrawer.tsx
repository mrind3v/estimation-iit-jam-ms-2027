import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Lightbulb,
  X,
  Zap,
} from 'lucide-react';
import type { MistakeEntry, Problem } from '../types/trainer';
import { MathText } from './MathText';

interface SolutionDrawerProps {
  open: boolean;
  problem: Problem | null;
  mistake: MistakeEntry | undefined;
  onClose: () => void;
  onSaveNote: (problem: Problem, note: string, resolved: boolean) => void;
}

export function SolutionDrawer({
  open,
  problem,
  mistake,
  onClose,
  onSaveNote,
}: SolutionDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState('');
  const [resolved, setResolved] = useState(false);

  useEffect(() => {
    setNote(mistake?.note ?? '');
    setResolved(mistake?.resolved ?? false);
  }, [mistake, problem?.id]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && problem) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, problem]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [onClose]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
      onClose();
    }
  };

  if (!problem) return null;

  return (
    <dialog
      ref={dialogRef}
      className="drawer-dialog"
      aria-labelledby="drawer-title"
      onClick={handleBackdropClick}
    >
      <div ref={sheetRef} className="drawer-sheet">
        <header className="drawer-header">
          <div>
            <p className="drawer-eyebrow">
              {problem.patternId} · {problem.format} · {problem.difficulty} · {problem.solution.notesRef}
            </p>
            <h2 id="drawer-title" className="drawer-title">
              {problem.id} — Solution &amp; Revision Drawer
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close solution drawer"
            autoFocus
            onClick={onClose}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="drawer-body">
          <section className="drawer-card drawer-answer">
            <span className="drawer-label">Verified Answer Key</span>
            <p className="drawer-answer-val">
              <strong>
                {problem.format === 'NAT' ? problem.answer.display : `(${problem.answer.display})`}
              </strong>
              {problem.format === 'NAT' && problem.answer.rangeLabel && problem.answer.roundingRule !== 'exact integer' && (
                <span className="muted"> · Accepted range: {problem.answer.rangeLabel} ({problem.answer.roundingRule})</span>
              )}
              {problem.format === 'NAT' && problem.answer.roundingRule === 'exact integer' && (
                <span className="muted"> · Exact integer</span>
              )}
            </p>
          </section>

          <section className="drawer-card">
            <h3 className="drawer-section-title">
              <Zap size={16} aria-hidden="true" /> Fast Exam-Hall Micro-Solution
            </h3>
            <p className="drawer-text">
              <MathText text={problem.solution.explanation} />
            </p>
          </section>

          <section className="drawer-card drawer-mistake">
            <h3 className="drawer-section-title">
              <AlertTriangle size={16} aria-hidden="true" /> Common Mistake to Avoid
            </h3>
            <p className="drawer-text">
              <MathText text={problem.solution.commonMistake} />
            </p>
          </section>

          <section className="drawer-card drawer-cue">
            <h3 className="drawer-section-title">
              <Lightbulb size={16} aria-hidden="true" /> Spot It Fast Cue ({problem.patternId})
            </h3>
            <p className="drawer-text">
              <MathText text={problem.solution.spotItFast} />
            </p>
            <p className="drawer-subtrap">
              <strong>Pattern Traps:</strong> <MathText text={problem.solution.patternTrap} />
            </p>
          </section>

          <section className="drawer-card">
            <h3 className="drawer-section-title">
              <Bookmark size={16} aria-hidden="true" /> Persistent Mistake Log Entry
            </h3>
            <label htmlFor="mistake-note-input" className="field-label">
              Personal reflection / shortcut reminder
            </label>
            <textarea
              id="mistake-note-input"
              className="note-textarea"
              rows={3}
              placeholder="What trap caught you? Write a 1-line cue to never repeat it..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={resolved}
                onChange={(e) => setResolved(e.target.checked)}
              />
              <span>Mark this mistake as resolved</span>
            </label>
            <div className="drawer-save-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onSaveNote(problem, note.trim(), resolved);
                  onClose();
                }}
              >
                <CheckCircle2 size={15} aria-hidden="true" /> Save to Mistake Log
              </button>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Close
              </button>
            </div>
          </section>
        </div>
      </div>
    </dialog>
  );
}
