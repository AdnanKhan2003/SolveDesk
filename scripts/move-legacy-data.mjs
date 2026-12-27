// Moves the data of the old papers/questions app into the course hierarchy schema, in the same database.
// Steps, risks and the way back: docs/move-legacy-data.md
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import postgres from "postgres";

const AUTH_TABLES = ["user", "account", "session", "verification"];
const CONTENT_TABLES = ["courses", "subjects", "subject_notes", "papers", "questions", "notes", "formulas"];
const OLD_TABLES = [...AUTH_TABLES, ...CONTENT_TABLES];
// rows here come and go by themselves, so they never count as data created after the copy
const EPHEMERAL = ["session", "verification", "rate_limits"];
const MIGRATIONS = "drizzle.__drizzle_migrations";
const MAX_NOTE = 200_000; // noteUpsertSchema: a longer note could be read but never saved again
const MAX_PDF_BYTES = 25 * 1024 * 1024;
const STEPS = ["status", "prepare", "copy", "copy-pdfs", "undo"];
const USAGE = `Usage: node --env-file=.env.local scripts/move-legacy-data.mjs <${STEPS.join("|")}> [--yes] [--owner=<email>] [--force]`;

class Rehearsal extends Error {}

const exists = async (sql, name) => (await sql`select to_regclass(${name}) is not null as ok`)[0].ok;
const count = async (sql, name) => (await sql`select count(*)::int as n from ${sql(name)}`)[0].n;

const tablesIn = (sql, schema) => sql`
  select c.relname as name, c.relrowsecurity as rls
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = ${schema} and c.relkind in ('r', 'p') and c.relname not like '\\_move\\_%'
    and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
  order by c.relname`;

const enumsIn = (sql, schema) => sql`
  select t.typname as name from pg_type t join pg_namespace n on n.oid = t.typnamespace
  where n.nspname = ${schema} and t.typtype = 'e'
    and not exists (select 1 from pg_depend d where d.objid = t.oid and d.deptype = 'e')
  order by t.typname`;

async function fingerprint(sql, name) {
  const [row] = await sql`
    select count(*)::int as rows, md5(coalesce(string_agg(md5(t::text), '' order by t.id collate "C"), '')) as digest
    from ${sql(name)} t`;
  return { rows: row.rows, digest: row.digest };
}

async function readState(sql) {
  if (await exists(sql, "legacy._move_log")) {
    const log = Object.fromEntries((await sql`select step, details from legacy._move_log`).map((r) => [r.step, r.details]));
    if (log.copy) return { name: "copied", log };
    return { name: (await exists(sql, "public.programs")) ? "migrated" : "prepared", log };
  }
  if ((await sql`select 1 from pg_namespace where nspname = 'legacy'`).length > 0) return { name: "foreign-legacy" };
  if (await exists(sql, "public.papers")) return { name: "old" };
  return { name: (await exists(sql, "public.programs")) ? "new" : "empty" };
}

const EXPLAIN = {
  old: "old app tables in public. Next: prepare",
  prepared: "old tables are parked in schema legacy, public is empty. Next: pnpm db:migrate (or undo)",
  migrated: "old tables are in legacy, the new tables exist. Next: copy (or undo)",
  copied: "data is copied to the new tables, the originals are in legacy. Next: copy-pdfs (or undo)",
  new: "new schema without a legacy schema. Nothing to move",
  empty: "no SolveDesk tables",
  "foreign-legacy": "a schema named legacy exists that this script did not create. Rename it first",
};

const serialize = (tx) => tx`select pg_advisory_xact_lock(hashtext('solvedesk-move-legacy-data'))`;

async function printTables(sql, schema, log) {
  for (const t of await tablesIn(sql, schema)) {
    log(`  ${`${schema}.${t.name}`.padEnd(26)}${String(await count(sql, `${schema}.${t.name}`)).padStart(6)} rows   RLS ${t.rls ? "on" : "off"}`);
  }
}

async function status({ sql, log }) {
  await sql.begin("read only", async (tx) => {
    const state = await readState(tx);
    log(`State: ${state.name} (${EXPLAIN[state.name]})`);
    await printTables(tx, "public", log);
    if (state.log) await printTables(tx, "legacy", log);
    if (await exists(tx, MIGRATIONS)) log(`  migrations applied: ${await count(tx, MIGRATIONS)}`);
    if (state.name !== "copied") return;
    const waiting = await pdfsToCopy(tx);
    log(`  PDFs still to copy: ${waiting.length}`);
    for (const c of await changesSinceCopy(tx)) log(`  changed since the copy: ${describeChange(c)}`);
  });
}

