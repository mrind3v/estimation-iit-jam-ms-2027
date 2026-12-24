import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardList,
  Layers,
  Monitor,
  Moon,
  Sun,
  Timer,
} from 'lucide-react';
import { AnalyticsView } from './components/AnalyticsView';
import { AuditView } from './components/AuditView';
import { MistakeLogView } from './components/MistakeLogView';
import { MockView } from './components/MockView';
import { PracticeView } from './components/PracticeView';
import { SolutionDrawer } from './components/SolutionDrawer';
import { DEFAULT_UNIT_ID, getUnitById, UNITS } from './data/units';
import type {
  AppTab,
  FilterState,
  MistakeEntry,
  MockSessionRecord,
  Problem,
  ResponseValue,
  ThemePreference,
  TrainerSettings,
  UserAttempt,
} from './types/trainer';
import {
  attemptKey,
  computePatternStats,
  gradeProblem,
  hasAnswer,
} from './utils/grading';
import {
  loadAttempts,
  loadMistakes,
  loadMockHistory,
  loadSettings,
  saveAttempts,
  saveMistakes,
  saveMockHistory,
  saveSettings,
} from './utils/storage';
import {
  applyThemePreference,
  getResolvedSystemScheme,
  readStoredTheme,
  THEME_STORAGE_KEY,
} from './utils/theme';

const INITIAL_FILTERS: FilterState = {
  moduleId: 'all',
  patternId: 'all',
  format: 'all',
  difficulty: 'all',
  hybridOnly: false,
  status: 'all',
  search: '',
};

