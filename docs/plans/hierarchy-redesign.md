# Plan: course hierarchy, lesson notes and snip-to-notes workspace

Status: draft for review · Base branch: `fix/security-hardening` (see Phase 0)

## 1. What we're building

Today the app is organised around **papers → questions**: a PDF with numbered questions, a status per question, and notes/formulas attached to a question.

The new model is organised around **study structure**:

```
Course / Exam            B.Tech · CET
└─ Year                  Year 2
   └─ Semester           Sem 3
      └─ Subject         Data Structures
         ├─ Syllabus
         ├─ Resources    PDF library: PYQ papers, syllabus PDF, textbook, ...
         └─ Lessons      1. Arrays, 2. Linked lists, ...
```

Notes, diagrams and formulas can be written at four levels, and each level also has a **Total** view that compiles everything beneath it:

| Level | Own content | "Total" view shows |
|---|---|---|
| Lesson | lesson notes, diagrams, formulas | — |
| Semester | semester notes, formulas | semester + every subject's lessons in that semester |
| Year | year notes, formulas | year + both semesters + all lessons |
| Course/Exam | — | everything, in hierarchy order |

Decisions already made:

- Hierarchy is **Course/Exam → Year → Semester → Subject → Lesson** (real levels, each with its own page).
- PDFs live in a **subject resource library**; in a lesson you pick any of the subject's PDFs to show on the left.
- Progress is tracked by **lesson status**: Not started · In progress · Done · Revise.
- Existing papers / questions / notes / formulas are **dropped**, not migrated.

## 2. What gets removed

| Removed | Why |
|---|---|
| `questions` table, question numbers, the question strip and `QuestionPaletteModal` | no question entity any more |
| Question status buttons (solved / doubt / revision) | replaced by lesson status |
| Snip → "create question" flow, server-side question numbering | snip now inserts an image into notes |
| `papers` table, `/papers` list and workspace, Add Paper modal | replaced by subject resources and the hierarchy pages |
| Old `notes` and `formulas` tables (keyed to question/paper) | replaced by scoped notes and formulas |
| Revision cheat sheet modal | replaced by the "Total" views |
| Page-by-page PDF viewer (prev/next) | replaced by continuous vertical scroll |
| Starter-paper seeding | replaced by an optional sample course |

## 3. Data model

Every table carries `user_id` (denormalised from the root) so ownership checks stay a single indexed `WHERE id = $1 AND user_id = $2`, the same pattern `access.service.ts` uses today.

```
programs        id, user_id, course, exam, created_at, updated_at
                unique (user_id, course, exam)

years           id, program_id → programs (cascade), user_id, number, label
                unique (program_id, number)

semesters       id, year_id → years (cascade), user_id, number, label
                unique (year_id, number)

subjects        id, semester_id → semesters (cascade), user_id, name, code, position
                unique (semester_id, name)

lessons         id, subject_id → subjects (cascade), user_id, title, position,
                status  enum lesson_status ('not_started','in_progress','done','revise')

resources       id, subject_id → subjects (cascade), user_id, title,
                kind enum ('pyq','syllabus','textbook','other'), exam_year (nullable),
                has_file bool, page_count, created_at
                file id in Cloudinary is derived: resources/<id>.pdf (never stored from client input)

notes           id, user_id, kind enum ('notes','syllabus'),
                lesson_id / subject_id / semester_id / year_id  (nullable FKs, cascade)
                CHECK exactly one scope FK is set
                unique (scope, kind)  → one notes doc per scope and kind
                body_markdown, updated_at

formulas        id, user_id, lesson_id / semester_id / year_id (one set, CHECK),
                title, latex, description, position

assets          id, user_id, note_id → notes (cascade),
                source enum ('snip','upload'), resource_id (nullable), page, rect jsonb,
                width, height, created_at
                file id in Cloudinary: assets/<id>.png

rate_limits     unchanged
```

Notes:

