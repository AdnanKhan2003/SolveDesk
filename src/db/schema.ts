import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  jsonb,
  varchar,
  index,
  unique,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ==========================================
// 1. Better Auth Core Tables
// ==========================================

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("user"), // 'admin' | 'user'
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

// ==========================================
// 2. SolveDesk Core Domain Tables
// ==========================================

export const papers = pgTable(
  "papers",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 255 }).notNull(),
    examYear: varchar("exam_year", { length: 80 }).notNull(), // e.g. "GATE 2024", "JEE Advanced 2023"
    subject: varchar("subject", { length: 120 }).notNull(), // e.g. "Computer Science & IT"
    totalQuestions: integer("total_questions").notNull().default(65),
    pdfUrl: text("pdf_url").default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("papers_exam_year_idx").on(table.examYear),
    index("papers_subject_idx").on(table.subject),
    index("papers_user_id_idx").on(table.userId),
  ]
);

export const questions = pgTable(
  "questions",
  {
    id: text("id").primaryKey(),
    paperId: text("paper_id")
      .notNull()
      .references(() => papers.id, { onDelete: "cascade" }),
    questionNumber: varchar("question_number", { length: 30 }).notNull(), // e.g. "Q1", "Q14"
    pageNumber: integer("page_number").notNull().default(1),
    promptText: text("prompt_text"),
    status: varchar("status", { length: 30 }).notNull().default("unattempted"), // 'unattempted' | 'solved' | 'doubt' | 'revision'
    snipCoords: jsonb("snip_coords").$type<{
      x: number;
      y: number;
      width: number;
      height: number;
    }>(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("questions_paper_id_idx").on(table.paperId),
    index("questions_status_idx").on(table.status),
    index("questions_page_num_idx").on(table.pageNumber),
    unique("questions_paper_number_unique").on(table.paperId, table.questionNumber),
  ]
);

export const notes = pgTable(
  "notes",
  {
    id: text("id").primaryKey(),
    questionId: text("question_id")
      .notNull()
      .unique()
      .references(() => questions.id, { onDelete: "cascade" }),
    paperId: text("paper_id")
      .notNull()
      .references(() => papers.id, { onDelete: "cascade" }),
    solutionMarkdown: text("solution_markdown").notNull().default(""),
    lmrMarkdown: text("lmr_markdown").notNull().default(""), // Last Minute Revision key takeaways
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("notes_question_id_idx").on(table.questionId),
    index("notes_paper_id_idx").on(table.paperId),
  ]
);

export const formulas = pgTable(
  "formulas",
  {
    id: text("id").primaryKey(),
    paperId: text("paper_id")
      .notNull()
      .references(() => papers.id, { onDelete: "cascade" }),
    questionId: text("question_id").references(() => questions.id, {
      onDelete: "set null",
    }),
    title: varchar("title", { length: 255 }).notNull(),
    latexFormula: text("latex_formula").notNull(),
    description: text("description").default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("formulas_paper_id_idx").on(table.paperId),
    index("formulas_question_id_idx").on(table.questionId),
  ]
);

// ==========================================
// 3. Infrastructure Tables
// ==========================================

/**
 * Fixed-window API rate limit counters, shared by all app instances.
 * One row per (bucket, subject) — e.g. key "notes:POST:<userId>" — so size stays bounded.
 */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
});

// ==========================================
// 4. Table Relations
// ==========================================

export const paperRelations = relations(papers, ({ many }) => ({
  questions: many(questions),
  notes: many(notes),
  formulas: many(formulas),
}));

export const questionRelations = relations(questions, ({ one, many }) => ({
  paper: one(papers, {
    fields: [questions.paperId],
    references: [papers.id],
  }),
  notes: many(notes),
  formulas: many(formulas),
}));

export const noteRelations = relations(notes, ({ one }) => ({
  question: one(questions, {
    fields: [notes.questionId],
    references: [questions.id],
  }),
  paper: one(papers, {
    fields: [notes.paperId],
    references: [papers.id],
  }),
}));

export const formulaRelations = relations(formulas, ({ one }) => ({
  paper: one(papers, {
    fields: [formulas.paperId],
    references: [papers.id],
  }),
  question: one(questions, {
    fields: [formulas.questionId],
    references: [questions.id],
  }),
}));
