import dotenv from "dotenv";
import postgres from "postgres";
import { hashPassword } from "better-auth/crypto";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

if (!process.env.DATABASE_URL) {
  console.error("❌ DATABASE_URL is missing in .env.local or .env");
  process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL, { max: 1 });

function buildSeedData(userId) {
  const prefix = `seed-${userId.replace(/[^a-zA-Z0-9]/g, "").slice(-10)}`;

  const coursesData = [
    {
      id: `${prefix}-course-mca`,
      title: "MCA (Master of Computer Applications)",
      category: "course",
      description:
        "Core postgraduate computer science curriculum: OS, DBMS, Algorithms, and semester PYQs.",
    },
    {
      id: `${prefix}-course-bsc-micro`,
      title: "B.Sc Microbiology",
      category: "course",
      description:
        "Undergraduate microbiology covering bacteriology, virology, immunology, and lab theory.",
    },
    {
      id: `${prefix}-course-btech`,
      title: "B.Tech Computer Science",
      category: "course",
      description:
        "Engineering core subjects including Computer Networks, Data Structures, and semester exams.",
    },
    {
      id: `${prefix}-course-bcom`,
      title: "B.Com (Honours)",
      category: "course",
      description:
        "Corporate accounting, cost & management accounting, financial ratios, and university PYQs.",
    },
    {
      id: `${prefix}-course-bpharm`,
      title: "B.Pharm (Bachelor of Pharmacy)",
      category: "course",
      description:
        "Pharmacology, pharmaceutics, pharmacokinetics formulas, and PCI syllabus revision notes.",
    },
    {
      id: `${prefix}-course-msc-micro`,
      title: "M.Sc Microbiology",
      category: "course",
      description:
        "Advanced microbial genetics, molecular biology, and research-oriented exam preparation.",
    },
    {
      id: `${prefix}-exam-gate`,
      title: "GATE CSE 2026",
      category: "exam",
      description:
        "Competitive exam track with Theory of Computation, previous year papers, and high-yield formulas.",
    },
  ];

  const subjectsData = [
    // MCA
    {
      id: `${prefix}-subj-mca-os`,
      courseId: `${prefix}-course-mca`,
      name: "Operating Systems",
      code: "MCA-201",
      notesMarkdown:
        "# Operating Systems Overview\n\nFocus on **Process Synchronization**, **CPU Scheduling**, **Deadlocks**, and **Virtual Memory**.\n\n- Always verify Coffman's 4 necessary conditions for deadlock.\n- Page fault rate directly impacts Effective Access Time (EAT).",
      lmrMarkdown:
        "## Last Minute Revision — OS\n\n- **Mutex vs Semaphore:** Mutex has ownership; binary semaphore is for signaling.\n- **Belady's Anomaly:** Occurs in FIFO page replacement, never in LRU/Optimal.\n- **Thrashing:** Working set > available frames.",
    },
    {
      id: `${prefix}-subj-mca-dbms`,
      courseId: `${prefix}-course-mca`,
      name: "Database Management Systems",
      code: "MCA-202",
      notesMarkdown:
        "# DBMS Core Notes\n\nCovers **ER Modeling**, **Normalization (1NF to BCNF)**, **B+ Trees**, and **2PL Concurrency Control**.",
      lmrMarkdown:
        "## Last Minute Revision — DBMS\n\n- **BCNF:** Every non-trivial FD $X \\to Y$ has $X$ as a superkey.\n- **Conflict Serializability:** Precedence graph must be acyclic.\n- **Strict 2PL:** Guarantees cascadeless & recoverable schedules.",
    },
    {
      id: `${prefix}-subj-mca-daa`,
      courseId: `${prefix}-course-mca`,
      name: "Design & Analysis of Algorithms",
      code: "MCA-203",
      notesMarkdown:
        "# Algorithms\n\nDivide & Conquer, Greedy, Dynamic Programming, and NP-Completeness.",
      lmrMarkdown:
        "## Last Minute Revision — DAA\n\n- **Dijkstra:** $O((V+E)\\log V)$, fails on negative edges.\n- **Bellman-Ford:** $O(VE)$, detects negative weight cycles.\n- **0/1 Knapsack:** DP in $O(nW)$ (pseudo-polynomial).",
    },
    // B.Sc Microbiology
    {
      id: `${prefix}-subj-micro-bact`,
      courseId: `${prefix}-course-bsc-micro`,
      name: "Bacteriology & Virology",
      code: "MIC-101",
      notesMarkdown:
        "# Bacteriology & Virology\n\nBacterial cell wall structure (Peptidoglycan), Gram staining mechanism, and lytic vs lysogenic phage cycles.",
      lmrMarkdown:
        "## Last Minute Revision — Bacteriology\n\n- **Gram+:** Thick peptidoglycan + teichoic acid (purple).\n- **Gram-:** Thin peptidoglycan + outer LPS membrane (pink).\n- **Lag -> Log -> Stationary -> Death** growth phases.",
    },
    {
      id: `${prefix}-subj-micro-immuno`,
      courseId: `${prefix}-course-bsc-micro`,
      name: "Immunology & Medical Microbiology",
      code: "MIC-204",
      notesMarkdown:
        "# Immunology\n\nInnate vs Adaptive immunity, Immunoglobulin classes (IgG, IgA, IgM, IgE, IgD), and ELISA.",
      lmrMarkdown:
        "## Last Minute Revision — Immunology\n\n- **IgM:** First antibody produced; pentamer.\n- **IgG:** Crosses placenta; most abundant.\n- **IgE:** Mediates Type I hypersensitivity (allergy).",
    },
    // B.Tech
    {
      id: `${prefix}-subj-btech-cn`,
      courseId: `${prefix}-course-btech`,
      name: "Computer Networks",
      code: "CS-301",
      notesMarkdown:
        "# Computer Networks\n\nOSI & TCP/IP layers, Sliding Window protocols, IPv4 Subnetting, and TCP Congestion Control.",
      lmrMarkdown:
        "## Last Minute Revision — CN\n\n- **Stop-and-Wait Efficiency:** $\\eta = \\frac{1}{1 + 2a}$ where $a = \\frac{T_p}{T_t}$.\n- **TCP:** Slow start (exponential) up to `ssthresh`, then AIMD.",
    },
    {
      id: `${prefix}-subj-btech-ds`,
      courseId: `${prefix}-course-btech`,
      name: "Data Structures",
      code: "CS-201",
      notesMarkdown:
        "# Data Structures\n\nLinked lists, Stacks, Queues, Binary Search Trees, AVL rotations, and Binary Heaps.",
      lmrMarkdown:
        "## Last Minute Revision — DS\n\n- **AVL Balance Factor:** $\\{-1, 0, +1\\}$.\n- **Build-Heap:** $O(n)$ bottom-up.",
    },
    // B.Com
    {
      id: `${prefix}-subj-bcom-corp`,
      courseId: `${prefix}-course-bcom`,
      name: "Corporate Accounting",
      code: "COM-201",
      notesMarkdown:
        "# Corporate Accounting\n\nIssue & forfeiture of shares, Redemption of preference shares, and Cash Flow Statement (AS-3).",
      lmrMarkdown:
        "## Last Minute Revision — Corporate Accounting\n\n- **AS-3:** Operating, Investing, and Financing activities.\n- **Capital Redemption Reserve (CRR):** Created out of divisible profits.",
    },
    {
      id: `${prefix}-subj-bcom-cost`,
      courseId: `${prefix}-course-bcom`,
      name: "Cost & Management Accounting",
      code: "COM-302",
      notesMarkdown:
        "# Cost Accounting\n\nMarginal costing, CVP / Break-Even analysis, and Budgetary control.",
      lmrMarkdown:
        "## Last Minute Revision — Costing\n\n- **Contribution** = Sales - Variable Cost = Fixed Cost + Profit.",
    },
    // B.Pharm
    {
      id: `${prefix}-subj-bpharm-phcol`,
      courseId: `${prefix}-course-bpharm`,
      name: "Pharmacology I",
      code: "BP-404T",
      notesMarkdown:
        "# Pharmacology I\n\nPharmacokinetics (ADME), Pharmacodynamics, and Autonomic Nervous System (Cholinergic & Adrenergic drugs).",
      lmrMarkdown:
        "## Last Minute Revision — Pharmacology\n\n- **First-order kinetics:** Constant fraction eliminated per unit time.\n- **Zero-order kinetics:** Constant amount eliminated (e.g., Phenytoin, Ethanol).",
    },
    {
      id: `${prefix}-subj-bpharm-phceut`,
      courseId: `${prefix}-course-bpharm`,
      name: "Pharmaceutics",
      code: "BP-103T",
      notesMarkdown:
        "# Pharmaceutics\n\nDosage forms, Tablet compression defects (capping, lamination), and HLB scale for surfactants.",
      lmrMarkdown:
        "## Last Minute Revision — Pharmaceutics\n\n- **HLB 4–6:** W/O emulsifiers.\n- **HLB 8–16:** O/W emulsifiers.",
    },
    // M.Sc Microbiology
    {
      id: `${prefix}-subj-msc-gen`,
      courseId: `${prefix}-course-msc-micro`,
      name: "Microbial Genetics & Molecular Biology",
      code: "MSCM-102",
      notesMarkdown:
        "# Microbial Genetics\n\nTransformation, Transduction, Conjugation, Operon models, and CRISPR-Cas9 mechanisms.",
      lmrMarkdown:
        "## Last Minute Revision — Microbial Genetics\n\n- **Lac Operon:** Negative inducible regulation; CAP-cAMP provides positive control.",
    },
    // GATE
    {
      id: `${prefix}-subj-gate-toc`,
      courseId: `${prefix}-exam-gate`,
      name: "Theory of Computation",
      code: "GATE-TOC",
      notesMarkdown:
        "# Theory of Computation\n\nRegular languages, Context-Free Grammars, Pushdown Automata, Turing Machines, and Undecidability.",
      lmrMarkdown:
        "## Last Minute Revision — TOC\n\n- **Regular** $\\subset$ **DCFL** $\\subset$ **CFL** $\\subset$ **CSL** $\\subset$ **REC** $\\subset$ **RE**.\n- **Rice's Theorem:** Every non-trivial semantic property of RE languages is undecidable.",
    },
  ];

  const topicNotesData = [
    {
      id: `${prefix}-tn-os-sched`,
      subjectId: `${prefix}-subj-mca-os`,
      unitName: "Unit 1: Process Management",
      title: "CPU Scheduling",
      contentMarkdown:
        "## CPU Scheduling Algorithms\n\n- **FCFS:** Non-preemptive, suffers from Convoy Effect.\n- **SRTF (Preemptive SJF):** Optimal average waiting time.\n- **Round Robin:** Time quantum $q$ balances response time vs context-switch overhead.\n\n$$TAT = CT - AT, \\quad WT = TAT - BT$$",
    },
    {
      id: `${prefix}-tn-os-deadlock`,
      subjectId: `${prefix}-subj-mca-os`,
      unitName: "Unit 1: Process Management",
      title: "Deadlocks & Banker's Algorithm",
      contentMarkdown:
        "## Deadlock Conditions (Coffman)\n\n1. Mutual Exclusion\n2. Hold and Wait\n3. No Preemption\n4. Circular Wait\n\n**Banker's Algorithm** checks if allocating a request leaves the system in a **safe state** ($O(m \\cdot n^2)$).",
    },
    {
      id: `${prefix}-tn-os-paging`,
      subjectId: `${prefix}-subj-mca-os`,
      unitName: "Unit 2: Memory Management",
      title: "Virtual Memory & Paging",
      contentMarkdown:
        "## Paging & TLB\n\nEffective Access Time with TLB hit ratio $h$, TLB lookup $c$, memory access $m$:\n\n$$EAT = h(c + m) + (1 - h)(c + 2m)$$",
    },
    {
      id: `${prefix}-tn-dbms-norm`,
      subjectId: `${prefix}-subj-mca-dbms`,
      unitName: "Unit 1: Relational Design",
      title: "Normalization & BCNF",
      contentMarkdown:
        "## Normal Forms\n\n- **2NF:** No partial dependency on candidate key.\n- **3NF:** No transitive dependency; always lossless & dependency preserving.\n- **BCNF:** Every determinant is a superkey (lossless, not always dependency preserving).",
    },
    {
      id: `${prefix}-tn-micro-gram`,
      subjectId: `${prefix}-subj-micro-bact`,
      unitName: "Unit 1: Staining & Morphology",
      title: "Gram Staining & Cell Wall",
      contentMarkdown:
        "## Gram Staining Steps\n\n1. **Crystal Violet** (Primary stain)\n2. **Gram's Iodine** (Mordant — forms CV-I complex)\n3. **Alcohol / Acetone** (Decolorizer)\n4. **Safranin** (Counterstain)\n\nGram-positive bacteria retain purple due to thick cross-linked peptidoglycan.",
    },
    {
      id: `${prefix}-tn-phcol-pk`,
      subjectId: `${prefix}-subj-bpharm-phcol`,
      unitName: "Unit 1: General Pharmacology",
      title: "Pharmacokinetics (ADME)",
      contentMarkdown:
        "## Key PK Parameters\n\n- **Absorption:** Bioavailability $F$\n- **Distribution:** Apparent Volume of Distribution $V_d = \\frac{\\text{Dose}}{C_0}$\n- **Elimination:** Half-life $t_{1/2} = \\frac{0.693 \\cdot V_d}{CL}$",
    },
    {
      id: `${prefix}-tn-toc-rice`,
      subjectId: `${prefix}-subj-gate-toc`,
      unitName: "Unit 3: Computability",
      title: "Decidability & Rice Theorem",
      contentMarkdown:
        "## Closure & Decidability\n\n- **Halting Problem ($H_{TM}$):** Recursively Enumerable (RE) but **not** Recursive.\n- **Complement $\\overline{H_{TM}}$:** Not even RE.",
    },
  ];

  const formulasData = [
    {
      id: `${prefix}-form-os-eat`,
      subjectId: `${prefix}-subj-mca-os`,
      title: "TLB Effective Access Time",
      latexFormula: "EAT = h(c + m) + (1 - h)(c + 2m)",
      description: "h = TLB hit ratio, c = TLB access time, m = main memory time",
    },
    {
      id: `${prefix}-form-os-tat`,
      subjectId: `${prefix}-subj-mca-os`,
      title: "Turnaround & Waiting Time",
      latexFormula: "TAT = CT - AT, \\quad WT = TAT - BT",
      description: "Standard CPU scheduling metrics",
    },
    {
      id: `${prefix}-form-daa-master`,
      subjectId: `${prefix}-subj-mca-daa`,
      title: "Master Theorem",
      latexFormula: "T(n) = aT\\left(\\frac{n}{b}\\right) + f(n)",
      description: "Compare f(n) against n^(log_b a) for divide-and-conquer recurrences",
    },
    {
      id: `${prefix}-form-micro-gen`,
      subjectId: `${prefix}-subj-micro-bact`,
      title: "Bacterial Exponential Growth",
      latexFormula: "N_t = N_0 \\cdot 2^n, \\quad g = \\frac{t}{n}",
      description: "N_t = final cell count, n = number of generations, g = generation time",
    },
    {
      id: `${prefix}-form-cn-eff`,
      subjectId: `${prefix}-subj-btech-cn`,
      title: "Stop-and-Wait Efficiency",
      latexFormula: "\\eta = \\frac{1}{1 + 2a}, \\quad a = \\frac{T_p}{T_t}",
      description: "T_p = propagation delay, T_t = transmission delay",
    },
    {
      id: `${prefix}-form-bcom-bep`,
      subjectId: `${prefix}-subj-bcom-cost`,
      title: "Break-Even Point (Units)",
      latexFormula: "\\text{BEP} = \\frac{\\text{Fixed Cost}}{\\text{Selling Price} - \\text{Variable Cost}}",
      description: "Volume at which total revenue equals total cost",
    },
    {
      id: `${prefix}-form-bpharm-half`,
      subjectId: `${prefix}-subj-bpharm-phcol`,
      title: "First-Order Half-Life",
      latexFormula: "t_{1/2} = \\frac{0.693 \\cdot V_d}{CL}",
      description: "V_d = volume of distribution, CL = total body clearance",
    },
  ];

  const papersData = [
    {
      id: `${prefix}-paper-mca-os-2024`,
      subjectId: `${prefix}-subj-mca-os`,
      title: "MCA Sem 3 — Operating Systems End-Sem",
      examYear: "MCA 2024",
      subject: "Operating Systems",
      totalQuestions: 25,
      pdfUrl: "",
    },
    {
      id: `${prefix}-paper-mca-dbms-2024`,
      subjectId: `${prefix}-subj-mca-dbms`,
      title: "MCA Sem 3 — DBMS University PYQ",
      examYear: "MCA 2024",
      subject: "Database Management Systems",
      totalQuestions: 20,
      pdfUrl: "",
    },
    {
      id: `${prefix}-paper-micro-2024`,
      subjectId: `${prefix}-subj-micro-bact`,
      title: "B.Sc Microbiology — Bacteriology Paper II",
      examYear: "B.Sc 2024",
      subject: "Bacteriology & Virology",
      totalQuestions: 30,
      pdfUrl: "",
    },
    {
      id: `${prefix}-paper-btech-cn-2024`,
      subjectId: `${prefix}-subj-btech-cn`,
      title: "B.Tech CSE — Computer Networks End-Sem",
      examYear: "B.Tech 2024",
      subject: "Computer Networks",
      totalQuestions: 25,
      pdfUrl: "",
    },
    {
      id: `${prefix}-paper-gate-2024`,
      subjectId: `${prefix}-subj-gate-toc`,
      title: "GATE CSE 2024 Set 1",
      examYear: "GATE 2024",
      subject: "Theory of Computation",
      totalQuestions: 65,
      pdfUrl: "",
    },
  ];

  const questionsData = [
    // MCA OS questions
    {
      id: `${prefix}-q-os-1`,
      paperId: `${prefix}-paper-mca-os-2024`,
      questionNumber: "Q1",
      pageNumber: 1,
      promptText: "Compute average waiting time using SRTF for 4 processes.",
      status: "solved",
      solutionMarkdown:
        "Draw the Gantt chart preempting whenever a shorter remaining burst arrives.\n\nAverage WT = $(0 + 1 + 5 + 10) / 4 = 4.0$ ms.",
      lmrMarkdown: "SRTF is always optimal for minimum average waiting time.",
    },
    {
      id: `${prefix}-q-os-2`,
      paperId: `${prefix}-paper-mca-os-2024`,
      questionNumber: "Q2",
      pageNumber: 1,
      promptText: "Verify safe sequence using Banker's Algorithm.",
      status: "revision",
      solutionMarkdown:
        "Compute `Need = Max - Allocation` for each process and iteratively satisfy `Need[i] <= Work`.",
      lmrMarkdown: "Remember: a safe state guarantees no deadlock, unsafe != deadlocked.",
    },
    {
      id: `${prefix}-q-os-3`,
      paperId: `${prefix}-paper-mca-os-2024`,
      questionNumber: "Q3",
      pageNumber: 2,
      promptText: "Calculate TLB Effective Access Time with 90% hit ratio.",
      status: "doubt",
      solutionMarkdown:
        "Check whether TLB lookup time $c$ is added in parallel or sequentially.",
      lmrMarkdown: "Double-check parallel vs sequential TLB assumption in question stem.",
    },
    {
      id: `${prefix}-q-os-4`,
      paperId: `${prefix}-paper-mca-os-2024`,
      questionNumber: "Q4",
      pageNumber: 2,
      promptText: "Count page faults using LRU with 3 frames.",
      status: "solved",
      solutionMarkdown: "LRU never exhibits Belady's anomaly. Total page faults = 9.",
      lmrMarkdown: "LRU is a stack algorithm.",
    },
    // DBMS questions
    {
      id: `${prefix}-q-dbms-1`,
      paperId: `${prefix}-paper-mca-dbms-2024`,
      questionNumber: "Q1",
      pageNumber: 1,
      promptText: "Find highest normal form of R(A,B,C,D) with AB->C, C->D, D->A.",
      status: "solved",
      solutionMarkdown:
        "Candidate keys: $AB, BC, BD$. Every prime attribute appears in a key, so R is in **3NF** (not BCNF due to $C \\to D$).",
      lmrMarkdown: "Check if LHS is a superkey or RHS is a prime attribute.",
    },
    {
      id: `${prefix}-q-dbms-2`,
      paperId: `${prefix}-paper-mca-dbms-2024`,
      questionNumber: "Q2",
      pageNumber: 1,
      promptText: "Test conflict serializability of schedule S1.",
      status: "revision",
      solutionMarkdown: "Build precedence graph for conflicting R/W and W/W pairs on same data item.",
      lmrMarkdown: "No cycle in precedence graph => Conflict Serializable.",
    },
    // Microbiology questions
    {
      id: `${prefix}-q-micro-1`,
      paperId: `${prefix}-paper-micro-2024`,
      questionNumber: "Q1",
      pageNumber: 1,
      promptText: "Calculate generation time if E. coli grows from 10^3 to 10^6 in 5 hours.",
      status: "solved",
      solutionMarkdown:
        "$n = \\frac{\\log_{10}(10^6) - \\log_{10}(10^3)}{0.301} \\approx 10$ generations. $g = 300 / 10 = 30$ min.",
      lmrMarkdown: "Use $n = 3.322 (\\log N_t - \\log N_0)$.",
    },
    {
      id: `${prefix}-q-micro-2`,
      paperId: `${prefix}-paper-micro-2024`,
      questionNumber: "Q2",
      pageNumber: 2,
      promptText: "Explain role of Gram's Iodine in Gram staining.",
      status: "solved",
      solutionMarkdown: "Acts as a mordant forming a large insoluble Crystal Violet–Iodine complex.",
      lmrMarkdown: "Without iodine, both Gram+ and Gram- decolorize easily.",
    },
    // GATE questions
    {
      id: `${prefix}-q-gate-1`,
      paperId: `${prefix}-paper-gate-2024`,
      questionNumber: "Q1",
      pageNumber: 1,
      promptText: "Minimum states in DFA accepting binary strings divisible by 5.",
      status: "solved",
      solutionMarkdown: "Remainders mod 5 are $\\{0, 1, 2, 3, 4\\}$, so minimum DFA has **5 states**.",
      lmrMarkdown: "Divisibility by $k$ requires $k$ states (unless gcd with base simplifies).",
    },
    {
      id: `${prefix}-q-gate-2`,
      paperId: `${prefix}-paper-gate-2024`,
      questionNumber: "Q2",
      pageNumber: 1,
      promptText: "Is L = { <M> | L(M) is regular } decidable?",
      status: "doubt",
      solutionMarkdown: "By Rice's theorem, regularity is a non-trivial semantic property, so **Undecidable**.",
      lmrMarkdown: "Rice's Theorem applies to semantic properties of L(M), not syntactic properties of M.",
    },
  ];

  return {
    coursesData,
    subjectsData,
    topicNotesData,
    formulasData,
    papersData,
    questionsData,
  };
}

