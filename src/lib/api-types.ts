export type NodeLevel = "course" | "year" | "semester" | "subject" | "lesson";
export type LessonStatus = "not_started" | "in_progress" | "done" | "revise";
export type ResourceKind = "pyq" | "syllabus" | "textbook" | "other";

export interface UserProfileRecord {
  id: string;
  name: string;
  email: string;
  role: string;
  targetExam?: string | null;
  targetScore?: string | null;
}

export interface Course {
  id: string;
  userId: string;
  course: string;
  exam: string;
  createdAt: string;
}

export interface Year {
  id: string;
  userId: string;
  programId: string;
  number: number;
  label: string;
}

export interface Semester {
  id: string;
  userId: string;
  yearId: string;
  number: number;
  label: string;
}

export interface Subject {
  id: string;
  userId: string;
  semesterId: string;
  name: string;
  code: string | null;
  position: number;
}

export interface Unit {
  id: string;
  userId: string;
  subjectId: string;
  title: string;
  position: number;
}

export interface Lesson {
  id: string;
  userId: string;
  subjectId: string;
  unitId: string | null;
  title: string;
  position: number;
  status: LessonStatus;
}

export type LinkScope = "semester" | "subject" | "unit" | "lesson";

export interface ResourceLink {
  id: string;
  resourceId: string;
  scope: LinkScope;
  scopeId: string;
  startPage: number | null;
  endPage: number | null;
}

export interface ResourceLinkInput {
  scope: LinkScope;
  scopeId: string;
  startPage?: number;
  endPage?: number;
}

export interface Resource {
  id: string;
  userId: string;
  subjectId: string | null;
  semesterId: string | null;
  title: string;
  kind: ResourceKind;
  examYear: number | null;
  hasFile: boolean;
  fileVersion: number;
  pageCount: number | null;
  links: ResourceLink[];
}

export type TopicResource = Omit<Resource, "links"> & { link: ResourceLink & { label: string } };

export interface NoteDoc {
  id: string | null;
  scope: "lesson" | "subject" | "semester" | "year";
  scopeId: string;
  kind: "notes" | "syllabus";
  bodyMarkdown: string;
  updatedAt: string | null;
}

export type FormulaScope = "lesson" | "semester" | "year";

export interface Formula {
  id: string;
  userId: string;
  title: string;
  latex: string;
  description: string;
  position: number;
}

export interface UploadedAsset {
  id: string;
  url: string;
  width: number;
  height: number;
}

export interface PathSegment {
  level: NodeLevel | "unit";
  id: string;
  label: string;
}

export interface SubjectProgress {
  courseId: string;
  course: string;
  exam: string;
  yearId: string;
  yearLabel: string;
  semesterId: string;
  semesterLabel: string;
  subjectId: string;
  subjectName: string;
  total: number;
  notStarted: number;
  inProgress: number;
  done: number;
  revise: number;
}

export const LESSON_STATUS_LABELS: Record<LessonStatus, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  done: "Done",
  revise: "Revise",
};

export const RESOURCE_KIND_LABELS: Record<ResourceKind, string> = {
  pyq: "PYQ paper",
  syllabus: "Syllabus",
  textbook: "Textbook",
  other: "Other",
};

export const levelHref = (level: NodeLevel, id: string) =>
  ({
    course: `/courses/${id}`,
    year: `/years/${id}`,
    semester: `/semesters/${id}`,
    subject: `/subjects/${id}`,
    lesson: `/lessons/${id}`,
  })[level];
