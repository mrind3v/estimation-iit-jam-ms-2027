import { useMemo, useState } from 'react';
import { ArrowRight, Ban, Search, Star } from 'lucide-react';
import type { UnitData } from '../types/trainer';
import { MathText } from './MathText';

interface AuditViewProps {
  unit: UnitData;
  onPracticePattern: (patternId: string) => void;
  onJumpToProblem: (problemId: string) => void;
}

export function AuditView({ unit, onPracticePattern, onJumpToProblem }: AuditViewProps) {
  const [search, setSearch] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const filteredPatterns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unit.patterns.filter((p) => {
      if (flaggedOnly && !p.flaggedUnderRepresented) return false;
      if (!q) return true;
      const hay = [
        p.id,
        p.title,
        p.archetypeOverview ?? '',
        p.syllabusVsPyqNote ?? '',
        p.spotItFast,
        p.theorem,
        p.traps,
        ...(p.theoremPoints ?? []),
        ...(p.spotItFastPoints ?? []),
        ...(p.trapPoints ?? []),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [unit.patterns, search, flaggedOnly]);

  const problemsByPattern = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const p of unit.problems) {
      const list = m.get(p.patternId);
      if (list) list.push(p.id);
      else m.set(p.patternId, [p.id]);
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
        {filteredPatterns.map((p) => {
          const qids = problemsByPattern.get(p.id) ?? [];
          return (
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
                  Practice ({qids.length}) <ArrowRight size={14} aria-hidden="true" />
                </button>
              </header>
              <div className="pat-body">
                {p.archetypeOverview && (
                  <p className="pat-overview">
                    <MathText text={p.archetypeOverview} />
                  </p>
                )}

                {p.syllabusVsPyqNote && (
                  <div className="audit-note-box">
                    <span className="audit-subhead">Syllabus vs. PYQ Coverage</span>
                    <p>
                      <MathText text={p.syllabusVsPyqNote} />
                    </p>
                  </div>
                )}

                <div className="audit-block">
                  <span className="audit-subhead">Core Theorems &amp; Shortcuts</span>
                  {p.theoremPoints && p.theoremPoints.length > 0 ? (
                    <ul className="readable-list">
                      {p.theoremPoints.map((item, i) => (
                        <li key={i} className="readable-item">
                          <div className="list-item-body">
                            <MathText text={item} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p><MathText text={p.theorem} /></p>
                  )}
                </div>

                <div className="audit-block pat-cue-block">
                  <span className="audit-subhead audit-subhead-cue">Spot It Fast Triggers</span>
                  {p.spotItFastPoints && p.spotItFastPoints.length > 0 ? (
                    <ul className="readable-list">
                      {p.spotItFastPoints.map((item, i) => (
                        <li key={i} className="readable-item">
                          <div className="list-item-body">
                            <MathText text={item} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="pat-cue"><MathText text={p.spotItFast} /></p>
                  )}
                </div>

                <div className="audit-block pat-trap-block">
                  <span className="audit-subhead audit-subhead-trap">Trap Breakdown</span>
                  {p.trapPoints && p.trapPoints.length > 0 ? (
                    <ul className="readable-list">
                      {p.trapPoints.map((item, i) => (
                        <li key={i} className="readable-item">
                          <div className="list-item-body">
                            <MathText text={item} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="pat-trap"><MathText text={p.traps} /></p>
                  )}
                </div>

                <div className="audit-links">
                  <p className="muted pat-pyqs">
                    <strong>Audited PYQs ({p.pyqCount}):</strong>{' '}
                    {p.pyqRefs.length > 0 ? p.pyqRefs.join(', ') : '0 direct PYQs (flagged)'}
                  </p>
                  {qids.length > 0 && (
                    <div className="q-chip-row" aria-label={`Questions for ${p.id}`}>
                      <span className="q-chip-label">Jump to:</span>
                      {qids.map((qid) => (
                        <button
                          key={qid}
                          type="button"
                          className="q-chip"
                          onClick={() => onJumpToProblem(qid)}
                        >
                          {qid}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {unit.flaggedClauses && unit.flaggedClauses.length > 0 && (
        <section className="table-card">
          <h3>
            <Star size={16} aria-hidden="true" /> Flagged Under-Represented 2027 Syllabus Clauses
          </h3>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Syllabus Clause</th>
                  <th>Source</th>
                  <th>PYQ Coverage</th>
                  <th>Why Testable / Risk</th>
                  <th>Problem-Set Coverage</th>
                </tr>
              </thead>
              <tbody>
                {unit.flaggedClauses.map((fc) => (
                  <tr key={fc.clause}>
                    <td><strong><MathText text={fc.clause} /></strong></td>
                    <td><MathText text={fc.source} /></td>
                    <td><MathText text={fc.pyqCoverage} /></td>
                    <td><MathText text={fc.riskReason} /></td>
                    <td><MathText text={fc.step2Coverage} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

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