export default function App() {
  const [unitId, setUnitId] = useState<string>(DEFAULT_UNIT_ID);
  const unit = useMemo(() => getUnitById(unitId), [unitId]);

  const [activeTab, setActiveTab] = useState<AppTab>('practice');
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [activeProblemId, setActiveProblemId] = useState<string>(unit.problems[0]?.id ?? 'Q1');
  const [drafts, setDrafts] = useState<Record<string, ResponseValue>>({});
  const [attempts, setAttempts] = useState<Record<string, UserAttempt>>(() => loadAttempts());
  const [mistakes, setMistakes] = useState<Record<string, MistakeEntry>>(() => loadMistakes());
  const [mockHistory, setMockHistory] = useState<MockSessionRecord[]>(() => loadMockHistory());
  const [settings, setSettings] = useState<TrainerSettings>(() => loadSettings());
  const [drawerProblem, setDrawerProblem] = useState<Problem | null>(null);
  const [themePref, setThemePref] = useState<ThemePreference>(() => readStoredTheme());

  useEffect(() => {
    saveAttempts(attempts);
  }, [attempts]);

  useEffect(() => {
    saveMistakes(mistakes);
  }, [mistakes]);

  useEffect(() => {
    saveMockHistory(mockHistory);
  }, [mockHistory]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    applyThemePreference(themePref, true);
  }, [themePref]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        setThemePref(readStoredTheme());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const patternStats = useMemo(
    () => computePatternStats(unit.patterns, unit.problems, attempts, unit.unitId),
    [unit, attempts],
  );

  const weakPatternIds = useMemo(
    () => new Set(patternStats.filter((s) => s.isWeak).map((s) => s.pattern.id)),
    [patternStats],
  );

  const filteredProblems = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return unit.problems.filter((p) => {
      if (filters.moduleId !== 'all' && p.moduleId !== filters.moduleId) return false;
      if (filters.patternId !== 'all' && p.patternId !== filters.patternId) return false;
      if (filters.format !== 'all' && p.format !== filters.format) return false;
      if (filters.difficulty !== 'all' && p.difficulty !== filters.difficulty) return false;
      if (filters.hybridOnly && !p.isHybrid) return false;

      const key = attemptKey(unit.unitId, p.id);
      const att = attempts[key];
      const m = mistakes[key];
      if (filters.status === 'unattempted' && att) return false;
      if (filters.status === 'correct' && (!att || !att.isCorrect)) return false;
      if (filters.status === 'incorrect' && (!att || att.isCorrect)) return false;
      if (filters.status === 'flagged' && (!m || m.resolved)) return false;
      if (filters.status === 'weak' && !weakPatternIds.has(p.patternId)) return false;

      if (q) {
        const hay = `${p.id} ${p.patternId} ${p.stem} ${p.solution.spotItFast} ${p.solution.commonMistake}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [unit, filters, attempts, mistakes, weakPatternIds]);

  const handleCheck = (problem: Problem) => {
    const resp = drafts[problem.id];
    if (!hasAnswer(resp)) return;
    const g = gradeProblem(problem, resp);
    const key = attemptKey(unit.unitId, problem.id);
    const now = new Date().toISOString();

    setAttempts((prev) => ({
      ...prev,
      [key]: {
        key,
        unitId: unit.unitId,
        problemId: problem.id,
        patternId: problem.patternId,
        format: problem.format,
        response: resp,
        isCorrect: g.isCorrect,
        marksAwardedRaw: g.marksAwardedRaw,
        marksAwardedWithNeg: g.marksAwardedWithNeg,
        maxMarks: g.maxMarks,
        attemptedAt: now,
        attemptsCount: (prev[key]?.attemptsCount ?? 0) + 1,
      },
    }));

    if (!g.isCorrect && settings.autoLogMistakes) {
      setMistakes((prev) => {
        const existing = prev[key];
        return {
          ...prev,
          [key]: {
            key,
            unitId: unit.unitId,
            problemId: problem.id,
            patternId: problem.patternId,
            format: problem.format,
            difficulty: problem.difficulty,
            loggedAt: existing?.loggedAt ?? now,
            updatedAt: now,
            autoLogged: true,
            note: existing?.note ?? '',
            resolved: false,
          },
        };
      });
    }
  };

  const handleToggleFlag = (problem: Problem) => {
    const key = attemptKey(unit.unitId, problem.id);
    const now = new Date().toISOString();
    setMistakes((prev) => {
      const existing = prev[key];
      if (existing && !existing.resolved) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return {
        ...prev,
        [key]: {
          key,
          unitId: unit.unitId,
          problemId: problem.id,
          patternId: problem.patternId,
          format: problem.format,
          difficulty: problem.difficulty,
          loggedAt: existing?.loggedAt ?? now,
          updatedAt: now,
          autoLogged: false,
          note: existing?.note ?? '',
          resolved: false,
        },
      };
    });
  };

  const handleSaveMistakeNote = (problem: Problem, note: string, resolved: boolean) => {
    const key = attemptKey(unit.unitId, problem.id);
    const now = new Date().toISOString();
    setMistakes((prev) => {
      const existing = prev[key];
      return {
        ...prev,
        [key]: {
          key,
          unitId: unit.unitId,
          problemId: problem.id,
          patternId: problem.patternId,
          format: problem.format,
          difficulty: problem.difficulty,
          loggedAt: existing?.loggedAt ?? now,
          updatedAt: now,
          autoLogged: existing?.autoLogged ?? false,
          note,
          resolved,
        },
      };
    });
  };

  const handleCompleteMock = (record: MockSessionRecord, sessionProblems: Problem[]) => {
    setMockHistory((prev) => [record, ...prev]);
    const now = record.completedAt;
    const pMap = new Map(sessionProblems.map((p) => [p.id, p]));

    setAttempts((prev) => {
      const next = { ...prev };
      for (const it of record.items) {
        if (!it.response) continue;
        const key = attemptKey(unit.unitId, it.problemId);
        next[key] = {
          key,
          unitId: unit.unitId,
          problemId: it.problemId,
          patternId: it.patternId,
          format: it.format,
          response: it.response,
          isCorrect: it.status === 'correct',
          marksAwardedRaw: it.marksRaw,
          marksAwardedWithNeg: it.marksWithNeg,
          maxMarks: it.maxMarks,
          attemptedAt: now,
          attemptsCount: (prev[key]?.attemptsCount ?? 0) + 1,
        };
      }
      return next;
    });

    if (settings.autoLogMistakes) {
      setMistakes((prev) => {
        const next = { ...prev };
        for (const it of record.items) {
          if (it.status !== 'incorrect') continue;
          const p = pMap.get(it.problemId);
          if (!p) continue;
          const key = attemptKey(unit.unitId, p.id);
          const existing = prev[key];
          next[key] = {
            key,
            unitId: unit.unitId,
            problemId: p.id,
            patternId: p.patternId,
            format: p.format,
            difficulty: p.difficulty,
            loggedAt: existing?.loggedAt ?? now,
            updatedAt: now,
            autoLogged: true,
            note: existing?.note ?? '',
            resolved: false,
          };
        }
        return next;
      });
    }
  };

  const handlePracticePattern = (patternId: string) => {
    setFilters({ ...INITIAL_FILTERS, patternId });
    const first = unit.problems.find((p) => p.patternId === patternId);
    if (first) setActiveProblemId(first.id);
    setActiveTab('practice');
  };

  const handleLaunchWeakQueue = () => {
    setFilters({ ...INITIAL_FILTERS, status: 'weak' });
    const first = unit.problems.find((p) => weakPatternIds.has(p.patternId));
    if (first) setActiveProblemId(first.id);
    setActiveTab('practice');
  };

  const handleJumpToProblem = (problemId: string) => {
    setFilters(INITIAL_FILTERS);
    setActiveProblemId(problemId);
    setActiveTab('practice');
  };

  const handleSelectProblem = (problemId: string) => {
    setActiveProblemId(problemId);
    setDrawerProblem((prev) =>
      prev ? (unit.problems.find((p) => p.id === problemId) ?? prev) : null,
    );
  };

  const handleToggleDrawer = (problem: Problem) => {
    setDrawerProblem((prev) => (prev !== null ? null : problem));
  };

  const handleResetUnitProgress = () => {
    setAttempts((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(next)) {
        if (k.startsWith(`${unit.unitId}:`)) delete next[k];
      }
      return next;
    });
    setDrafts({});
  };

  const unresolvedMistakesCount = useMemo(
    () => Object.values(mistakes).filter((m) => m.unitId === unit.unitId && !m.resolved).length,
    [mistakes, unit.unitId],
  );

  const cycleTheme = () => {
    setThemePref((prev) =>
      prev === 'system' ? 'light' : prev === 'light' ? 'dark' : 'system',
    );
  };

  const themeIcon =
    themePref === 'light' ? (
      <Sun size={15} aria-hidden="true" />
    ) : themePref === 'dark' ? (
      <Moon size={15} aria-hidden="true" />
    ) : (
      <Monitor size={15} aria-hidden="true" />
    );

  const themeLabel =
    themePref === 'system'
      ? `Theme: System (${getResolvedSystemScheme()})`
      : `Theme: ${themePref === 'light' ? 'Light' : 'Dark'}`;

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="header-inner">
          <div className="brand-block">
            <span className="brand-kicker">IIT JAM MS 2027 · {unit.edition}</span>
            <div className="brand-row">
              <h1 className="brand-title">{unit.title} Trainer</h1>
              {UNITS.length > 1 && (
                <select
                  aria-label="Select unit"
                  className="unit-select"
                  value={unitId}
                  onChange={(e) => {
                    const nextUnit = getUnitById(e.target.value);
                    setUnitId(nextUnit.unitId);
                    setFilters(INITIAL_FILTERS);
                    setActiveProblemId(nextUnit.problems[0]?.id ?? 'Q1');
                  }}
                >
                  {UNITS.map((u) => (
                    <option key={u.unitId} value={u.unitId}>
                      {u.syllabusSection}
                    </option>
                  ))}
                </select>
              )}
              <span className="brand-meta">
                {unit.totalProblems} Qs · {unit.totalPatterns} Patterns
              </span>
            </div>
          </div>

          <div className="header-controls">
            <label className="neg-toggle" title="Apply JAM MS negative marking (−1/3 for 1m MCQ, −2/3 for 2m MCQ)">
              <input
                type="checkbox"
                checked={settings.negativeMarking}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, negativeMarking: e.target.checked }))
                }
              />
              <span>JAM Neg-Marking</span>
            </label>
            <button
              type="button"
              className="btn btn-secondary btn-sm theme-btn"
              onClick={cycleTheme}
              title="Cycle theme: System → Light → Dark"
              aria-label={themeLabel}
            >
              {themeIcon}
              <span className="theme-text">
                {themePref === 'system' ? 'System' : themePref === 'light' ? 'Light' : 'Dark'}
              </span>
            </button>
          </div>
        </div>

        <nav className="tab-nav" aria-label="Main sections">
          <div className="tab-nav-inner">
            <button
              type="button"
              className={`tab-btn ${activeTab === 'practice' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('practice')}
            >
              <Layers size={15} aria-hidden="true" /> Practice ({filteredProblems.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'mock' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('mock')}
            >
              <Timer size={15} aria-hidden="true" /> Timed Mock
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'audit' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('audit')}
            >
              <BookOpen size={15} aria-hidden="true" /> Pattern Audit
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'analytics' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('analytics')}
            >
              <BarChart3 size={15} aria-hidden="true" /> Analytics
              {weakPatternIds.size > 0 && (
                <span className="tab-pill">{weakPatternIds.size}</span>
              )}
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'mistakes' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('mistakes')}
            >
              <ClipboardList size={15} aria-hidden="true" /> Mistake Log
              {unresolvedMistakesCount > 0 && (
                <span className="tab-pill tab-pill-warn">{unresolvedMistakesCount}</span>
              )}
            </button>
          </div>
        </nav>
      </header>

      <main className="main-content">
        {activeTab === 'practice' && (
          <PracticeView
            unit={unit}
            filters={filters}
            filteredProblems={filteredProblems}
            activeProblemId={activeProblemId}
            drafts={drafts}
            attempts={attempts}
            mistakes={mistakes}
            weakPatternIds={weakPatternIds}
            negativeMarking={settings.negativeMarking}
            onChangeFilters={setFilters}
            onSelectProblem={handleSelectProblem}
            onChangeDraft={(pid, val) => setDrafts((prev) => ({ ...prev, [pid]: val }))}
            onCheck={handleCheck}
            onClear={(pid) => {
              setDrafts((prev) => {
                const next = { ...prev };
                delete next[pid];
                return next;
              });
            }}
            onOpenDrawer={(p) => setDrawerProblem(p)}
            onToggleDrawer={handleToggleDrawer}
            drawerOpen={drawerProblem !== null}
            onToggleFlag={handleToggleFlag}
          />
        )}

        {activeTab === 'mock' && (
          <MockView
            unit={unit}
            mistakes={mistakes}
            history={mockHistory}
            negativeMarking={settings.negativeMarking}
            onCompleteMock={handleCompleteMock}
            onOpenDrawer={(p) => setDrawerProblem(p)}
            onToggleFlag={handleToggleFlag}
          />
        )}

        {activeTab === 'audit' && (
          <AuditView
            unit={unit}
            onPracticePattern={handlePracticePattern}
            onJumpToProblem={handleJumpToProblem}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            unit={unit}
            attempts={attempts}
            patternStats={patternStats}
            negativeMarking={settings.negativeMarking}
            onLaunchWeakQueue={handleLaunchWeakQueue}
            onPracticePattern={handlePracticePattern}
            onResetUnitProgress={handleResetUnitProgress}
          />
        )}

        {activeTab === 'mistakes' && (
          <MistakeLogView
            unit={unit}
            mistakes={mistakes}
            onUpdateNote={(key, note) =>
              setMistakes((prev) =>
                prev[key]
                  ? { ...prev, [key]: { ...prev[key], note, updatedAt: new Date().toISOString() } }
                  : prev,
              )
            }
            onToggleResolved={(key) =>
              setMistakes((prev) =>
                prev[key]
                  ? {
                      ...prev,
                      [key]: {
                        ...prev[key],
                        resolved: !prev[key].resolved,
                        updatedAt: new Date().toISOString(),
                      },
                    }
                  : prev,
              )
            }
            onDelete={(key) =>
              setMistakes((prev) => {
                const next = { ...prev };
                delete next[key];
                return next;
              })
            }
            onJumpToProblem={handleJumpToProblem}
          />
        )}
      </main>

      <SolutionDrawer
        open={drawerProblem !== null}
        problem={drawerProblem}
        mistake={drawerProblem ? mistakes[attemptKey(unit.unitId, drawerProblem.id)] : undefined}
        onClose={() => setDrawerProblem(null)}
        onSaveNote={handleSaveMistakeNote}
      />
    </div>
  );
}
