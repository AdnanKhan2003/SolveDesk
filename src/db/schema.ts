import {
  pgTable,
  pgEnum,
  text,
  timestamp,
  boolean,
  integer,
  varchar,
  jsonb,
  index,
  unique,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { PdfAnnotationDocument } from "../lib/validations/annotations";

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("user"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
  targetExam: text("target_exam").default("GATE CSE 2025"),
  targetScore: text("target_score").default("Top 100 Rank / 85+ Marks"),
  examDate: timestamp("exam_date"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  impersonatedBy: text("impersonated_by"),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
});

export const lessonStatus = pgEnum("lesson_status", ["not_started", "in_progress", "done", "revise"]);
export const resourceKind = pgEnum("resource_kind", ["pyq", "syllabus", "textbook", "other"]);
export const noteKind = pgEnum("note_kind", ["notes", "syllabus"]);
export const assetSource = pgEnum("asset_source", ["snip", "upload"]);

const ownerColumn = () =>
  text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

const timestamps = {
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
};

export const programs = pgTable(
  "programs",
  {
    id: text("id").primaryKey(),
    userId: ownerColumn(),
    course: varchar("course", { length: 120 }).notNull(),
    exam: varchar("exam", { length: 120 }).notNull(),
    slug: varchar("slug", { length: 180 }).notNull(),
    ...timestamps,
  },
  (t) => [
    index("programs_user_id_idx").on(t.userId),
    unique("programs_user_course_exam_uq").on(t.userId, t.course, t.exam),
    unique("programs_user_slug_uq").on(t.userId, t.slug),
  ]
);

export const years = pgTable(
  "years",
  {
    id: text("id").primaryKey(),
    userId: ownerColumn(),
    programId: text("program_id")
      .notNull()
      .references(() => programs.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    label: varchar("label", { length: 80 }).notNull(),
    slug: varchar("slug", { length: 180 }).notNull(),
    ...timestamps,
  },
  (t) => [
    index("years_user_id_idx").on(t.userId),
    unique("years_program_number_uq").on(t.programId, t.number),
    unique("years_program_slug_uq").on(t.programId, t.slug),
    check("years_number_positive", sql`${t.number} > 0`),
  ]
);

export const semesters = pgTable(
  "semesters",
  {
    id: text("id").primaryKey(),
    userId: ownerColumn(),
    yearId: text("year_id")
      .notNull()
      .references(() => years.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    label: varchar("label", { length: 80 }).notNull(),
    slug: varchar("slug", { length: 180 }).notNull(),
    ...timestamps,
  },
  (t) => [
    index("semesters_user_id_idx").on(t.userId),
    unique("semesters_year_number_uq").on(t.yearId, t.number),
    unique("semesters_year_slug_uq").on(t.yearId, t.slug),
    check("semesters_number_positive", sql`${t.number} > 0`),
  ]
);

export const subjects = pgTable(
  "subjects",
  {
    id: text("id").primaryKey(),
    userId: ownerColumn(),
    semesterId: text("semester_id")
      .notNull()
      .references(() => semesters.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 160 }).notNull(),
    slug: varchar("slug", { length: 180 }).notNull(),
    code: varchar("code", { length: 40 }),
    position: integer("position").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index("subjects_user_id_idx").on(t.userId),
    unique("subjects_semester_name_uq").on(t.semesterId, t.name),
    unique("subjects_semester_slug_uq").on(t.semesterId, t.slug),
  ]
);

export const units = pgTable(
  "units",
  {
    id: text("id").primaryKey(),
    userId: ownerColumn(),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 160 }).notNull(),
    slug: varchar("slug", { length: 180 }).notNull(),
    position: integer("position").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index("units_user_id_idx").on(t.userId),
    index("units_subject_id_idx").on(t.subjectId),
    unique("units_subject_title_uq").on(t.subjectId, t.title),
    unique("units_subject_slug_uq").on(t.subjectId, t.slug),
  ]
);

export const lessons = pgTable(
  "lessons",
  {
    id: text("id").primaryKey(),
    userId: ownerColumn(),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    unitId: text("unit_id").references(() => units.id, { onDelete: "set null" }),
    title: varchar("title", { length: 200 }).notNull(),
    slug: varchar("slug", { length: 180 }).notNull(),
    position: integer("position").notNull().default(0),
    status: lessonStatus("status").notNull().default("not_started"),
    ...timestamps,
  },
  (t) => [
    index("lessons_user_id_idx").on(t.userId),
    index("lessons_subject_id_idx").on(t.subjectId),
    index("lessons_unit_id_idx").on(t.unitId),
    unique("lessons_subject_slug_uq").on(t.subjectId, t.slug),
  ]
);

export const hierarchyRouteAliases = pgTable(
  "hierarchy_route_aliases",
  {
    id: text("id").primaryKey(),
    userId: ownerColumn(),
    level: varchar("level", { length: 16 }).notNull(),
    nodeId: text("node_id").notNull(),
    parentId: text("parent_id").notNull(),
    slug: varchar("slug", { length: 180 }).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    unique("hierarchy_route_aliases_scope_slug_uq").on(t.userId, t.level, t.parentId, t.slug),
    index("hierarchy_route_aliases_node_idx").on(t.userId, t.nodeId),
    check(
      "hierarchy_route_aliases_level_check",
      sql`${t.level} in ('course', 'year', 'semester', 'subject', 'unit', 'lesson')`
    ),
  ]
);

