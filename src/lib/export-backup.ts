"use client";

import type { Formula, LessonStatus, NodeLevel } from "@/lib/api-types";

// mirrors CompiledNode in src/services/overview.service.ts (GET /api/v1/compiled)
export interface CompiledNode {
  level: NodeLevel | "unit";
  id: string;
  title: string;
  status?: LessonStatus;
  notes: string;
  syllabus?: string;
  formulas: Formula[];
  children: CompiledNode[];
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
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

const STATUS_LABELS: Record<string, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  done: "Done",
  revise: "Revise",
};

// one markdown document for a node and everything under it; headings go one level deeper per level, capped at ######
export function compiledToMarkdown(node: CompiledNode, depth = 1): string {
  const h = "#".repeat(Math.min(depth, 6));
  const sub = "#".repeat(Math.min(depth + 1, 6));
  const parts: string[] = [`${h} ${node.title}`];

  if (node.status) parts.push(`*Status: ${STATUS_LABELS[node.status] ?? node.status}*`);
  if (node.syllabus?.trim()) parts.push(`${sub} Syllabus`, node.syllabus.trim());
  if (node.notes.trim()) parts.push(node.notes.trim());
  if (node.formulas.length > 0) {
    parts.push(`${sub} Formulas`);
    for (const f of node.formulas) {
      parts.push(`**${f.title}**`, `$$\n${f.latex}\n$$`);
      if (f.description.trim()) parts.push(f.description.trim());
    }
  }
  for (const child of node.children) parts.push(compiledToMarkdown(child, depth + 1));

  return parts.join("\n\n");
}

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "solvedesk-export"
  );
}
