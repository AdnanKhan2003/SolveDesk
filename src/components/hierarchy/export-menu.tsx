"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { BookOpenCheck, Download, FileCode2, FileJson, FileText, FileType, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MathPreview } from "@/components/workspace/math-preview";
import { apiClient, type ApiResponseEnvelope } from "@/lib/axios";
import { compiledToMarkdown, downloadTextFile, slugify, type CompiledNode } from "@/lib/export-backup";

type ExportScope = "course" | "year" | "semester" | "subject";
type Action = "sheet" | "pdf" | "docx" | "md" | "json";

async function fetchCompiled(scope: ExportScope, scopeId: string): Promise<CompiledNode> {
  const res = await apiClient.get<unknown, ApiResponseEnvelope<CompiledNode>>(
    `/compiled?scope=${scope}&scopeId=${encodeURIComponent(scopeId)}`,
    { timeout: 60_000 }
  );
  return res.data;
}

// notes, syllabus and formulas of a node and everything under it, as a revision sheet or a download
export function ExportMenu({ scope, scopeId }: { scope: ExportScope; scopeId: string }) {
  const [busy, setBusy] = useState<Action | null>(null);
  const [sheet, setSheet] = useState<{ title: string; markdown: string } | null>(null);

  const run = async (action: Action) => {
    setBusy(action);
    try {
      const node = await fetchCompiled(scope, scopeId);
      const markdown = compiledToMarkdown(node);
      const name = slugify(node.title);
      if (action === "sheet") {
        setSheet({ title: node.title, markdown });
        return;
      }
      if (action === "md") downloadTextFile(`${name}.md`, markdown, "text/markdown;charset=utf-8");
      if (action === "json") downloadTextFile(`${name}-backup.json`, JSON.stringify(node, null, 2), "application/json");
      if (action === "pdf") {
        const { exportMarkdownToPdf } = await import("@/lib/export-pdf");
        await exportMarkdownToPdf({ title: node.title, markdown, filename: name });
      }
      if (action === "docx") {
        const { exportMarkdownToDocx } = await import("@/lib/export-word");
        await exportMarkdownToDocx({ title: node.title, markdown, filename: name });
      }
      toast.success("Export ready");
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "Export failed");
    } finally {
      setBusy(null);
    }
  };

  const item = (action: Action, Icon: React.ComponentType<{ className?: string }>, label: string) => (
    <DropdownMenuItem onClick={() => run(action)} className="text-xs cursor-pointer">
      <Icon className="w-3.5 h-3.5" />
      <span>{label}</span>
    </DropdownMenuItem>
  );

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="outline" size="xs" disabled={busy !== null} className="gap-1.5 text-xs h-7 px-2.5 cursor-pointer" />
          }
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{busy ? "Preparing..." : "Export"}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {item("sheet", BookOpenCheck, "Revision sheet")}
          <DropdownMenuSeparator />
          {item("pdf", FileText, "PDF document (.pdf)")}
          {item("docx", FileType, "Word document (.docx)")}
          {item("md", FileCode2, "Markdown (.md)")}
          {item("json", FileJson, "Backup (.json)")}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={sheet !== null} onOpenChange={(open) => !open && setSheet(null)}>
        <DialogContent className="sm:max-w-3xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-base">Revision sheet · {sheet?.title}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-auto pr-1" data-lenis-prevent>
            {sheet?.markdown ? <MathPreview content={sheet.markdown} /> : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
