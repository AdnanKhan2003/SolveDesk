# SolveDesk

> An intelligent, minimal workspace for solving Previous Year Questions (PYQs), linking reference materials, and crafting revision-ready notes.

---

## 🗺️ Application Architecture

```
[ Dashboard (/dashboard) ] ──(Click Paper)──> [ Detail Workspace (/papers/[id]) ]
         │
         ├──> [ Question Papers Table (/papers) ]
         │
         └──> [ Profile Settings (/profile) ]
```

### 1. Dashboard (`/dashboard`)
- Overall solving velocity: Total Solved, Pending Doubts, Revision Queue.
- Subject breakdown & quick "Continue Solving" shortcut.

### 2. Question Papers Library (`/papers`)
- Clean data table of all papers with exam year, subject, progress bar, and doubt counters.
- Search by paper title or exam, and filter chips by subject.
- **Add Paper** dialog validated with Zod.
- Clicking any row navigates directly into the Detail Workspace.

### 3. Question Paper Detail Workspace (`/papers/[id]`)
- **Left Panel (55%)**: Clean Question Paper reader (page jump, zoom, snip tool, question switcher).
- **Right Panel (45%)** with 3 dedicated tabs:
  1. **Notes**: Step-by-step derivation with Markdown & KaTeX math (`$E=mc^2$`).
  2. **Last Minute Revision (LMR)**: Key takeaways, shortcuts, and common traps for rapid pre-exam review.
  3. **Formula Sheet**: Pinned formulas and theorems with LaTeX rendering and "+ Add Formula" modal.
- **1-Click Status Picker**: 🟢 Solved | 🔴 Doubt | 🟡 Revise.

### 4. Profile (`/profile`)
- Aspirant details, target exams, and system health status.

---

## 🛠️ Tech Stack & Response Structure

- **Framework**: Next.js (App Router, React 19)
- **Styling & UI**: Tailwind CSS v4 + Shadcn UI primitives
- **Database & ORM**: PostgreSQL + Drizzle ORM
- **Authentication**: Better Auth
- **Validation**: Zod (all Server Actions validated with strict schemas)
- **Math Rendering**: KaTeX

### Standardized Backend Response Format:
All Server Actions implement the requested API response specification:
```ts
type FieldError = { field: string; message: string; link?: { label: string; href: string } };

type ApiResponse<T> = {
  isApiResponse: true;
  statusCode: number;
  message: string;
  data: T;
};

type ApiError = Error & {
  isApiError: true;
  statusCode: number;
  errors: FieldError[];
};

type ApiBody<T> = {
  success: boolean;
  message: string;
  data: T | null;
  errors: FieldError[] | null;
};
```

---

## ⚡ Getting Started

```bash
# 1. Install dependencies
pnpm install

# 2. Run development server
pnpm dev

# 3. Build for production
pnpm build
```

Open [http://localhost:3000](http://localhost:3000) to start.