async function prepare({ sql, log, yes }) {
  await sql.begin(async (tx) => {
    await serialize(tx);
    const state = await readState(tx);
    if (state.log) return log("Already prepared, nothing to do.");
    if (state.name !== "old") throw new Error(`Cannot prepare: ${EXPLAIN[state.name]}`);

    const present = (await tablesIn(tx, "public")).map((t) => t.name);
    const missing = OLD_TABLES.filter((t) => !present.includes(t));
    const unknown = present.filter((t) => !OLD_TABLES.includes(t));
    const enums = (await enumsIn(tx, "public")).map((t) => t.name);
    if (missing.length) throw new Error(`Cannot prepare: old tables missing from public: ${missing.join(", ")}`);
    if (unknown.length) throw new Error(`Cannot prepare: tables this script does not know: ${unknown.join(", ")}`);
    if (enums.length) throw new Error(`Cannot prepare: enum types in public may collide with the migrations: ${enums.join(", ")}`);
    if ((await exists(tx, MIGRATIONS)) && (await count(tx, MIGRATIONS)) > 0) {
      throw new Error(`Cannot prepare: ${MIGRATIONS} already has rows, so db:migrate would skip migrations`);
    }
    // migration 0003 drops tables by bare name
    const [{ reachable }] = await tx`select 'legacy' = any(string_to_array(replace(current_setting('search_path'), ' ', ''), ',')) as reachable`;
    if (reachable) throw new Error("Cannot prepare: search_path contains legacy, migration 0003 would drop the old tables");

    await printTables(tx, "public", log);
    if (!yes) return log("Nothing changed. Add --yes to move these tables to schema legacy.");

    await tx`set local lock_timeout = '10s'`;
    await tx`lock table ${tx(OLD_TABLES.map((t) => `public.${t}`))} in access exclusive mode`;
    const tables = {};
    for (const t of OLD_TABLES) tables[t] = await fingerprint(tx, `public.${t}`);
    await tx`create schema legacy`;
    for (const t of OLD_TABLES) await tx`alter table ${tx(`public.${t}`)} set schema legacy`;
    await tx`create table legacy._move_log (step text primary key, details jsonb not null, at timestamptz not null default now())`;
    // one row per new row, so undo can tell what was added or edited after the copy
    await tx`create table legacy._move_rows (table_name text, id text, digest text not null, primary key (table_name, id))`;
    await tx`create table legacy._move_sources (source_table text, source_id text, target_table text, target_id text,
      primary key (source_table, source_id, target_table, target_id))`;
    for (const t of OLD_TABLES) {
      if ((await fingerprint(tx, `legacy.${t}`)).digest !== tables[t].digest) throw new Error(`legacy.${t} differs after the move`);
    }
    await tx`insert into legacy._move_log (step, details) values ('prepare', ${tx.json({ tables })})`;
    log("Moved 11 tables to schema legacy. Next: pnpm db:migrate");
  });
}

