import { useMemo, useState } from 'react';
import { ArrowRight, Ban, Search, Star } from 'lucide-react';
import type { UnitData } from '../types/trainer';
import { MathText } from './MathText';

interface AuditViewProps {
  unit: UnitData;
  onPracticePattern: (patternId: string) => void;
}

export function AuditView({ unit, onPracticePattern }: AuditViewProps) {
  const [search, setSearch] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const filteredPatterns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unit.patterns.filter((p) => {
      if (flaggedOnly && !p.flaggedUnderRepresented) return false;
      if (!q) return true;
      return (
        p.id.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.spotItFast.toLowerCase().includes(q) ||
        p.theorem.toLowerCase().includes(q) ||
        p.traps.toLowerCase().includes(q)
      );
    });
  }, [unit.patterns, search, flaggedOnly]);

  const countByPattern = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of unit.problems) {
      m.set(p.patternId, (m.get(p.patternId) ?? 0) + 1);
    }
    return m;
  }, [unit.problems]);

  return (
    <div className="audit-view">
      <div className="audit-toolbar">
        <div>
          <h2 className="section-heading">
            Step 1 — PYQ &amp; Syllabus Pattern Audit ({unit.syllabusSection})
          </h2>
          <p className="section-sub">
            {unit.totalPatterns} archetypes mapped to your short notes, “Spot It Fast” cues, and strict 2027 syllabus filter.
          </p>
        </div>
        <div className="audit-controls">
          <div className="search-wrap">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search pattern, cue, or trap..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <label className="checkbox-inline">
            <input
              type="checkbox"
              checked={flaggedOnly}
              onChange={(e) => setFlaggedOnly(e.target.checked)}
            />
            <span>Flagged under-represented only</span>
          </label>
        </div>
      </div>

      <div className="pattern-grid">
        {filteredPatterns.map((p) => (
          <article
            key={p.id}
            className={`pattern-card ${p.flaggedUnderRepresented ? 'pat-flagged' : ''}`}
          >
            <header className="pat-card-head">
              <div>
                <div className="badge-row">
                  <span className="badge badge-pat">{p.id}</span>
                  {p.flaggedUnderRepresented && (
                    <span className="badge badge-hybrid">
                      <Star size={11} aria-hidden="true" /> Under-represented
                    </span>
                  )}
                  <span className="badge badge-muted">{p.notesRef}</span>
                </div>
                <h3>{p.title}</h3>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onPracticePattern(p.id)}
              >
                Practice ({countByPattern.get(p.id) ?? 0}) <ArrowRight size={14} aria-hidden="true" />
              </button>
            </header>
            <div className="pat-body">
              <p>
                <strong>Core Theorem / Shortcut:</strong> <MathText text={p.theorem} />
              </p>
              <p className="pat-cue">
                <strong>Spot It Fast:</strong> <MathText text={p.spotItFast} />
              </p>
              <p className="pat-trap">
                <strong>Primary Trap(s):</strong> <MathText text={p.traps} />
              </p>
              <p className="muted pat-pyqs">
                <strong>Audited PYQs ({p.pyqCount}):</strong>{' '}
                {p.pyqRefs.length > 0 ? p.pyqRefs.join(', ') : '0 direct PYQs (flagged)'}
              </p>
            </div>
          </article>
        ))}
      </div>

      {unit.keyCorrections && unit.keyCorrections.length > 0 && (
        <section className="table-card">
          <h3>PYQ Answer-Key &amp; Data-Quality Corrections</h3>
          <div className="correction-list">
            {unit.keyCorrections.map((c) => (
              <div key={c.ref} className="correction-item">
                <strong>{c.ref}:</strong> <MathText text={c.detail} />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="table-card">
        <h3>
          <Ban size={16} aria-hidden="true" /> Strictly Excluded Topics (Outside JAM MS 2027 {unit.syllabusSection})
        </h3>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Excluded Topic</th>
                <th>Where It Appeared</th>
                <th>Why Excluded Under Strict JAM MS 2027</th>
              </tr>
            </thead>
            <tbody>
              {unit.excludedTopics.map((ex) => (
                <tr key={ex.topic}>
                  <td><strong><MathText text={ex.topic} /></strong></td>
                  <td><MathText text={ex.source} /></td>
                  <td><MathText text={ex.reason} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
