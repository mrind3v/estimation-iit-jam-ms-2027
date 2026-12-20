import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Trash2,
} from 'lucide-react';
import type { MistakeEntry, UnitData } from '../types/trainer';
import { exportMistakesCsv, exportMistakesJson } from '../utils/storage';
import { MathText } from './MathText';

interface MistakeLogViewProps {
  unit: UnitData;
  mistakes: Record<string, MistakeEntry>;
  onUpdateNote: (key: string, note: string) => void;
  onToggleResolved: (key: string) => void;
  onDelete: (key: string) => void;
  onJumpToProblem: (problemId: string) => void;
}

export function MistakeLogView({
  unit,
  mistakes,
  onUpdateNote,
  onToggleResolved,
  onDelete,
  onJumpToProblem,
}: MistakeLogViewProps) {
  const [filter, setFilter] = useState<'all' | 'unresolved' | 'resolved'>('all');

  const problemMap = useMemo(
    () => new Map(unit.problems.map((p) => [p.id, p])),
    [unit.problems],
  );

  const entries = useMemo(() => {
    return Object.values(mistakes)
      .filter((e) => e.unitId === unit.unitId)
      .filter((e) => {
        if (filter === 'unresolved') return !e.resolved;
        if (filter === 'resolved') return e.resolved;
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [mistakes, unit.unitId, filter]);

  return (
    <div className="mistakes-view">
      <div className="audit-toolbar">
        <div>
          <h2 className="section-heading">Persistent Mistake Log</h2>
          <p className="section-sub">
            Saved automatically in your browser (<code>localStorage</code>). Add 1-line trap reflections and export for final-week revision.
          </p>
        </div>
        <div className="nav-btns">
          <select
            aria-label="Filter mistakes"
            value={filter}
            onChange={(e) => setFilter(e.target.value as 'all' | 'unresolved' | 'resolved')}
          >
            <option value="all">All ({entries.length})</option>
            <option value="unresolved">Unresolved</option>
            <option value="resolved">Resolved</option>
          </select>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={entries.length === 0}
            onClick={() => exportMistakesJson(entries, problemMap, unit.unitId)}
          >
            <Download size={14} aria-hidden="true" /> Export JSON
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={entries.length === 0}
            onClick={() => exportMistakesCsv(entries, problemMap, unit.unitId)}
          >
            <Download size={14} aria-hidden="true" /> Export CSV
          </button>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="empty-card">
          <h3>No mistake entries here yet</h3>
          <p>
            Incorrect answers are auto-logged (or click <strong>Flag Mistake</strong> on any question) so you can build a focused trap-revision log.
          </p>
        </div>
      ) : (
        <div className="mistake-list">
          {entries.map((entry) => {
            const p = problemMap.get(entry.problemId);
            return (
              <article
                key={entry.key}
                className={`mistake-card ${entry.resolved ? 'mistake-resolved' : ''}`}
              >
                <header className="mistake-head">
                  <div className="badge-row">
                    <strong>{entry.problemId}</strong>
                    <span className="badge badge-pat">{entry.patternId}</span>
                    <span className="badge badge-muted">{entry.format}</span>
                    <span className="badge badge-muted">{entry.difficulty}</span>
                    {entry.autoLogged && <span className="badge badge-muted">Auto-logged</span>}
                    {entry.resolved && (
                      <span className="badge badge-core">
                        <CheckCircle2 size={11} aria-hidden="true" /> Resolved
                      </span>
                    )}
                  </div>
                  <div className="nav-btns">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onJumpToProblem(entry.problemId)}
                    >
                      Open <ArrowRight size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onToggleResolved(entry.key)}
                    >
                      {entry.resolved ? 'Reopen' : 'Mark Resolved'}
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Delete ${entry.problemId} from mistake log`}
                      onClick={() => onDelete(entry.key)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </header>

                {p && (
                  <div className="mistake-trap">
                    <strong>Key traps:</strong>
                    {p.solution.commonMistakes && p.solution.commonMistakes.length > 0 ? (
                      <ul className="readable-list readable-compact">
                        {p.solution.commonMistakes.map((item, i) => (
                          <li key={i} className="readable-item">
                            <div className="list-item-body">
                              <MathText text={item} />
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span> <MathText text={p.solution.commonMistake} /></span>
                    )}
                  </div>
                )}

                <textarea
                  className="note-textarea"
                  rows={2}
                  aria-label={`Reflection note for ${entry.problemId}`}
                  placeholder="Write your personal takeaway..."
                  value={entry.note}
                  onChange={(e) => onUpdateNote(entry.key, e.target.value)}
                />
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