const cut = (text, max) => Array.from(text).slice(0, max).join("");
// prompts were plain text in the old app; escaped, "$5", "<b>" and "10^3" stay readable as Markdown
const plainToMarkdown = (text) => text.replace(/[\\`*_{}[\]<>#$~|!&]/g, "\\$&").replace(/\r?\n/g, "  \n");

function examYearOf(text) {
  const years = new Set((text.match(/(?<!\d)\d{4}(?!\d)/g) ?? []).map(Number));
  const plausible = [...years].filter((y) => y >= 1950 && y <= new Date().getFullYear() + 1);
  return plausible.length === 1 ? plausible[0] : null;
}

async function copyContent(tx, { ownerId, notes, problems }) {
  const written = {};
  const mustContain = [];
  const rows = {};
  for (const t of CONTENT_TABLES) rows[t] = await tx`select * from ${tx(`legacy.${t}`)} order by created_at, id`;
  const byId = Object.fromEntries(CONTENT_TABLES.map((t) => [t, new Map(rows[t].map((r) => [r.id, r]))]));

  const insert = async (table, row) => {
    await tx`insert into ${tx(`public.${table}`)} ${tx(row)}`;
    written[table] = (written[table] ?? 0) + 1;
  };
  const map = (sourceTable, sourceId, targetTable, targetId) => tx`
    insert into legacy._move_sources values (${sourceTable}, ${sourceId}, ${targetTable}, ${targetId}) on conflict do nothing`;
  const used = new Set();
  // old ids are kept where the new routes accept them, so a row can be followed from one schema to the other
  const keepId = (id) => {
    if (used.has(id) || !/^[a-zA-Z0-9_-]{1,100}$/.test(id)) return randomUUID();
    used.add(id);
    return id;
  };
  const times = (row) => ({ created_at: row.created_at, updated_at: row.updated_at });
  const fit = (value, max, what) => {
    const text = value.trim() || "Untitled";
    const short = cut(text, max);
    if (short !== text) notes.push(`${what}: title shortened to ${max} characters, was "${text}"`);
    return short;
  };
  const unique = (taken, name, max, what) => {
    let result = name;
    for (let n = 2; taken.has(result); n++) result = `${cut(name, max - 6)} (${n})`;
    if (result !== name) notes.push(`${what}: "${name}" already exists there, renamed to "${result}"`);
    taken.add(result);
    return result;
  };

  const programs = new Map(); // "course|owner"
  const subjects = new Map(); // "subject|owner"
  const courseNames = new Map(); // "owner|exam" -> names in use

  async function newProgram(owner, id, course, exam, ts) {
    const key = `${owner}|${exam}`;
    if (!courseNames.has(key)) courseNames.set(key, new Set());
    const title = unique(courseNames.get(key), course, 120, `course ${id}`);
    const program = { id, owner, semesterId: randomUUID(), subjectNames: new Set(), subjects: 0 };
    const yearId = randomUUID();
    await insert("programs", { id, user_id: owner, course: title, exam, ...ts });
    await insert("years", { id: yearId, user_id: owner, program_id: id, number: 1, label: "Year 1", ...ts });
    await insert("semesters", { id: program.semesterId, user_id: owner, year_id: yearId, number: 1, label: "Semester 1", ...ts });
    return program;
  }

  async function programFor(course, owner) {
    const key = `${course.id}|${owner}`;
    if (!programs.has(key)) {
      const category = course.category.trim() || "exam";
      const exam = category[0].toUpperCase() + category.slice(1);
      const id = keepId(course.id);
      programs.set(key, await newProgram(owner, id, fit(course.title, 120, `course ${course.id}`), exam, times(course)));
      const mine = !course.user_id || course.user_id === owner;
      programs.get(key).description = mine && course.description?.trim() ? course : null;
      await map("courses", course.id, "programs", id);
    }
    return programs.get(key);
  }

  async function newSubject(program, id, name, code, ts) {
    const subject = { id, owner: program.owner, name, lessons: 0, units: new Map() };
    await insert("subjects", {
      id,
      user_id: program.owner,
      semester_id: program.semesterId,
      name: unique(program.subjectNames, name, 160, `subject ${id}`),
      code,
      position: program.subjects++,
      ...ts,
    });
    return subject;
  }

  // the new app has one owner per tree, so another user's content in a subject gets that user's own copy of the subject
  async function subjectFor(subject, owner) {
    const key = `${subject.id}|${owner}`;
    if (!subjects.has(key)) {
      const program = await programFor(byId.courses.get(subject.course_id), owner);
      const id = keepId(subject.id);
      if (id !== subject.id) notes.push(`subject ${subject.id}: extra or renamed copy ${id} for user ${owner}`);
      const created = await newSubject(program, id, fit(subject.name, 160, `subject ${subject.id}`), subject.code?.trim() || null, times(subject));
      subjects.set(key, created);
      await map("subjects", subject.id, "subjects", id);
      if (program.description) {
        const course = program.description;
        program.description = null;
        await addLesson(created, { title: "About this course", body: course.description, ts: times(course), source: `course ${course.id}` });
      }
    }
    return subjects.get(key);
  }

  async function addLesson(subject, { id = randomUUID(), title, body, unitId = null, ts, source }) {
    await insert("lessons", { id, user_id: subject.owner, subject_id: subject.id, unit_id: unitId, title, position: subject.lessons++, ...ts });
    if (!body.trim()) return { lessonId: id, noteId: null };
    const noteId = randomUUID();
    await insert("notes", { id: noteId, user_id: subject.owner, kind: "notes", lesson_id: id, body_markdown: body, ...ts });
    if (body.length > MAX_NOTE) notes.push(`${source}: note has ${body.length} characters, the editor cannot save more than ${MAX_NOTE}`);
    for (const [, url] of body.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)/g)) {
      if (!/^(https?:\/\/|data:image\/)/i.test(url)) notes.push(`${source}: image "${cut(url, 80)}" has no absolute address and will not show`);
    }
    return { lessonId: id, noteId };
  }

  const courseOwner = (c) => c.user_id ?? ownerId;
  const subjectOwner = (s) => s.user_id ?? courseOwner(byId.courses.get(s.course_id));
  const paperOwner = (p) => p.user_id ?? (p.subject_id ? subjectOwner(byId.subjects.get(p.subject_id)) : ownerId);

  for (const c of rows.courses) if (courseOwner(c)) await programFor(c, courseOwner(c));

  for (const s of rows.subjects) {
    if (!subjectOwner(s)) {
      // its owned notes and papers would still bring the subject over, but not its own text
      if (s.notes_markdown.trim() || s.lmr_markdown.trim()) problems.push(`subjects: ${s.id} has text of its own but no owner`);
      continue;
    }
    const target = await subjectFor(s, subjectOwner(s));
    for (const [title, body] of [["Subject notes", s.notes_markdown], ["Last minute revision", s.lmr_markdown]]) {
      if (!body.trim()) continue;
      const { lessonId, noteId } = await addLesson(target, { title, body, ts: times(s), source: `subject ${s.id}` });
      mustContain.push([`subject ${s.id}`, noteId, body]);
      await map("subjects", s.id, "lessons", lessonId);
    }
  }

  for (const n of rows.subject_notes) {
    const parent = byId.subjects.get(n.subject_id);
    const owner = n.user_id ?? subjectOwner(parent);
    if (!owner) continue;
    const target = await subjectFor(parent, owner);
    const unitName = n.unit_name.trim();
    if (unitName && !target.units.has(unitName)) {
      const unitId = randomUUID();
      await insert("units", { id: unitId, user_id: owner, subject_id: target.id, title: unitName, position: target.units.size, ...times(n) });
      target.units.set(unitName, unitId);
    }
    const { lessonId, noteId } = await addLesson(target, {
      id: keepId(n.id),
      title: fit(n.title, 200, `subject note ${n.id}`),
      body: n.content_markdown,
      unitId: target.units.get(unitName) ?? null,
      ts: times(n),
      source: `subject note ${n.id}`,
    });
    if (noteId) mustContain.push([`subject note ${n.id}`, noteId, n.content_markdown]);
    await map("subject_notes", n.id, "lessons", lessonId);
  }

  const noteOfQuestion = new Map(rows.notes.map((n) => [n.question_id, n]));
  const lessonOfQuestion = new Map();
  const paperPlaces = new Map();
  const naturally = new Intl.Collator("en", { numeric: true });

  // a paper without a subject row still names its subject as text
  async function subjectByName(paper, owner) {
    const name = fit(paper.subject, 160, `paper ${paper.id} subject`);
    const mine = [...subjects.values()].filter((s) => s.owner === owner);
    const match = mine.find((s) => s.name.toLowerCase() === name.toLowerCase());
    if (match) return match;
    let program = [...programs.values()].find((p) => p.owner === owner);
    if (!program) {
      program = await newProgram(owner, randomUUID(), "Imported papers", "Exam", times(paper));
      programs.set(program.id, program);
    }
    const created = await newSubject(program, randomUUID(), name, null, times(paper));
    subjects.set(created.id, created);
    notes.push(`paper ${paper.id}: had no subject, placed in new subject "${name}"`);
    return created;
  }

  for (const p of rows.papers) {
    const owner = paperOwner(p);
    if (!owner) continue;
    const subject = p.subject_id ? await subjectFor(byId.subjects.get(p.subject_id), owner) : await subjectByName(p, owner);
    const resourceId = keepId(p.id);
    const examYear = examYearOf(p.exam_year);
    await insert("resources", {
      id: resourceId,
      user_id: owner,
      subject_id: subject.id,
      title: fit(p.title, 200, `paper ${p.id}`),
      kind: "pyq",
      exam_year: examYear,
      ...times(p),
    });
    await insert("resource_links", { id: randomUUID(), user_id: owner, resource_id: resourceId, subject_id: subject.id, ...times(p) });
    await map("papers", p.id, "resources", resourceId);
    if (p.pdf_annotations && !p.pdf_url?.trim()) notes.push(`paper ${p.id}: has annotations but no PDF, they stay in legacy.papers`);

    const place = { subject, firstLesson: null };
    paperPlaces.set(p.id, place);
    const questions = rows.questions
      .filter((q) => q.paper_id === p.id)
      .sort((a, b) => naturally.compare(a.question_number, b.question_number) || a.page_number - b.page_number);
    if (!questions.length) {
      if (p.exam_year.trim() !== String(examYear)) notes.push(`paper ${p.id}: exam text "${p.exam_year}" became year ${examYear ?? "(none)"}`);
      continue;
    }

    const head = `**Exam:** ${plainToMarkdown(p.exam_year)} · **Subject:** ${plainToMarkdown(p.subject)} · **Total questions:** ${p.total_questions}`;
    const parts = [{ body: head, questions: [], texts: [] }];
    for (const q of questions) {
      const n = noteOfQuestion.get(q.id);
      const prompt = plainToMarkdown(q.prompt_text ?? "");
      const texts = [prompt, n?.solution_markdown ?? "", n?.lmr_markdown ?? ""];
      const section = [
        `## ${plainToMarkdown(q.question_number.trim() || "Question")}`,
        `Page ${q.page_number} · Status: ${plainToMarkdown(q.status)}`,
        texts[0].trim() && texts[0],
        texts[1].trim() && `### Solution\n\n${texts[1]}`,
        texts[2].trim() && `### Revision\n\n${texts[2]}`,
      ].filter(Boolean).join("\n\n");
      if (parts.at(-1).questions.length && parts.at(-1).body.length + section.length + 2 > MAX_NOTE) parts.push({ body: head, questions: [], texts: [] });
      parts.at(-1).body += `\n\n${section}`;
      parts.at(-1).questions.push(q);
      parts.at(-1).texts.push(...texts.filter((t) => t.trim()));
      if (q.snip_coords) notes.push(`question ${q.id}: crop rectangle has no place in the new app, it stays in legacy.questions`);
    }
    for (const [i, part] of parts.entries()) {
      const { lessonId, noteId } = await addLesson(subject, {
        title: fit(`${parts.length > 1 ? `Solutions ${i + 1}` : "Solutions"}: ${p.title.trim()}`, 200, `paper ${p.id} lesson`),
        body: part.body,
        ts: times(p),
        source: `paper ${p.id}`,
      });
      place.firstLesson ??= lessonId;
      await map("papers", p.id, "lessons", lessonId);
      for (const text of part.texts) mustContain.push([`paper ${p.id}`, noteId, text]);
      for (const q of part.questions) {
        lessonOfQuestion.set(q.id, lessonId);
        await map("questions", q.id, "lessons", lessonId);
        if (noteOfQuestion.has(q.id)) await map("notes", noteOfQuestion.get(q.id).id, "notes", noteId);
      }
    }
  }

  const formulaLessons = new Map();
  const positions = new Map();
  for (const f of rows.formulas) {
    const question = byId.questions.get(f.question_id);
    const place = paperPlaces.get(question?.paper_id ?? f.paper_id);
    let subject = place?.subject;
    if (!subject && f.subject_id) {
      const parent = byId.subjects.get(f.subject_id);
      if (subjectOwner(parent)) subject = await subjectFor(parent, subjectOwner(parent));
    }
    if (!subject) continue;
    let lessonId = lessonOfQuestion.get(f.question_id) ?? place?.firstLesson ?? formulaLessons.get(subject.id);
    if (!lessonId) {
      ({ lessonId } = await addLesson(subject, { title: "Formulas", body: "", ts: times(f), source: `formula ${f.id}` }));
      formulaLessons.set(subject.id, lessonId);
    }
    const position = positions.get(lessonId) ?? 0;
    positions.set(lessonId, position + 1);
    const id = keepId(f.id);
    await insert("formulas", {
      id,
      user_id: subject.owner,
      lesson_id: lessonId,
      title: fit(f.title, 200, `formula ${f.id}`),
      latex: f.latex_formula,
      description: f.description ?? "",
      position,
      ...times(f),
    });
    await map("formulas", f.id, "formulas", id);
  }

  for (const p of programs.values()) {
    if (p.description) notes.push(`course ${p.description.id}: has no subject to hold its description "${p.description.description}"`);
  }
  for (const [source, noteId, text] of mustContain) {
    const [row] = await tx`select strpos(body_markdown, ${text}) > 0 as ok from public.notes where id = ${noteId}`;
    if (!row?.ok) throw new Error(`${source}: text is missing from the new note ${noteId}`);
  }
  return written;
}

