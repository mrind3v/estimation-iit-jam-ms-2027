import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, Filter, RotateCcw, Search } from 'lucide-react';
import type {
  FilterState,
  MistakeEntry,
  Problem,
  ResponseValue,
  UnitData,
  UserAttempt,
} from '../types/trainer';
import { attemptKey, hasAnswer } from '../utils/grading';
import { hasModifierKey, isEditableTarget } from '../utils/keyboard';
import { QuestionCard } from './QuestionCard';

interface PracticeViewProps {
  unit: UnitData;
  filters: FilterState;
  filteredProblems: Problem[];
  activeProblemId: string;
  drafts: Record<string, ResponseValue>;
  attempts: Record<string, UserAttempt>;
  mistakes: Record<string, MistakeEntry>;
  weakPatternIds: Set<string>;
  negativeMarking: boolean;
  onChangeFilters: (next: FilterState) => void;
  onSelectProblem: (id: string) => void;
  onChangeDraft: (problemId: string, val: ResponseValue) => void;
  onCheck: (problem: Problem) => void;
  onClear: (problemId: string) => void;
  onOpenDrawer: (problem: Problem) => void;
  onToggleDrawer: (problem: Problem) => void;
  drawerOpen: boolean;
  onToggleFlag: (problem: Problem) => void;
}

const DEFAULT_FILTERS: FilterState = {
  moduleId: 'all',
  patternId: 'all',
  format: 'all',
  difficulty: 'all',
  hybridOnly: false,
  status: 'all',
  search: '',
};

