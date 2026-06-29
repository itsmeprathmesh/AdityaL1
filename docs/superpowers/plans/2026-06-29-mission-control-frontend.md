# Mission Control Frontend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a Next.js mission-control frontend that consumes existing SuryaWatch AI outputs without changing backend logic.

**Architecture:** Add a self-contained `frontend/` Next.js App Router project. A server API route reads CSV/text files from the parent `outputs/` directory, normalizes telemetry through `lib/telemetry.ts`, and client components render the mission-control dashboard.

**Tech Stack:** Next.js, React, TypeScript, Tailwind CSS, Framer Motion, Three.js, Recharts, Lucide React, React Icons, Vitest.

---

### Task 1: Scaffold Frontend

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/tsconfig.json`
- Create: `frontend/next.config.mjs`
- Create: `frontend/tailwind.config.ts`
- Create: `frontend/postcss.config.mjs`
- Create: `frontend/app/layout.tsx`
- Create: `frontend/app/globals.css`

- [ ] Create the Next.js/Tailwind project files with scripts for `dev`, `build`, `lint`, `test`, and `typecheck`.
- [ ] Define design tokens for the approved space palette and glassmorphism shell.

### Task 2: Telemetry Data Layer

**Files:**
- Create: `frontend/lib/csv.ts`
- Create: `frontend/lib/telemetry.ts`
- Create: `frontend/lib/telemetry.test.ts`
- Create: `frontend/app/api/telemetry/route.ts`

- [ ] Write tests for parsing CSV rows, deriving latest telemetry, risk color, alert state, and empty-output behavior.
- [ ] Implement parser and telemetry normalization against existing output columns.
- [ ] Expose normalized telemetry through `/api/telemetry`.

### Task 3: Mission Control UI

**Files:**
- Create: `frontend/components/*`
- Create: `frontend/app/page.tsx`

- [ ] Implement hero, mission shell, metric cards, charts, prediction panel, solar visualization, alerts, Earth impact, timeline, and footer.
- [ ] Keep all UI data-driven from the telemetry API.
- [ ] Use professional empty states when outputs have no science rows.

### Task 4: Verification

**Commands:**
- `npm install`
- `npm run test`
- `npm run typecheck`
- `npm run build`
- `npm run dev`

- [ ] Install dependencies.
- [ ] Run test/type/build checks.
- [ ] Start the app locally and verify the dashboard renders.