async function copyAuth(tx, written) {
  for (const t of AUTH_TABLES) {
    const columns = (schema) => tx`
      select column_name as name from information_schema.columns
      where table_schema = ${schema} and table_name = ${t} order by ordinal_position`;
    const target = (await columns("public")).map((c) => c.name);
    const source = (await columns("legacy")).map((c) => c.name);
    const lost = source.filter((c) => !target.includes(c));
    if (lost.length) throw new Error(`legacy.${t} has columns the new table lacks: ${lost.join(", ")}`);
    const result = await tx`insert into ${tx(`public.${t}`)} (${tx(source)}) select ${tx(source)} from ${tx(`legacy.${t}`)}`;
    written[t] = result.count;
    await tx`insert into legacy._move_sources select ${t}, id, ${t}, id from ${tx(`legacy.${t}`)}`;
  }
}

async function reconcile(tx, { written, notes, problems, log }) {
  log("Old table         rows read   carried over   not mapped");
  for (const t of OLD_TABLES) {
    const read = await count(tx, `legacy.${t}`);
    const missing = await tx`
      select o.id from ${tx(`legacy.${t}`)} o
      where not exists (select 1 from legacy._move_sources s where s.source_table = ${t} and s.source_id = o.id) order by o.id`;
    log(`  ${t.padEnd(16)}${String(read).padStart(9)}${String(read - missing.length).padStart(15)}${String(missing.length).padStart(13)}`);
    if (missing.length) problems.push(`${t} not mapped: ${missing.map((m) => m.id).join(", ")}`);
  }
  log("New table         rows written   rows found");
  for (const { name } of await tablesIn(tx, "public")) {
    if (name === "rate_limits") continue;
    const found = await count(tx, `public.${name}`);
    log(`  ${name.padEnd(16)}${String(written[name] ?? 0).padStart(12)}${String(found).padStart(13)}`);
    if (found !== (written[name] ?? 0)) problems.push(`${name}: wrote ${written[name] ?? 0} rows but found ${found}`);
  }
  for (const { target } of await tx`select distinct target_table as target from legacy._move_sources`) {
    const lost = await tx`
      select s.target_id as id from legacy._move_sources s
      where s.target_table = ${target} and not exists (select 1 from ${tx(`public.${target}`)} n where n.id = s.target_id)`;
    if (lost.length) problems.push(`${target}: mapped rows missing: ${lost.map((l) => l.id).join(", ")}`);
  }
  for (const n of notes) log(`  note: ${n}`);
  if (problems.length) {
    throw new Error(
      `Counts do not reconcile, nothing was copied:\n  ${problems.join("\n  ")}\nRows without any owner need --owner=<email of the user who should get them>.`
    );
  }
}