- **Syllabus** is a `notes` row with `kind='syllabus'` scoped to the subject, so it gets the same editor, images and LaTeX as everything else.
- **Diagrams** are images in notes: snips from a PDF, or uploaded images. Both are `assets`.
- **"Total" views are computed, not stored.** One query walks the scope tree in order (year → semesters → subjects → lessons by `position`) and returns the notes and formulas in that order.
- Ordering uses an integer `position`, with a reorder endpoint that rewrites positions in one transaction.

## 4. Snip-to-notes flow

1. In a lesson, the left pane shows a subject resource PDF.
2. Turn on snip mode and drag a rectangle on any page.
3. The browser crops that region from the page canvas into a PNG.
4. `POST /api/v1/assets` (multipart: PNG, `noteScope`, `resourceId`, `page`, `rect`). The server:
   - checks ownership of the note scope and the resource
   - validates PNG magic bytes and a 5 MB limit
   - creates the notes doc if it doesn't exist yet
   - uploads to Cloudinary as an `authenticated` asset (no public URL)
   - inserts the `assets` row
5. The client inserts `![Snip · p.12](/api/v1/assets/<id>)` at the editor cursor and saves.
6. `GET /api/v1/assets/[id]` checks ownership and streams the image (same pattern as the current snip route).
7. Clicking a snip in notes can jump the PDF back to its page, using the stored `resource_id` and `page`.

Orphaned assets (image deleted from the markdown) are cleaned by a periodic job that deletes assets whose id no longer appears in their note's body.

## 5. Workspace layout

- **Resizable panes:** shadcn `resizable` (`react-resizable-panels`). PDF on the left, notes on the right, with a draggable handle. Sizes are remembered per user via `autoSaveId`. Minimum widths on both panes, and the PDF pane is collapsible.
- **Small screens (< lg):** the panes become a "PDF / Notes" tab switch, reusing the approach from `feat/home-work`, because drag handles are unusable on phones.
- **Continuous PDF viewer:**
  - all pages in one vertical scroll
  - only pages near the viewport are rendered (IntersectionObserver), so large PDFs stay fast
  - zoom and fit-width
  - the page indicator follows the scroll, and jump-to-page scrolls to it
  - snip works on whichever page you drag on
- **Right pane tabs:** Notes · Formulas · (lesson status selector in the header).

## 6. Pages and routes

| Route | Shows |
|---|---|
| `/dashboard` | progress per course, year, semester and subject from lesson statuses |
| `/courses` | list of course/exam entries, create/edit |
| `/courses/[id]` | years; course "Total" view |
| `/years/[id]` | semesters; year notes and formulas; year "Total" |
| `/semesters/[id]` | subjects; semester notes and formulas; semester "Total" |
| `/subjects/[id]` | syllabus, resource library (upload PDFs), lessons (create, reorder, status) |
| `/lessons/[id]` | the workspace: resizable PDF + notes/formulas |

Flat routes by id keep URLs short. Breadcrumbs come from one `GET /api/v1/path/[type]/[id]` call that returns the ancestors.

## 7. API

All routes use `withErrorHandling(withAuth(...))`, Zod `strictObject` validation and per-route rate limits, as now.

| Resource | Endpoints |
|---|---|
| Courses | `GET/POST /courses`, `PATCH/DELETE /courses/[id]` |
| Years / Semesters / Subjects / Lessons | `GET` children of a parent, `POST`, `PATCH`, `DELETE`, `POST .../reorder` |
| Lesson status | `PATCH /lessons/[id]` with `{ status }` |
| Resources | `GET/POST /subjects/[id]/resources`, `DELETE /resources/[id]`, `GET/PUT /resources/[id]/pdf` |
| Notes | `GET /notes?scope=lesson&id=…&kind=notes`, `PUT /notes` (upsert by scope + kind) |
| Formulas | `GET /formulas?scope=…&id=…`, `POST`, `PATCH`, `DELETE`, reorder |
| Assets | `POST /assets`, `GET /assets/[id]`, `DELETE /assets/[id]` |
| Total views | `GET /compiled?scope=semester&id=…` |
| Progress | `GET /stats` |
| Breadcrumbs | `GET /path/[type]/[id]` |

