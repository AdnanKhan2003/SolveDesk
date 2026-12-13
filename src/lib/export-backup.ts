export interface ExportTopicNote {
  id: string;
  unitName: string;
  title: string;
  contentMarkdown: string;
}

export interface ExportFormula {
  id: string;
  title: string;
  latexFormula: string;
  description?: string | null;
}

export interface ExportPaperSummary {
  id: string;
  title: string;
  examYear: string;
  totalQuestions: number;
  solvedCount?: number;
}

export interface SubjectExportPayload {
  subjectName: string;
  subjectCode?: string | null;
  courseTitle?: string | null;
  notesMarkdown: string;
  lmrMarkdown: string;
  topicNotes: ExportTopicNote[];
  formulas: ExportFormula[];
  papers?: ExportPaperSummary[];
}

export interface CourseExportPayload {
  courseTitle: string;
  category: string;
  description?: string | null;
  subjects: SubjectExportPayload[];
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "solvedesk-export"
  );
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function buildSubjectMarkdownSection(
  subject: SubjectExportPayload,
  headingLevel: "#" | "##" = "#"
): string {
  const h1 = headingLevel;
  const h2 = `${headingLevel}#`;
  const h3 = `${headingLevel}##`;

  const lines: string[] = [];
  const codePart = subject.subjectCode ? ` (${subject.subjectCode})` : "";
  lines.push(`${h1} ${subject.subjectName}${codePart}`);
  if (subject.courseTitle && headingLevel === "#") {
    lines.push(`> Course / Exam: **${subject.courseTitle}**`);
  }
  lines.push("");

  if (subject.notesMarkdown.trim()) {
    lines.push(`${h2} General Notes`);
    lines.push("");
    lines.push(subject.notesMarkdown.trim());
    lines.push("");
  }

  if (subject.topicNotes.length > 0) {
    lines.push(`${h2} Units & Topic Notes`);
    lines.push("");
    const unitMap = new Map<string, ExportTopicNote[]>();
    for (const note of subject.topicNotes) {
      const unit = note.unitName?.trim() || "General";
      const list = unitMap.get(unit) || [];
      list.push(note);
      unitMap.set(unit, list);
    }

    for (const [unitName, notes] of unitMap.entries()) {
      lines.push(`${h3} ${unitName}`);
      lines.push("");
      for (const topic of notes) {
        lines.push(`${h3}# ${topic.title}`);
        lines.push("");
        lines.push(
          topic.contentMarkdown.trim() || "_No notes recorded for this topic yet._"
        );
        lines.push("");
      }
    }
  }

  if (subject.lmrMarkdown.trim()) {
    lines.push(`${h2} Last Minute Revision (LMR)`);
    lines.push("");
    lines.push(subject.lmrMarkdown.trim());
    lines.push("");
  }

  if (subject.formulas.length > 0) {
    lines.push(`${h2} Formulas (${subject.formulas.length})`);
    lines.push("");
    for (const f of subject.formulas) {
      lines.push(`- **${f.title}**`);
      lines.push("");
      lines.push("  $$");
      lines.push(`  ${f.latexFormula}`);
      lines.push("  $$");
      if (f.description?.trim()) {
        lines.push(`  ${f.description.trim()}`);
      }
      lines.push("");
    }
  }

  if (subject.papers && subject.papers.length > 0) {
    lines.push(`${h2} Linked Question Papers (${subject.papers.length})`);
    lines.push("");
    for (const p of subject.papers) {
      const solvedLabel =
        p.totalQuestions > 0
          ? `${p.solvedCount ?? 0}/${p.totalQuestions} solved`
          : `${p.solvedCount ?? 0} solved`;
      lines.push(`- **${p.title}** (${p.examYear}) — ${solvedLabel}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

export function exportSubjectBackup(
  payload: SubjectExportPayload,
  format: "md" | "json"
) {
  const baseName = `${slugify(payload.subjectName)}-backup`;
  if (format === "json") {
    const json = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        type: "subject",
        ...payload,
      },
      null,
      2
    );
    downloadTextFile(`${baseName}.json`, json, "application/json;charset=utf-8");
    return `${baseName}.json`;
  }

  const md = [
    buildSubjectMarkdownSection(payload, "#"),
    `---`,
    `_Exported from SolveDesk on ${new Date().toLocaleDateString()}_`,
  ].join("\n");
  downloadTextFile(`${baseName}.md`, md, "text/markdown;charset=utf-8");
  return `${baseName}.md`;
}

export function exportCourseBackup(
  payload: CourseExportPayload,
  format: "md" | "json"
) {
  const baseName = `${slugify(payload.courseTitle)}-backup`;
  if (format === "json") {
    const json = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        type: "course",
        ...payload,
      },
      null,
      2
    );
    downloadTextFile(`${baseName}.json`, json, "application/json;charset=utf-8");
    return `${baseName}.json`;
  }

  const lines: string[] = [
    `# ${payload.courseTitle}`,
    `> Category: **${payload.category.toUpperCase()}**`,
  ];
  if (payload.description?.trim()) {
    lines.push(`> ${payload.description.trim()}`);
  }
  lines.push("");
  lines.push("---");
  lines.push("");

  if (payload.subjects.length === 0) {
    lines.push("_No subjects added yet._");
  } else {
    for (const subj of payload.subjects) {
      lines.push(buildSubjectMarkdownSection(subj, "##"));
      lines.push("---");
      lines.push("");
    }
  }

  lines.push(`_Exported from SolveDesk on ${new Date().toLocaleDateString()}_`);
  downloadTextFile(
    `${baseName}.md`,
    lines.join("\n"),
    "text/markdown;charset=utf-8"
  );
  return `${baseName}.md`;
}