async function copy({ sql, log, yes, owner }) {
  try {
    await sql.begin(async (tx) => {
      await serialize(tx);
      const state = await readState(tx);
      if (state.name === "copied") return log("Already copied, nothing to do.");
      if (state.name !== "migrated") throw new Error(`Cannot copy: ${EXPLAIN[state.name]}`);
      const journal = JSON.parse(readFileSync(new URL("../drizzle/meta/_journal.json", import.meta.url), "utf8"));
      const applied = (await exists(tx, MIGRATIONS)) ? await count(tx, MIGRATIONS) : 0;
      if (applied !== journal.entries.length) {
        throw new Error(`Cannot copy: ${applied} of ${journal.entries.length} migrations are applied. Run pnpm db:migrate first`);
      }
      for (const { name } of await tablesIn(tx, "public")) {
        if (name !== "rate_limits" && (await count(tx, `public.${name}`)) > 0) throw new Error(`Cannot copy: public.${name} already has rows`);
      }
      let ownerId = null;
      if (owner) {
        [{ id: ownerId } = { id: null }] = await tx`select id from legacy.user where lower(email) = lower(${owner})`;
        if (!ownerId) throw new Error(`Cannot copy: no user with email ${owner}`);
      }

      const written = {};
      const notes = [];
      const problems = [];
      await copyAuth(tx, written);
      Object.assign(written, await copyContent(tx, { ownerId, notes, problems }));

      const legacyTables = await tablesIn(tx, "legacy");
      const publicTables = await tablesIn(tx, "public");
      if (legacyTables.some((t) => t.rls)) {
        // without this, tables that Supabase's public API could not read before would become readable
        for (const { name } of publicTables) await tx`alter table ${tx(`public.${name}`)} enable row level security`;
        notes.push("row level security was on for old tables, so it is now on for every new table; policies are not carried over");
      }
      await reconcile(tx, { written, notes, problems, log });

      for (const { name } of publicTables) {
        if (EPHEMERAL.includes(name)) continue;
        await tx`insert into legacy._move_rows select ${name}, t.id, md5(t::text) from ${tx(`public.${name}`)} t`;
      }
      await tx`insert into legacy._move_log (step, details) values ('copy', ${tx.json({ written, notes })})`;
      if (!yes) throw new Rehearsal();
      log("Copied. Next: copy-pdfs");
    });
  } catch (error) {
    if (!(error instanceof Rehearsal)) throw error;
    log("Rehearsal only: everything above was rolled back. Add --yes to keep it.");
  }
}