`access.service.ts` grows one generic helper, `requireOwned(table, id, auth)`, plus `requireScope(scope, id, auth)` for notes, formulas and assets.

## 8. Phases

### Phase 0: get onto the right base (do first)

Local `main` is the old code, `origin/main` has the `feat/home-work` merge, and `fix/security-hardening` (all security, data, functional and architecture fixes) has never been pushed.

1. Push `fix/security-hardening`.
2. Merge `origin/main` into it. That merge has 18 conflicts:
   - Keep our side for the Cloudinary files and all backend files, which supersede `feat/home-work`'s upload route.
   - Hand-merge the responsive UI changes, and define the missing `xs` breakpoint (`--breakpoint-xs: 30rem` in `globals.css`) or change those classes to `sm:`.
3. Run typecheck, lint and build, then open a PR into `main` and merge it.
4. Branch `feat/course-hierarchy` from the updated `main`.

### Phase 1: schema

1. Back up the database (`pg_dump`), even though the old data is being dropped.
2. Add the new tables, enums, CHECK and unique constraints to `src/db/schema.ts`, and remove `papers`, `questions`, `notes`, `formulas`.
3. `pnpm db:generate` → migration `0003`. Review the SQL.
4. Apply it to Supabase. `drizzle-kit push` crashed on this database before, so apply the generated SQL directly.
5. Delete old files in Cloudinary under `papers/` and `snips/`.

### Phase 2: backend

- Repositories and services per table, with `requireOwned` and `requireScope`.
- Zod schemas, routes, rate-limit buckets.
- Compiled "Total" query and the progress stats query.
- Asset upload/stream (reuse `lib/cloudinary.ts` and the magic-byte checks in `files.service.ts`).
- Delete the old papers, questions and notes services, repositories and routes.

### Phase 3: navigation UI

- Course → year → semester → subject → lesson pages, with create/edit/delete dialogs, reordering and breadcrumbs.
- Subject page: syllabus editor, resource library upload, lesson list with status.
- Sidebar: replace "Question Papers" with "Courses".

### Phase 4: lesson workspace

- Install shadcn `resizable`, build the two-pane layout, and the mobile tab fallback.
- Rewrite the PDF viewer for continuous scroll with lazy page rendering.
- Resource picker for the left pane.
- Snip → asset upload → insert at the editor cursor.
- Notes editor (current markdown + KaTeX renderer) with image embeds; Formulas tab; lesson status selector.
- Remove the palette, question strip and old workspace.

### Phase 5: semester, year and "Total" views

- Notes and formulas editors on the semester and year pages.
- Compiled "Total" view at semester, year and course level, in hierarchy order, with a print-friendly layout.

### Phase 6: dashboard and cleanup

- Dashboard from lesson statuses.
- Optional sample course for new signups (replaces starter papers).
- Update the README, the QA checklist and `.env.example`; remove dead code; lint and build clean.

## 9. Risks and open points

| Item | Risk / note | Default unless you decide otherwise |
|---|---|---|
| Large PDFs | rendering every page at once would freeze the tab | lazy-render pages near the viewport only |
| Snip storage | many PNGs per lesson use Cloudinary quota | store PNG, cap 5 MB each, clean orphans |
| Editor | inserting at the cursor in a textarea is simple; a rich editor is more work | keep the markdown textarea + preview; consider TipTap later |
| Admin "watcher" view | doesn't map cleanly onto the new hierarchy | admins can browse any user's courses read-only |
| Dropping old data | irreversible | take a `pg_dump` first |
| Syllabus format | free text vs structured units | markdown doc per subject (can contain snips) |
| Diagrams | drawing tool vs images | images only (snips and uploads) |
