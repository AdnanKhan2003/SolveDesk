// Seeds two local demo accounts with a sample course hierarchy.
// Run `pnpm db:migrate` first: this script only inserts rows, it never creates tables.
// It only touches the two demo accounts below; other users' data is never read or changed.
import { randomBytes, randomUUID } from "node:crypto";
import dotenv from "dotenv";
import postgres from "postgres";
import { hashPassword } from "better-auth/crypto";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to seed demo accounts with NODE_ENV=production.");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is missing in .env.local or .env");
  process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} });

function makeSlug(label, taken) {
  const base = label
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 160)
    .replace(/-+$/g, "") || "item";
  let slug = base;
  for (let suffix = 2; taken.has(slug); suffix += 1) {
    const tail = `-${suffix}`;
    slug = `${base.slice(0, 180 - tail.length).replace(/-+$/g, "")}${tail}`;
  }
  taken.add(slug);
  return slug;
}

const DEMO_ACCOUNTS = [
  { email: "demo@solvedesk.test", name: "Demo Student", role: "user", targetExam: "GATE CSE 2026" },
  { email: "admin@solvedesk.test", name: "Demo Admin", role: "admin", targetExam: "SolveDesk admin" },
];

const COURSES = [
  {
    course: "MCA",
    exam: "University semester exams",
    years: [
      {
        number: 1,
        semesters: [
          {
            number: 1,
            subjects: [
              {
                name: "Operating Systems",
                code: "MCA-201",
                units: ["Unit 1: Processes", "Unit 2: Memory"],
                syllabus: "## Unit 1: Processes\n- Process states, PCB\n- CPU scheduling\n\n## Unit 2: Memory\n- Paging, segmentation\n- Virtual memory, page replacement",
                lessons: [
                  {
                    title: "CPU Scheduling",
                    unit: "Unit 1: Processes",
                    status: "done",
                    notes:
                      "# CPU Scheduling\n\n- **FCFS** suffers from the convoy effect.\n- **SJF** is optimal for average waiting time but needs burst estimates.\n- **Round Robin**: time quantum $q$; as $q \\to \\infty$ it becomes FCFS.",
                    formulas: [
                      { title: "Turnaround time", latex: "TAT = CT - AT", description: "Completion time minus arrival time." },
                      { title: "Waiting time", latex: "WT = TAT - BT", description: "Turnaround time minus burst time." },
                    ],
                  },
                  {
                    title: "Deadlocks",
                    unit: "Unit 1: Processes",
                    status: "revise",
                    notes:
                      "# Deadlocks\n\nCoffman conditions (all four needed):\n\n1. Mutual exclusion\n2. Hold and wait\n3. No preemption\n4. Circular wait\n\n- [ ] Practise Banker's algorithm safety check",
                    formulas: [],
                  },
                  {
                    title: "Virtual Memory",
                    unit: "Unit 2: Memory",
                    status: "in_progress",
                    notes:
                      "# Virtual Memory\n\n**Belady's anomaly** occurs with FIFO, never with LRU or Optimal.\n\n$$EAT = (1 - p) \\cdot t_{mem} + p \\cdot t_{fault}$$",
                    formulas: [
                      { title: "Effective access time", latex: "EAT = (1-p)\\,t_{mem} + p\\,t_{fault}", description: "p is the page-fault rate." },
                    ],
                  },
                ],
              },
              {
                name: "Database Management Systems",
                code: "MCA-202",
                units: ["Unit 1: Relational model", "Unit 2: Transactions"],
                syllabus: "## Unit 1: Relational model\n- ER modelling\n- Normalisation up to BCNF\n\n## Unit 2: Transactions\n- Serialisability, 2PL",
                lessons: [
                  {
                    title: "Normalisation",
                    unit: "Unit 1: Relational model",
                    status: "revise",
                    notes:
                      "# Normalisation\n\n- **BCNF**: every non-trivial FD $X \\to Y$ has $X$ as a superkey.\n- 3NF allows $Y$ to be prime when $X$ is not a superkey.\n\n| Form | Removes |\n| --- | --- |\n| 2NF | Partial dependencies |\n| 3NF | Transitive dependencies |",
                    formulas: [],
                  },
                  {
                    title: "Concurrency Control",
                    unit: "Unit 2: Transactions",
                    status: "not_started",
                    notes: "# Concurrency Control\n\n- Conflict serialisable iff the precedence graph is acyclic.\n- **Strict 2PL** gives cascadeless, recoverable schedules.",
                    formulas: [],
                  },
                ],
              },
            ],
          },
          {
            number: 2,
            subjects: [
              {
                name: "Design & Analysis of Algorithms",
                code: "MCA-203",
                units: ["Unit 1: Paradigms", "Unit 2: Complexity"],
                syllabus: "## Unit 1: Paradigms\n- Divide and conquer, greedy, dynamic programming\n\n## Unit 2: Complexity\n- P, NP, NP-complete",
                lessons: [
                  {
                    title: "Shortest Paths",
                    unit: "Unit 1: Paradigms",
                    status: "in_progress",
                    notes:
                      "# Shortest Paths\n\n- **Dijkstra**: $O((V+E)\\log V)$, fails on negative edges.\n- **Bellman-Ford**: $O(VE)$, detects negative cycles.",
                    formulas: [{ title: "Master theorem (case 2)", latex: "T(n) = \\Theta(n^{\\log_b a} \\log n)", description: "When f(n) = Θ(n^{log_b a})." }],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    course: "B.Tech Computer Science",
    exam: "GATE CSE 2026",
    years: [
      {
        number: 3,
        semesters: [
          {
            number: 5,
            subjects: [
              {
                name: "Computer Networks",
                code: "CS-301",
                units: ["Unit 1: Data link", "Unit 2: Transport"],
                syllabus: "## Unit 1: Data link\n- Framing, sliding window\n\n## Unit 2: Transport\n- TCP congestion control",
                lessons: [
                  {
                    title: "Sliding Window Protocols",
                    unit: "Unit 1: Data link",
                    status: "not_started",
                    notes: "# Sliding Window\n\nStop-and-wait efficiency:\n\n$$\\eta = \\frac{1}{1 + 2a}, \\quad a = \\frac{T_p}{T_t}$$",
                    formulas: [{ title: "Stop-and-wait efficiency", latex: "\\eta = \\frac{1}{1+2a}", description: "a = propagation delay / transmission delay." }],
                  },
                  {
                    title: "TCP Congestion Control",
                    unit: "Unit 2: Transport",
                    status: "revise",
                    notes: "# TCP Congestion Control\n\n- Slow start grows `cwnd` exponentially up to `ssthresh`.\n- Then additive increase, multiplicative decrease (AIMD).",
                    formulas: [],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];

async function ensureUser(tx, account, passwordHash) {
  const [existing] = await tx`select id from "user" where email = ${account.email}`;
  if (existing) return { id: existing.id, created: false };

  const id = randomUUID();
  await tx`
    insert into "user" (id, name, email, email_verified, role, target_exam)
    values (${id}, ${account.name}, ${account.email}, true, ${account.role}, ${account.targetExam})
  `;
  await tx`
    insert into account (id, account_id, provider_id, user_id, password)
    values (${randomUUID()}, ${id}, 'credential', ${id}, ${passwordHash})
  `;
  return { id, created: true };
}

async function seedHierarchy(tx, userId) {
  // re-running replaces this demo user's courses; cascades remove everything under them
  await tx`delete from hierarchy_route_aliases where user_id = ${userId}`;
  await tx`delete from programs where user_id = ${userId}`;

  const courseSlugs = new Set();
  for (const c of COURSES) {
    const programId = randomUUID();
    const courseSlug = makeSlug(`${c.course} ${c.exam}`, courseSlugs);
    await tx`insert into programs (id, user_id, course, exam, slug) values (${programId}, ${userId}, ${c.course}, ${c.exam}, ${courseSlug})`;

    const yearSlugs = new Set();
    for (const y of c.years) {
      const yearId = randomUUID();
      const yearLabel = `Year ${y.number}`;
      const yearSlug = makeSlug(yearLabel, yearSlugs);
      await tx`insert into years (id, user_id, program_id, number, label, slug) values (${yearId}, ${userId}, ${programId}, ${y.number}, ${yearLabel}, ${yearSlug})`;

      const semesterSlugs = new Set();
      for (const s of y.semesters) {
        const semesterId = randomUUID();
        const semesterLabel = `Semester ${s.number}`;
        const semesterSlug = makeSlug(semesterLabel, semesterSlugs);
        await tx`insert into semesters (id, user_id, year_id, number, label, slug) values (${semesterId}, ${userId}, ${yearId}, ${s.number}, ${semesterLabel}, ${semesterSlug})`;

        const subjectSlugs = new Set();
        for (const [subjectPos, subj] of s.subjects.entries()) {
          const subjectId = randomUUID();
          const subjectSlug = makeSlug(subj.name, subjectSlugs);
          await tx`
            insert into subjects (id, user_id, semester_id, name, slug, code, position)
            values (${subjectId}, ${userId}, ${semesterId}, ${subj.name}, ${subjectSlug}, ${subj.code}, ${subjectPos})
          `;
          await tx`
            insert into notes (id, user_id, kind, subject_id, body_markdown)
            values (${randomUUID()}, ${userId}, 'syllabus', ${subjectId}, ${subj.syllabus})
          `;

          const unitIds = new Map();
          const unitSlugs = new Set();
          for (const [unitPos, title] of subj.units.entries()) {
            const unitId = randomUUID();
            const unitSlug = makeSlug(title, unitSlugs);
            await tx`
              insert into units (id, user_id, subject_id, title, slug, position)
              values (${unitId}, ${userId}, ${subjectId}, ${title}, ${unitSlug}, ${unitPos})
            `;
            unitIds.set(title, unitId);
          }

          const lessonSlugs = new Set();
          for (const [lessonPos, lesson] of subj.lessons.entries()) {
            const lessonId = randomUUID();
            const lessonSlug = makeSlug(lesson.title, lessonSlugs);
            await tx`
              insert into lessons (id, user_id, subject_id, unit_id, title, slug, position, status)
              values (${lessonId}, ${userId}, ${subjectId}, ${unitIds.get(lesson.unit)}, ${lesson.title}, ${lessonSlug}, ${lessonPos}, ${lesson.status})
            `;
            await tx`
              insert into notes (id, user_id, kind, lesson_id, body_markdown)
              values (${randomUUID()}, ${userId}, 'notes', ${lessonId}, ${lesson.notes})
            `;
            for (const [formulaPos, f] of lesson.formulas.entries()) {
              await tx`
                insert into formulas (id, user_id, lesson_id, title, latex, description, position)
                values (${randomUUID()}, ${userId}, ${lessonId}, ${f.title}, ${f.latex}, ${f.description}, ${formulaPos})
              `;
            }
          }
        }
      }
    }
  }
}

async function main() {
  // no fixed default: a known password on a seeded admin is a backdoor if this ever runs against a shared DB
  const password = process.env.SEED_PASSWORD || randomBytes(12).toString("base64url");
  const passwordHash = await hashPassword(password);

  const created = [];
  await sql.begin(async (tx) => {
    for (const account of DEMO_ACCOUNTS) {
      const user = await ensureUser(tx, account, passwordHash);
      if (user.created) created.push(account.email);
      await seedHierarchy(tx, user.id);
      console.log(`Seeded demo courses for ${account.email} (${account.role})`);
    }
  });

  if (created.length > 0) {
    console.log(`Created ${created.join(", ")} with password: ${password}`);
  } else {
    console.log("Demo accounts already existed; their passwords were not changed.");
  }
}

main()
  .catch((err) => {
    console.error("Seed failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => sql.end());