const pdfsToCopy = (sql) => sql`
  select p.id as paper_id, p.pdf_url, p.pdf_annotations, r.id, r.title
  from legacy._move_sources s
  join legacy.papers p on p.id = s.source_id
  join public.resources r on r.id = s.target_id
  where s.source_table = 'papers' and s.target_table = 'resources' and not r.has_file and trim(coalesce(p.pdf_url, '')) <> ''
  order by p.created_at, p.id`;

// Cloudinary accounts block public PDF links by default; the owner's key can still download the file
async function signedUrl(url) {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  const { hostname, pathname } = new URL(url);
  const [, name, type, rest] = pathname.match(/^\/([^/]+)\/image\/(upload)\/(?:v\d+\/)?(.+)\.pdf$/i) ?? [];
  if (hostname !== "res.cloudinary.com" || !cloud || name !== cloud) return null;
  const { v2 } = await import("cloudinary");
  return v2.utils.private_download_url(decodeURIComponent(rest), "pdf", {
    resource_type: "image", type, cloud_name: cloud, api_key: key, api_secret: secret, expires_at: Math.floor(Date.now() / 1000) + 300,
  });
}

async function download(url) {
  if (!/^https?:\/\//i.test(url)) throw new Error("not an http(s) address");
  let response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  const signed = response.status === 401 && (await signedUrl(url));
  if (signed) response = await fetch(signed, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`download answered ${response.status}`);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.length;
    if (size > MAX_PDF_BYTES) throw new Error("PDF is larger than 25 MB");
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") throw new Error("file is not a PDF");
  return bytes;
}

// same shape in both apps, except that the new one has no page rotations and rejects a whole document for one bad item
async function convertAnnotations(old) {
  const dropped = [];
  if (!old) return { doc: null, dropped };
  const { pdfAnnotationsSchema } = await import("../src/lib/validations/annotations.ts");
  const items = (Array.isArray(old.items) ? old.items : []).filter((item) => {
    const ok = pdfAnnotationsSchema.safeParse({ version: 1, items: [item] }).success;
    if (!ok) dropped.push(`annotation ${item?.id} does not fit the new format`);
    return ok;
  });
  for (const [page, angle] of Object.entries(old.pageRotations ?? {})) if (angle) dropped.push(`rotation ${angle}° of page ${page}`);
  const doc = pdfAnnotationsSchema.safeParse({ version: 1, items });
  if (!doc.success) return { doc: null, dropped: [...dropped, `all ${items.length} annotations: ${doc.error.issues[0].message}`] };
  return { doc: items.length ? doc.data : null, dropped };
}

async function copyPdfs({ sql, log, yes, upload }) {
  const state = await readState(sql);
  if (state.name !== "copied") throw new Error(`Cannot copy PDFs: ${EXPLAIN[state.name]}`);
  const pdfs = await pdfsToCopy(sql);
  if (!pdfs.length) return log("No PDFs left to copy.");
  for (const p of pdfs) log(`  "${p.title}": ${p.pdf_url} -> resources/${p.id}.pdf`);
  if (!yes) return log("Nothing changed. Add --yes to copy these PDFs. The old files are only read.");

  const put = upload ?? (await import("../src/lib/cloudinary.ts")).uploadPrivateFile;
  let failed = 0;
  for (const p of pdfs) {
    try {
      const bytes = await download(p.pdf_url.trim());
      const { doc, dropped } = await convertAnnotations(p.pdf_annotations);
      const [current] = await sql`select has_file from public.resources where id = ${p.id}`;
      if (!current || current.has_file) {
        log(`  skipped "${p.title}": it was deleted or got a PDF in the new app meanwhile`);
        continue;
      }
      await put(bytes, `resources/${p.id}.pdf`, "raw");
      await sql.begin(async (tx) => {
        const [{ digest }] = await tx`select md5(r::text) as digest from public.resources r where id = ${p.id} for update`;
        await tx`
          update public.resources set has_file = true, file_version = file_version + 1, annotations = ${doc ? tx.json(doc) : null}
          where id = ${p.id}`;
        // keeps undo from reading this script's own change as an edit by the user
        await tx`
          update legacy._move_rows set digest = (select md5(r::text) from public.resources r where id = ${p.id})
          where table_name = 'resources' and id = ${p.id} and digest = ${digest}`;
      });
      log(`  copied "${p.title}" (${bytes.length} bytes, ${doc?.items.length ?? 0} annotations)`);
      for (const d of dropped) log(`    not carried over, still in legacy.papers: ${d}`);
    } catch (error) {
      failed++;
      log(`  FAILED "${p.title}": ${error?.message ?? error}`);
    }
  }
  if (failed) throw new Error(`${failed} of ${pdfs.length} PDFs were not copied. The old files are untouched, run copy-pdfs again to retry`);
}

async function changesSinceCopy(sql) {
  const changes = [];
  for (const { name } of await tablesIn(sql, "public")) {
    if (EPHEMERAL.includes(name)) continue;
    const [c] = await sql`
      select count(*) filter (where o.id is null)::int as added,
             count(*) filter (where n.id is null)::int as deleted,
             count(*) filter (where o.digest <> n.digest)::int as edited
      from (select id, digest from legacy._move_rows where table_name = ${name}) o
      full join (select t.id, md5(t::text) as digest from ${sql(`public.${name}`)} t) n on n.id = o.id`;
    if (c.added || c.deleted || c.edited) changes.push({ name, ...c });
  }
  return changes;
}

const describeChange = (c) => `${c.name}: ${c.added} added, ${c.edited} edited, ${c.deleted} deleted`;

async function undo({ sql, log, yes, force }) {
  await sql.begin(async (tx) => {
    await serialize(tx);
    const state = await readState(tx);
    if (state.name === "old") return log("The old tables are already in public, nothing to undo.");
    if (!state.log) throw new Error(`Cannot undo: ${EXPLAIN[state.name]}`);

    await tx`set local lock_timeout = '10s'`;
    const current = (await tablesIn(tx, "public")).map((t) => t.name);
    // locked before the check, so nothing can be written between the check and the move
    if (yes && current.length) await tx`lock table ${tx(current.map((t) => `public.${t}`))} in access exclusive mode`;
    await printTables(tx, "public", log);
    await printTables(tx, "legacy", log);
    const changes = await changesSinceCopy(tx);
    for (const c of changes) log(`  changed since the copy: ${describeChange(c)}`);
    if (changes.length && !force) {
      throw new Error("Refusing to undo: the new tables hold work done after the copy. --force parks it in another schema and goes back anyway");
    }
    if (!yes) return log("Nothing changed. Add --yes to put the old tables back.");

    const parked = `undone_${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}`;
    await tx`create schema ${tx(parked)}`;
    for (const t of current) await tx`alter table ${tx(`public.${t}`)} set schema ${tx(parked)}`;
    for (const { name } of await enumsIn(tx, "public")) await tx`alter type ${tx(`public.${name}`)} set schema ${tx(parked)}`;
    // otherwise a later db:migrate would believe the new tables still exist
    if (await exists(tx, MIGRATIONS)) await tx`alter table ${tx(MIGRATIONS)} set schema ${tx(parked)}`;
    for (const t of OLD_TABLES) await tx`alter table ${tx(`legacy.${t}`)} set schema public`;
    for (const t of ["_move_log", "_move_rows", "_move_sources"]) await tx`alter table ${tx(`legacy.${t}`)} set schema ${tx(parked)}`;
    await tx`drop schema legacy`;

    for (const t of OLD_TABLES) {
      const now = await fingerprint(tx, `public.${t}`);
      const before = state.log.prepare.tables[t];
      const same = now.digest === before.digest;
      log(`  restored ${t.padEnd(14)}${String(now.rows).padStart(6)} rows, ${same ? "identical to before" : `DIFFERENT from before (${before.rows} rows then)`}`);
    }
    log(`The old tables are back in public. The new ones are kept in schema ${parked}.`);
  });
}

export async function main(argv, { url = process.env.DATABASE_URL, upload, log = console.log } = {}) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { yes: { type: "boolean" }, force: { type: "boolean" }, owner: { type: "string" } },
  });
  const [step] = positionals;
  if (positionals.length !== 1 || !STEPS.includes(step)) throw new Error(USAGE);
  if (!url) throw new Error(`DATABASE_URL is not set.\n${USAGE}`);
  const target = new URL(url);
  log(`${step} on ${target.hostname}:${target.port || 5432}${target.pathname} as ${decodeURIComponent(target.username)}`);

  const sql = postgres(url, {
    max: 1,
    // same reasons as src/db/index.ts: Supabase's pooler
    prepare: false,
    max_pipeline: 1,
    onnotice: () => {},
    // timestamps stay text: as Date objects they would shift by this machine's time zone
    types: { timestamp: { to: 1114, from: [1114], serialize: String, parse: String } },
  });
  try {
    const run = { status, prepare, copy, "copy-pdfs": copyPdfs, undo }[step];
    await run({ sql, log, upload, ...values });
  } finally {
    await sql.end();
  }
}

if (import.meta.main) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