async function ensureSchema() {
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS "user" (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      email_verified BOOLEAN NOT NULL DEFAULT FALSE,
      image TEXT,
      role TEXT NOT NULL DEFAULT 'user',
      banned BOOLEAN DEFAULT FALSE,
      ban_reason TEXT,
      ban_expires TIMESTAMP,
      target_exam TEXT DEFAULT 'GATE CSE 2025',
      target_score TEXT DEFAULT 'Top 100 Rank / 85+ Marks',
      exam_date TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS session (
      id TEXT PRIMARY KEY,
      expires_at TIMESTAMP NOT NULL,
      token TEXT NOT NULL UNIQUE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      ip_address TEXT,
      user_agent TEXT,
      user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      impersonated_by TEXT
    );

    CREATE TABLE IF NOT EXISTS account (
      id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL,
      provider_id TEXT NOT NULL,
      user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      access_token TEXT,
      refresh_token TEXT,
      id_token TEXT,
      access_token_expires_at TIMESTAMP,
      refresh_token_expires_at TIMESTAMP,
      scope TEXT,
      password TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS verification (
      id TEXT PRIMARY KEY,
      identifier TEXT NOT NULL,
      value TEXT NOT NULL,
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS courses (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES "user"(id) ON DELETE CASCADE,
      title VARCHAR(160) NOT NULL,
      category VARCHAR(60) NOT NULL DEFAULT 'exam',
      description TEXT DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS courses_user_id_idx ON courses(user_id);

    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES "user"(id) ON DELETE CASCADE,
      name VARCHAR(160) NOT NULL,
      code VARCHAR(40) DEFAULT '',
      notes_markdown TEXT NOT NULL DEFAULT '',
      lmr_markdown TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    ALTER TABLE subjects ADD COLUMN IF NOT EXISTS course_id TEXT REFERENCES courses(id) ON DELETE CASCADE;
    ALTER TABLE subjects ADD COLUMN IF NOT EXISTS user_id TEXT REFERENCES "user"(id) ON DELETE CASCADE;
    ALTER TABLE subjects ADD COLUMN IF NOT EXISTS name VARCHAR(160);
    ALTER TABLE subjects ADD COLUMN IF NOT EXISTS code VARCHAR(40) DEFAULT '';
    ALTER TABLE subjects ADD COLUMN IF NOT EXISTS notes_markdown TEXT NOT NULL DEFAULT '';
    ALTER TABLE subjects ADD COLUMN IF NOT EXISTS lmr_markdown TEXT NOT NULL DEFAULT '';
    ALTER TABLE subjects ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT NOW();
    ALTER TABLE subjects ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT NOW();
    CREATE INDEX IF NOT EXISTS subjects_course_id_idx ON subjects(course_id);
    CREATE INDEX IF NOT EXISTS subjects_user_id_idx ON subjects(user_id);

    CREATE TABLE IF NOT EXISTS subject_notes (
      id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES "user"(id) ON DELETE CASCADE,
      unit_name VARCHAR(160) NOT NULL DEFAULT 'General',
      title VARCHAR(160) NOT NULL,
      content_markdown TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    ALTER TABLE subject_notes ADD COLUMN IF NOT EXISTS unit_name VARCHAR(160) NOT NULL DEFAULT 'General';
    CREATE INDEX IF NOT EXISTS subject_notes_subject_id_idx ON subject_notes(subject_id);
    CREATE INDEX IF NOT EXISTS subject_notes_user_id_idx ON subject_notes(user_id);

    CREATE TABLE IF NOT EXISTS papers (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES "user"(id) ON DELETE CASCADE,
      subject_id TEXT REFERENCES subjects(id) ON DELETE CASCADE,
      title VARCHAR(255) NOT NULL,
      exam_year VARCHAR(80) NOT NULL,
      subject VARCHAR(120) NOT NULL,
      total_questions INTEGER NOT NULL DEFAULT 65,
      pdf_url TEXT DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    ALTER TABLE papers ADD COLUMN IF NOT EXISTS subject_id TEXT REFERENCES subjects(id) ON DELETE CASCADE;
    ALTER TABLE papers ADD COLUMN IF NOT EXISTS pdf_annotations JSONB;
    ALTER TABLE papers DROP CONSTRAINT IF EXISTS papers_subject_id_fkey;
    ALTER TABLE papers ADD CONSTRAINT papers_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS papers_exam_year_idx ON papers(exam_year);
    CREATE INDEX IF NOT EXISTS papers_subject_idx ON papers(subject);
    CREATE INDEX IF NOT EXISTS papers_user_id_idx ON papers(user_id);
    CREATE INDEX IF NOT EXISTS papers_subject_id_idx ON papers(subject_id);

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      paper_id TEXT NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
      question_number VARCHAR(30) NOT NULL,
      page_number INTEGER NOT NULL DEFAULT 1,
      prompt_text TEXT,
      status VARCHAR(30) NOT NULL DEFAULT 'unattempted',
      snip_coords JSONB,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE(paper_id, question_number)
    );
    CREATE INDEX IF NOT EXISTS questions_paper_id_idx ON questions(paper_id);
    CREATE INDEX IF NOT EXISTS questions_status_idx ON questions(status);
    CREATE INDEX IF NOT EXISTS questions_page_num_idx ON questions(page_number);

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      question_id TEXT NOT NULL UNIQUE REFERENCES questions(id) ON DELETE CASCADE,
      paper_id TEXT NOT NULL REFERENCES papers(id) ON DELETE CASCADE,
      solution_markdown TEXT NOT NULL DEFAULT '',
      lmr_markdown TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS notes_question_id_idx ON notes(question_id);
    CREATE INDEX IF NOT EXISTS notes_paper_id_idx ON notes(paper_id);

    CREATE TABLE IF NOT EXISTS formulas (
      id TEXT PRIMARY KEY,
      paper_id TEXT REFERENCES papers(id) ON DELETE CASCADE,
      subject_id TEXT REFERENCES subjects(id) ON DELETE CASCADE,
      question_id TEXT REFERENCES questions(id) ON DELETE SET NULL,
      title VARCHAR(255) NOT NULL,
      latex_formula TEXT NOT NULL,
      description TEXT DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    ALTER TABLE formulas ADD COLUMN IF NOT EXISTS subject_id TEXT REFERENCES subjects(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS formulas_paper_id_idx ON formulas(paper_id);
    CREATE INDEX IF NOT EXISTS formulas_subject_id_idx ON formulas(subject_id);
    CREATE INDEX IF NOT EXISTS formulas_question_id_idx ON formulas(question_id);
  `);
}

async function ensureDefaultUsers() {
  const defaultPassword = "password123";
  const hashed = await hashPassword(defaultPassword);

  const seedAccounts = [
    {
      id: "seed-user-adnan",
      name: "Adnan",
      email: "adnan@solvedesk.app",
      role: "user",
      targetExam: "GATE CSE 2026",
      targetScore: "Top 100 Rank / 85+ Marks",
    },
    {
      id: "seed-user-admin",
      name: "Admin Watcher",
      email: "admin@solvedesk.app",
      role: "admin",
      targetExam: "SolveDesk Superuser",
      targetScore: "All Student Workspaces",
    },
  ];

  for (const acc of seedAccounts) {
    const existing = await sql`SELECT id FROM "user" WHERE email = ${acc.email} LIMIT 1`;
    if (existing.length === 0) {
      await sql`
        INSERT INTO "user" (id, name, email, email_verified, role, target_exam, target_score)
        VALUES (${acc.id}, ${acc.name}, ${acc.email}, TRUE, ${acc.role}, ${acc.targetExam}, ${acc.targetScore})
        ON CONFLICT (id) DO NOTHING
      `;

      await sql`
        INSERT INTO account (id, account_id, provider_id, user_id, password)
        VALUES (${`${acc.id}-cred`}, ${acc.id}, 'credential', ${acc.id}, ${hashed})
        ON CONFLICT (id) DO NOTHING
      `;
      console.log(`👤 Created ${acc.role} user: ${acc.email} (password: ${defaultPassword})`);
    }
  }
}

async function main() {
  await ensureSchema();
  await ensureDefaultUsers();
  const users = await sql`SELECT id, name, email FROM "user"`;

  console.log(`Found ${users.length} user(s). Seeding academic hierarchy & PYQs...`);

  for (const u of users) {
    const data = buildSeedData(u.id);

    for (const c of data.coursesData) {
      await sql`
        INSERT INTO courses (id, user_id, title, category, description)
        VALUES (${c.id}, ${u.id}, ${c.title}, ${c.category}, ${c.description})
        ON CONFLICT (id) DO NOTHING
      `;
    }

    for (const s of data.subjectsData) {
      await sql`
        INSERT INTO subjects (id, course_id, user_id, name, code, notes_markdown, lmr_markdown)
        VALUES (${s.id}, ${s.courseId}, ${u.id}, ${s.name}, ${s.code}, ${s.notesMarkdown}, ${s.lmrMarkdown})
        ON CONFLICT (id) DO NOTHING
      `;
    }

    for (const tn of data.topicNotesData) {
      await sql`
        INSERT INTO subject_notes (id, subject_id, user_id, unit_name, title, content_markdown)
        VALUES (${tn.id}, ${tn.subjectId}, ${u.id}, ${tn.unitName}, ${tn.title}, ${tn.contentMarkdown})
        ON CONFLICT (id) DO UPDATE SET unit_name = EXCLUDED.unit_name
      `;
    }

    for (const f of data.formulasData) {
      await sql`
        INSERT INTO formulas (id, subject_id, title, latex_formula, description)
        VALUES (${f.id}, ${f.subjectId}, ${f.title}, ${f.latexFormula}, ${f.description})
        ON CONFLICT (id) DO NOTHING
      `;
    }

    for (const p of data.papersData) {
      await sql`
        INSERT INTO papers (id, user_id, subject_id, title, exam_year, subject, total_questions, pdf_url)
        VALUES (${p.id}, ${u.id}, ${p.subjectId}, ${p.title}, ${p.examYear}, ${p.subject}, ${p.totalQuestions}, ${p.pdfUrl})
        ON CONFLICT (id) DO NOTHING
      `;
    }

    for (const q of data.questionsData) {
      await sql`
        INSERT INTO questions (id, paper_id, question_number, page_number, prompt_text, status)
        VALUES (${q.id}, ${q.paperId}, ${q.questionNumber}, ${q.pageNumber}, ${q.promptText}, ${q.status})
        ON CONFLICT (id) DO NOTHING
      `;

      await sql`
        INSERT INTO notes (id, question_id, paper_id, solution_markdown, lmr_markdown)
        VALUES (${`${q.id}-note`}, ${q.id}, ${q.paperId}, ${q.solutionMarkdown}, ${q.lmrMarkdown})
        ON CONFLICT (question_id) DO NOTHING
      `;
    }

    console.log(`✅ Seeded courses, subjects, topic notes, formulas, papers, and questions for ${u.email}`);
  }

  await sql.end();
}

main().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
