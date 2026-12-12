export interface CourseNestedItem {
  type: "subject" | "topic" | "paper";
  title: string;
  href: string;
}

export interface CourseRecord {
  id: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  title: string;
  category: "course" | "exam";
  description?: string;
  subjectCount?: number;
  nestedItems?: CourseNestedItem[];
  createdAt: string;
}

export interface SubjectRecord {
  id: string;
  courseId: string;
  userId?: string;
  name: string;
  code?: string;
  notesMarkdown: string;
  lmrMarkdown: string;
  paperCount?: number;
  formulaCount?: number;
  createdAt: string;
}

export interface SubjectNoteRecord {
  id: string;
  subjectId: string;
  userId?: string;
  unitName: string;
  title: string;
  contentMarkdown: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaperRecord {
  id: string;
  userId?: string;
  subjectId?: string;
  userEmail?: string;
  userName?: string;
  title: string;
  examYear: string;
  subject: string;
  totalQuestions: number;
  pdfUrl?: string;
  solvedCount: number;
  doubtCount: number;
  revisionCount: number;
  createdAt: string;
}

export interface QuestionRecord {
  id: string;
  paperId: string;
  questionNumber: string;
  pageNumber: number;
  promptText?: string;
  status: "unattempted" | "solved" | "doubt" | "revision";
  snipCoords?: { x: number; y: number; width: number; height: number };
}

export interface NoteRecord {
  id: string;
  questionId: string;
  paperId: string;
  solutionMarkdown: string;
  lmrMarkdown: string;
  updatedAt: string;
}

export interface FormulaRecord {
  id: string;
  paperId?: string;
  subjectId?: string;
  questionId?: string;
  title: string;
  latexFormula: string;
  description?: string;
}

// Initial sample seed data so the UI is immediately alive
export const defaultPapers: PaperRecord[] = [
  {
    id: "paper-gate-2024",
    title: "GATE CSE 2024 (Official Paper 1)",
    examYear: "GATE 2024",
    subject: "Computer Science & IT",
    totalQuestions: 65,
    solvedCount: 28,
    doubtCount: 5,
    revisionCount: 7,
    createdAt: "2026-11-20T10:00:00Z",
  },
  {
    id: "paper-gate-2023",
    title: "GATE CSE 2023 (Shift 2)",
    examYear: "GATE 2023",
    subject: "Computer Science & IT",
    totalQuestions: 65,
    solvedCount: 42,
    doubtCount: 3,
    revisionCount: 4,
    createdAt: "2026-11-15T09:30:00Z",
  },
  {
    id: "paper-jee-2024-p1",
    title: "JEE Advanced 2024 (Paper 1)",
    examYear: "JEE Adv 2024",
    subject: "Physics & Mathematics",
    totalQuestions: 54,
    solvedCount: 19,
    doubtCount: 8,
    revisionCount: 6,
    createdAt: "2026-11-10T14:15:00Z",
  },
  {
    id: "paper-upsc-2023-csat",
    title: "UPSC CSE 2023 (CSAT Paper 2)",
    examYear: "UPSC 2023",
    subject: "General Studies & Logic",
    totalQuestions: 80,
    solvedCount: 60,
    doubtCount: 2,
    revisionCount: 3,
    createdAt: "2026-11-05T11:00:00Z",
  },
];

export const defaultQuestions: QuestionRecord[] = [
  {
    id: "q-1",
    paperId: "paper-gate-2024",
    questionNumber: "Q1",
    pageNumber: 1,
    status: "solved",
    promptText:
      "Consider the recurrence relation: $T(n) = 2T(n/2) + n \\log_2 n$. Determine the tight asymptotic bound $\\Theta(f(n))$.",
  },
  {
    id: "q-2",
    paperId: "paper-gate-2024",
    questionNumber: "Q2",
    pageNumber: 2,
    status: "doubt",
    promptText:
      "Let $M$ be a $3 \\times 3$ real symmetric matrix with trace $\\operatorname{tr}(M) = 6$ and $\\det(M) = 8$. Given one eigenvalue $\\lambda_1 = 4$, find $\\lambda_2$ and $\\lambda_3$.",
  },
  {
    id: "q-3",
    paperId: "paper-gate-2024",
    questionNumber: "Q3",
    pageNumber: 3,
    status: "revision",
    promptText:
      "A paging system has a 32-bit virtual address, 4 KB page size, and 2-level page tables. Calculate total memory overhead.",
  },
  {
    id: "q-4",
    paperId: "paper-gate-2024",
    questionNumber: "Q4",
    pageNumber: 4,
    status: "unattempted",
    promptText:
      "Which of the following grammar classes generates the language $L = \\{ a^n b^n c^n \\mid n \\ge 1 \\}$?",
  },
];

export const defaultNotes: Record<string, NoteRecord> = {
  "q-1": {
    id: "note-1",
    questionId: "q-1",
    paperId: "paper-gate-2024",
    solutionMarkdown: `### 📌 Step-by-Step Derivation
Using the **Extended Master Theorem** for:
$$T(n) = 2T\\left(\\frac{n}{2}\\right) + n \\log n$$

Here $a = 2, b = 2$.
$$n^{\\log_b a} = n^{\\log_2 2} = n^1 = n$$
Comparing $f(n) = n \\log n$ with $n^1$:
$$f(n) = \\Theta(n^{\\log_b a} \\log^k n) \\quad \\text{with } k = 1$$

Therefore:
$$T(n) = \\Theta(n^{\\log_b a} \\log^{k+1} n) = \\Theta(n \\log^2 n)$$`,
    lmrMarkdown: `⚡ **LMR Key Takeaway**:
- When $f(n)$ matches $n^{\\log_b a}$ with an extra $\\log^k n$ factor, add $1$ to the exponent of $\\log n$.
- Final result: $T(n) = \\Theta(n \\log^{k+1} n)$.
- Common trap: Do not mistakenly apply standard Master Case 1!`,
    updatedAt: "2026-11-20T12:00:00Z",
  },
  "q-2": {
    id: "note-2",
    questionId: "q-2",
    paperId: "paper-gate-2024",
    solutionMarkdown: `### 📌 Linear Algebra Analysis
Given $\\operatorname{tr}(M) = 6$, $\\det(M) = 8$, and $\\lambda_1 = 4$:
1. $\\lambda_1 + \\lambda_2 + \\lambda_3 = 6 \\implies \\lambda_2 + \\lambda_3 = 2$
2. $\\lambda_1 \\cdot \\lambda_2 \\cdot \\lambda_3 = 8 \\implies \\lambda_2 \\lambda_3 = 2$

Forming quadratic:
$$x^2 - 2x + 2 = 0 \\implies x = 1 \\pm i$$`,
    lmrMarkdown: `⚡ **LMR Key Takeaway**:
- Symmetric real matrices MUST have real eigenvalues!
- If equations yield complex conjugate roots, re-check question statement for contradictions.`,
    updatedAt: "2026-11-20T12:30:00Z",
  },
};

export const defaultFormulas: FormulaRecord[] = [
  {
    id: "form-1",
    paperId: "paper-gate-2024",
    questionId: "q-1",
    title: "Master Theorem (Extended Case 2)",
    latexFormula: "T(n) = aT(n/b) + \\Theta(n^{\\log_b a} \\log^k n) \\implies T(n) = \\Theta(n^{\\log_b a} \\log^{k+1} n)",
    description: "Applies when driving function has extra polylog factor.",
  },
  {
    id: "form-2",
    paperId: "paper-gate-2024",
    questionId: "q-2",
    title: "Eigenvalues & Matrix Invariants",
    latexFormula: "\\sum_{i=1}^n \\lambda_i = \\operatorname{tr}(M), \\quad \\prod_{i=1}^n \\lambda_i = \\det(M)",
    description: "Trace equals sum of eigenvalues; Determinant equals product.",
  },
];