export const resources = pgTable(
  "resources",
  {
    id: text("id").primaryKey(),
    userId: ownerColumn(),
    subjectId: text("subject_id").references(() => subjects.id, { onDelete: "cascade" }),
    semesterId: text("semester_id").references(() => semesters.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 200 }).notNull(),
    kind: resourceKind("kind").notNull().default("other"),
    examYear: integer("exam_year"),
    hasFile: boolean("has_file").notNull().default(false),
    fileVersion: integer("file_version").notNull().default(0),
    pageCount: integer("page_count"),
    annotations: jsonb("annotations").$type<PdfAnnotationDocument>(),
    ...timestamps,
  },
  (t) => [
    index("resources_user_id_idx").on(t.userId),
    index("resources_subject_id_idx").on(t.subjectId),
    index("resources_semester_id_idx").on(t.semesterId),
    check("resources_one_home", sql`num_nonnulls(${t.subjectId}, ${t.semesterId}) = 1`),
  ]
);

export const resourceLinks = pgTable(
  "resource_links",
  {
    id: text("id").primaryKey(),
    userId: ownerColumn(),
    resourceId: text("resource_id")
      .notNull()
      .references(() => resources.id, { onDelete: "cascade" }),
    semesterId: text("semester_id").references(() => semesters.id, { onDelete: "cascade" }),
    subjectId: text("subject_id").references(() => subjects.id, { onDelete: "cascade" }),
    unitId: text("unit_id").references(() => units.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "cascade" }),
    startPage: integer("start_page"),
    endPage: integer("end_page"),
    ...timestamps,
  },
  (t) => [
    index("resource_links_user_id_idx").on(t.userId),
    index("resource_links_resource_id_idx").on(t.resourceId),
    index("resource_links_semester_id_idx").on(t.semesterId),
    index("resource_links_subject_id_idx").on(t.subjectId),
    index("resource_links_unit_id_idx").on(t.unitId),
    index("resource_links_lesson_id_idx").on(t.lessonId),
    unique("resource_links_resource_semester_uq").on(t.resourceId, t.semesterId),
    unique("resource_links_resource_subject_uq").on(t.resourceId, t.subjectId),
    unique("resource_links_resource_unit_uq").on(t.resourceId, t.unitId),
    unique("resource_links_resource_lesson_uq").on(t.resourceId, t.lessonId),
    check(
      "resource_links_one_target",
      sql`num_nonnulls(${t.semesterId}, ${t.subjectId}, ${t.unitId}, ${t.lessonId}) = 1`
    ),
    check(
      "resource_links_pages",
      sql`(${t.startPage} is null or ${t.startPage} >= 1) and (${t.endPage} is null or (${t.startPage} is not null and ${t.endPage} >= ${t.startPage}))`
    ),
  ]
);

export const notes = pgTable(
  "notes",
  {
    id: text("id").primaryKey(),
    userId: ownerColumn(),
    kind: noteKind("kind").notNull().default("notes"),
    lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "cascade" }),
    subjectId: text("subject_id").references(() => subjects.id, { onDelete: "cascade" }),
    semesterId: text("semester_id").references(() => semesters.id, { onDelete: "cascade" }),
    yearId: text("year_id").references(() => years.id, { onDelete: "cascade" }),
    bodyMarkdown: text("body_markdown").notNull().default(""),
    ...timestamps,
  },
  (t) => [
    index("notes_user_id_idx").on(t.userId),
    unique("notes_lesson_kind_uq").on(t.lessonId, t.kind),
    unique("notes_subject_kind_uq").on(t.subjectId, t.kind),
    unique("notes_semester_kind_uq").on(t.semesterId, t.kind),
    unique("notes_year_kind_uq").on(t.yearId, t.kind),
    check(
      "notes_one_scope",
      sql`num_nonnulls(${t.lessonId}, ${t.subjectId}, ${t.semesterId}, ${t.yearId}) = 1`
    ),
    check("notes_syllabus_on_subject", sql`(${t.kind} = 'syllabus') = (${t.subjectId} is not null)`),
  ]
);

export const formulas = pgTable(
  "formulas",
  {
    id: text("id").primaryKey(),
    userId: ownerColumn(),
    lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "cascade" }),
    semesterId: text("semester_id").references(() => semesters.id, { onDelete: "cascade" }),
    yearId: text("year_id").references(() => years.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 200 }).notNull(),
    latex: text("latex").notNull(),
    description: text("description").notNull().default(""),
    position: integer("position").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index("formulas_user_id_idx").on(t.userId),
    index("formulas_lesson_id_idx").on(t.lessonId),
    index("formulas_semester_id_idx").on(t.semesterId),
    index("formulas_year_id_idx").on(t.yearId),
    check("formulas_one_scope", sql`num_nonnulls(${t.lessonId}, ${t.semesterId}, ${t.yearId}) = 1`),
  ]
);

export const assets = pgTable(
  "assets",
  {
    id: text("id").primaryKey(),
    userId: ownerColumn(),
    noteId: text("note_id")
      .notNull()
      .references(() => notes.id, { onDelete: "cascade" }),
    source: assetSource("source").notNull(),
    resourceId: text("resource_id").references(() => resources.id, { onDelete: "set null" }),
    page: integer("page"),
    rect: jsonb("rect").$type<{ x: number; y: number; width: number; height: number }>(),
    width: integer("width"),
    height: integer("height"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("assets_user_id_idx").on(t.userId), index("assets_note_id_idx").on(t.noteId)]
);
