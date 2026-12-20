# IIT JAM MS 2027 — Estimation Interactive Trainer

Interactive web application for **Section 9: Estimation** of the official **IIT JAM Mathematical Statistics (MS) 2027** syllabus, built around the verified 118-problem practice set (`Q1`–`Q118`, Modules A–E, Patterns `P01`–`P22`).

## Live Site
- **GitHub Pages:** https://mrind3v.github.io/estimation-iit-jam-ms-2027/

## Features
- **KaTeX math rendering** for problem stems, options, solutions, "Spot It Fast" cues, and trap notes.
- **All 3 JAM CBT formats:**
  - `MCQ` (single select, optional JAM negative marking `−1/3` for 1-mark and `−2/3` for 2-mark)
  - `MSQ` (multi-select checkboxes, exact-set match, zero partial credit / zero negative marking)
  - `NAT` (numeric/fraction input with exact rounding & tolerance validation)
- **Practice Filters & Weak-Pattern Queue:** Filter by module (`A`–`E`), pattern (`P01`–`P22`, flagging the 8 under-represented 2027 subtopics), format, difficulty, Hybrid/Twist only, status, and keyword search.
- **Timed CBT Mock Engine:** Presets for 15-Q Sprint, 30-Q Full Mock, Trap-Heavy Gauntlet, and Module A–E Sprints with live countdown, Mark for Review palette, and post-mock scorecard.
- **Solution & Revision Drawer:** Accessible slide-over modal (`<dialog>`) with verified answer key, fast exam-hall micro-solution, "Spot It Fast" cue, short-note reference, common mistake, and inline Mistake Log note editor.
- **Persistent Mistake Log & Analytics:** Stored in `localStorage` with JSON & CSV export, format/difficulty accuracy bars, and full 22-pattern mastery table.
- **Multi-unit ready schema:** Drop any additional unit JSON matching `UnitData` into `src/data/units/` and register it in `src/data/units/index.ts`.
- **Light / Dark / System theme toggle** with FOUC prevention.

## Local Development
```bash
pnpm install
pnpm run validate:data   # Schema, strict-2027 filter & KaTeX parse verification across all spans
pnpm run dev             # Local dev server
pnpm run build           # TypeScript check + production build
pnpm run deploy          # Build & force-push dist/ to gh-pages branch
```

## Adding Another Unit
1. Place `<unit>.json` matching `UnitData` (`src/types/trainer.ts`) inside `src/data/units/`.
2. Import it in `src/data/units/index.ts` and append it to `UNITS`.
The header automatically reveals a unit selector dropdown when `UNITS.length > 1`.