export function PracticeView({
  unit,
  filters,
  filteredProblems,
  activeProblemId,
  drafts,
  attempts,
  mistakes,
  weakPatternIds,
  negativeMarking,
  onChangeFilters,
  onSelectProblem,
  onChangeDraft,
  onCheck,
  onClear,
  onOpenDrawer,
  onToggleDrawer,
  drawerOpen,
  onToggleFlag,
}: PracticeViewProps) {
  const activeIdx = Math.max(
    0,
    filteredProblems.findIndex((p) => p.id === activeProblemId),
  );
  const activeProblem = filteredProblems[activeIdx] ?? null;

  useEffect(() => {
    if (!activeProblem) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (hasModifierKey(e) || isEditableTarget(e.target)) return;
      const key = e.key.toLowerCase();
      if (key === 'n') {
        if (activeIdx < filteredProblems.length - 1) {
          e.preventDefault();
          onSelectProblem(filteredProblems[activeIdx + 1].id);
        }
      } else if (key === 'p') {
        if (activeIdx > 0) {
          e.preventDefault();
          onSelectProblem(filteredProblems[activeIdx - 1].id);
        }
      } else if (key === 's') {
        e.preventDefault();
        onToggleDrawer(activeProblem);
      } else if (key === 'f') {
        e.preventDefault();
        onToggleFlag(activeProblem);
      } else if (e.key === 'Enter' && !e.shiftKey && !drawerOpen) {
        const tag = e.target instanceof HTMLElement ? e.target.tagName : '';
        if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return;
        if (hasAnswer(drafts[activeProblem.id])) {
          e.preventDefault();
          onCheck(activeProblem);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeProblem,
    activeIdx,
    filteredProblems,
    drafts,
    drawerOpen,
    onCheck,
    onSelectProblem,
    onToggleDrawer,
    onToggleFlag,
  ]);

  const set = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    onChangeFilters({ ...filters, [key]: value });
  };

  return (
    <div className="practice-layout">
      <aside className="filter-panel" aria-label="Practice filters">
        <div className="panel-head">
          <h3>
            <Filter size={16} aria-hidden="true" /> Filters
          </h3>
          <button
            type="button"
            className="btn-link"
            onClick={() => onChangeFilters(DEFAULT_FILTERS)}
          >
            <RotateCcw size={13} aria-hidden="true" /> Reset
          </button>
        </div>

        <label className="field-label" htmlFor="filter-search">
          Search
        </label>
        <div className="search-wrap">
          <Search size={14} aria-hidden="true" />
          <input
            id="filter-search"
            type="search"
            placeholder="Q#, keyword, Poisson, MLE..."
            value={filters.search}
            onChange={(e) => set('search', e.target.value)}
          />
        </div>

        <label className="field-label" htmlFor="filter-module">
          Module
        </label>
        <select
          id="filter-module"
          value={filters.moduleId}
          onChange={(e) => set('moduleId', e.target.value)}
        >
          <option value="all">All Modules (A–E · {unit.totalProblems})</option>
          {unit.modules.map((m) => (
            <option key={m.id} value={m.id}>
              Module {m.id} ({m.rangeLabel}) · {m.count}
            </option>
          ))}
        </select>

        <label className="field-label" htmlFor="filter-pattern">
          Pattern
        </label>
        <select
          id="filter-pattern"
          value={filters.patternId}
          onChange={(e) => set('patternId', e.target.value)}
        >
          <option value="all">All Patterns ({unit.totalPatterns})</option>
          {unit.patterns.map((p) => (
            <option key={p.id} value={p.id}>
              {p.id} {p.flaggedUnderRepresented ? '★ ' : ''}— {p.title.slice(0, 44)}
              {p.title.length > 44 ? '…' : ''}
            </option>
          ))}
        </select>

        <div className="grid-2-tight">
          <div>
            <label className="field-label" htmlFor="filter-format">
              Format
            </label>
            <select
              id="filter-format"
              value={filters.format}
              onChange={(e) => set('format', e.target.value)}
            >
              <option value="all">All</option>
              <option value="MCQ">MCQ</option>
              <option value="MSQ">MSQ</option>
              <option value="NAT">NAT</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="filter-diff">
              Difficulty
            </label>
            <select
              id="filter-diff"
              value={filters.difficulty}
              onChange={(e) => set('difficulty', e.target.value)}
            >
              <option value="all">All</option>
              <option value="Core">Core</option>
              <option value="Exam-Standard">Exam-Std</option>
              <option value="Trap-Heavy">Trap-Heavy</option>
            </select>
          </div>
        </div>

        <label className="field-label" htmlFor="filter-status">
          Status / Queue
        </label>
        <select
          id="filter-status"
          value={filters.status}
          onChange={(e) =>
            set('status', e.target.value as FilterState['status'])
          }
        >
          <option value="all">All Questions</option>
          <option value="unattempted">Unattempted</option>
          <option value="incorrect">Incorrect</option>
          <option value="correct">Correct</option>
          <option value="flagged">Flagged (Mistake Log)</option>
          <option value="weak">Weak-Pattern Queue ({weakPatternIds.size} patterns)</option>
        </select>

        <label className="checkbox-inline filter-hybrid">
          <input
            type="checkbox"
            checked={filters.hybridOnly}
            onChange={(e) => set('hybridOnly', e.target.checked)}
          />
          <span>Hybrid / Twist only</span>
        </label>

        <div className="nav-strip-wrap">
          <div className="nav-strip-head">
            <span>Question Palette</span>
            <strong>
              {filteredProblems.length} / {unit.totalProblems}
            </strong>
          </div>
          <div className="q-palette">
            {filteredProblems.map((p) => {
              const att = attempts[attemptKey(unit.unitId, p.id)];
              const m = mistakes[attemptKey(unit.unitId, p.id)];
              const cls = [
                'pal-btn',
                p.id === activeProblem?.id ? 'pal-active' : '',
                att?.isCorrect ? 'pal-correct' : att ? 'pal-wrong' : '',
                m && !m.resolved ? 'pal-flagged' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={p.id}
                  type="button"
                  className={cls}
                  title={`${p.id} · ${p.patternId} · ${p.format}`}
                  onClick={() => onSelectProblem(p.id)}
                >
                  {p.number}
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      <section className="practice-main">
        {activeProblem ? (
          <>
            <div className="practice-topbar">
              <span className="muted">
                Showing <strong>{activeIdx + 1}</strong> of{' '}
                <strong>{filteredProblems.length}</strong> ·{' '}
                {activeProblem.moduleTitle}
              </span>
              <div className="nav-btns">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={activeIdx <= 0}
                  title="Previous question (P)"
                  onClick={() => onSelectProblem(filteredProblems[activeIdx - 1].id)}
                >
                  <ChevronLeft size={15} aria-hidden="true" /> Prev <kbd className="kbd">P</kbd>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={activeIdx >= filteredProblems.length - 1}
                  title="Next question (N)"
                  onClick={() => onSelectProblem(filteredProblems[activeIdx + 1].id)}
                >
                  Next <kbd className="kbd">N</kbd> <ChevronRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
            <p className="shortcut-hint" aria-label="Keyboard shortcuts">
              Shortcuts: <kbd className="kbd">P</kbd> Prev ·{' '}
              <kbd className="kbd">N</kbd> Next ·{' '}
              <kbd className="kbd">Enter</kbd> Submit ·{' '}
              <kbd className="kbd">S</kbd> Solution ·{' '}
              <kbd className="kbd">F</kbd> Flag
            </p>

            <QuestionCard
              problem={activeProblem}
              response={drafts[activeProblem.id] ?? null}
              attempt={attempts[attemptKey(unit.unitId, activeProblem.id)]}
              mistake={mistakes[attemptKey(unit.unitId, activeProblem.id)]}
              negativeMarking={negativeMarking}
              onChangeResponse={(val) => onChangeDraft(activeProblem.id, val)}
              onCheck={() => onCheck(activeProblem)}
              onClear={() => onClear(activeProblem.id)}
              onOpenDrawer={() => onOpenDrawer(activeProblem)}
              onToggleFlag={() => onToggleFlag(activeProblem)}
            />
          </>
        ) : (
          <div className="empty-card">
            <h3>No matching questions</h3>
            <p>
              Try broadening your filters or clearing the search box. If you selected the
              Weak-Pattern Queue, answer some questions first so patterns with errors populate it.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onChangeFilters(DEFAULT_FILTERS)}
            >
              Show All {unit.totalProblems} Questions
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
