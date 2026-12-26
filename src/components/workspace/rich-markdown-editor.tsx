"use client";

import React, { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent, type MarkdownParseHelpers, type MarkdownToken } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { Mathematics } from "@tiptap/extension-mathematics";
import Image from "@tiptap/extension-image";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { TableKit } from "@tiptap/extension-table";
import {
  Bold,
  Italic,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListTodo,
  Quote,
  Code2,
  FileCode,
  Table as TableIcon,
  Minus,
  Sigma,
  SquareSigma,
  Undo2,
  Redo2,
  Link2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MathPreview } from "./math-preview";
import { cn } from "@/lib/utils";

const QUICK_LATEX_CHIPS = [
  { label: "a/b", latex: "\\frac{a}{b}" },
  { label: "√x", latex: "\\sqrt{x}" },
  { label: "xⁿ", latex: "x^{n}" },
  { label: "∑", latex: "\\sum_{i=1}^{n}" },
  { label: "∫", latex: "\\int_{a}^{b}" },
  { label: "λ", latex: "\\lambda" },
  { label: "Θ", latex: "\\Theta(n)" },
  { label: "⇒", latex: "\\implies" },
  { label: "≤", latex: "\\le" },
  { label: "≥", latex: "\\ge" },
] as const;

// Images are inline because markdown images are: notes hold them inside sentences, list items and headings.
// Paragraph's own parser lifts a lone image out to the top level, which is only valid for block images.
const StarterKitWithInlineImages = StarterKit.extend({
  addExtensions() {
    return (this.parent?.() ?? []).map((extension) => {
      // a text-only code block would delete the images of a paragraph turned into code
      if (extension.name === "codeBlock") return extension.extend({ content: "(text | image)*" });
      if (extension.name !== "paragraph") return extension;
      return extension.extend({
        parseMarkdown(token: MarkdownToken, helpers: MarkdownParseHelpers) {
          const tokens = token.tokens ?? [];
          return tokens.length === 1 && tokens[0].type === "image"
            ? helpers.createNode("paragraph", undefined, helpers.parseInline(tokens))
            : (this.parent?.(token, helpers) ?? []);
        },
      });
    });
  },
});

interface RichMarkdownEditorProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
}

function ToolbarBtn({
  active,
  disabled,
  editorReady,
  onClick,
  title,
  isMath,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  editorReady: boolean;
  onClick: () => void;
  title: string;
  isMath?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled || !editorReady}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      title={title}
      className={cn(
        "inline-flex items-center justify-center gap-1 h-6 min-w-6 px-1.5 rounded text-[11px] font-medium transition-colors cursor-pointer shrink-0 disabled:opacity-40",
        active
          ? "bg-primary/15 text-primary border border-primary/30"
          : isMath
          ? "text-purple-600 dark:text-purple-400 hover:bg-purple-500/10"
          : "text-muted-foreground hover:text-foreground hover:bg-muted/70"
      )}
    >
      {children}
    </button>
  );
}

export function RichMarkdownEditor({
  value,
  onChange,
  placeholder = "Start writing notes, derivations, checklists, or math...",
  className,
}: RichMarkdownEditorProps) {
  const onChangeRef = useRef(onChange);
  const lastEmittedMarkdownRef = useRef<string>(value);
  const [, setSelectionTick] = useState(0);

  // Math insert/edit dialog state
  const [mathModal, setMathModal] = useState<{
    open: boolean;
    kind: "inline" | "block";
    pos?: number;
    latex: string;
  }>({ open: false, kind: "inline", latex: "" });
  const mathInputRef = useRef<HTMLInputElement>(null);

  // Link dialog state
  const [linkModal, setLinkModal] = useState<{ open: boolean; url: string }>({
    open: false,
    url: "",
  });

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKitWithInlineImages.configure({
        heading: { levels: [1, 2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
        },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TableKit.configure({
        table: { resizable: false },
      }),
      Image.configure({ inline: true }),
      Mathematics.configure({
        katexOptions: { throwOnError: false },
        inlineOptions: {
          onClick: (node, pos) => {
            setMathModal({
              open: true,
              kind: "inline",
              pos,
              latex: String(node.attrs?.latex || ""),
            });
          },
        },
        blockOptions: {
          onClick: (node, pos) => {
            setMathModal({
              open: true,
              kind: "block",
              pos,
              latex: String(node.attrs?.latex || ""),
            });
          },
        },
      }),
      Markdown.configure({
        markedOptions: { gfm: true, breaks: false },
      }),
    ],
    content: value || "",
    contentType: "markdown",
    editorProps: {
      attributes: {
        class:
          "sd-tiptap outline-none min-h-full p-3.5 sm:p-5 text-xs leading-relaxed text-foreground",
      },
    },
    onUpdate: ({ editor: ed }) => {
      const md = ed.getMarkdown();
      lastEmittedMarkdownRef.current = md;
      onChangeRef.current(md);
    },
    onSelectionUpdate: () => {
      setSelectionTick((t) => (t + 1) % 10000);
    },
  });

  // Sync external `value` changes (note switch, snip insert, raw mode edits, cancel)
  useEffect(() => {
    if (!editor) return;
    if (value === lastEmittedMarkdownRef.current) return;
    lastEmittedMarkdownRef.current = value;
    editor.commands.setContent(value || "", {
      contentType: "markdown",
      emitUpdate: false,
    });
  }, [value, editor]);

  const handleConfirmMath = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor) return;
    const trimmed = mathModal.latex.trim();
    if (!trimmed) {
      if (mathModal.pos !== undefined) {
        if (mathModal.kind === "inline") {
          editor.chain().focus().deleteInlineMath({ pos: mathModal.pos }).run();
        } else {
          editor.chain().focus().deleteBlockMath({ pos: mathModal.pos }).run();
        }
      }
      setMathModal({ open: false, kind: "inline", latex: "" });
      return;
    }

    if (mathModal.pos !== undefined) {
      if (mathModal.kind === "inline") {
        editor
          .chain()
          .focus()
          .updateInlineMath({ pos: mathModal.pos, latex: trimmed })
          .run();
      } else {
        editor
          .chain()
          .focus()
          .updateBlockMath({ pos: mathModal.pos, latex: trimmed })
          .run();
      }
    } else if (mathModal.kind === "inline") {
      editor.chain().focus().insertInlineMath({ latex: trimmed }).run();
    } else {
      editor.chain().focus().insertBlockMath({ latex: trimmed }).run();
    }

    setMathModal({ open: false, kind: "inline", latex: "" });
  };

  const handleConfirmLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor) return;
    const url = linkModal.url.trim();
    if (!url) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    } else {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: url })
        .run();
    }
    setLinkModal({ open: false, url: "" });
  };

  const isEmpty = !value.trim();

  return (
    <div className={cn("flex-1 overflow-hidden flex flex-col h-full", className)}>
      {/* Rich Text WYSIWYG Formatting Toolbar */}
      <div className="min-h-8 px-2.5 py-1 border-b border-border/70 bg-muted/20 flex items-center gap-0.5 overflow-x-auto scrollbar-none shrink-0 select-none">
        <ToolbarBtn
          editorReady={Boolean(editor)}
          active={editor?.isActive("heading", { level: 1 })}
          onClick={() =>
            editor?.chain().focus().toggleHeading({ level: 1 }).run()
          }
          title="Heading 1"
        >
          <Heading1 className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          editorReady={Boolean(editor)}
          active={editor?.isActive("heading", { level: 2 })}
          onClick={() =>
            editor?.chain().focus().toggleHeading({ level: 2 }).run()
          }
          title="Heading 2"
        >
          <Heading2 className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          editorReady={Boolean(editor)}
          active={editor?.isActive("heading", { level: 3 })}
          onClick={() =>
            editor?.chain().focus().toggleHeading({ level: 3 }).run()
          }
          title="Heading 3"
        >
          <Heading3 className="w-3.5 h-3.5" />
        </ToolbarBtn>

        <span className="h-4 w-px bg-border mx-1 shrink-0" />

        <ToolbarBtn
          editorReady={Boolean(editor)}
          active={editor?.isActive("bold")}
          onClick={() => editor?.chain().focus().toggleBold().run()}
          title="Bold (Ctrl+B)"
        >
          <Bold className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          editorReady={Boolean(editor)}
          active={editor?.isActive("italic")}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
          title="Italic (Ctrl+I)"
        >
          <Italic className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          editorReady={Boolean(editor)}
          active={editor?.isActive("strike")}
          onClick={() => editor?.chain().focus().toggleStrike().run()}
          title="Strikethrough"
        >
          <Strikethrough className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          editorReady={Boolean(editor)}
          active={editor?.isActive("code")}
          onClick={() => editor?.chain().focus().toggleCode().run()}
          title="Inline Code"
        >
          <Code2 className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          editorReady={Boolean(editor)}
          active={editor?.isActive("link")}
          onClick={() =>
            setLinkModal({
              open: true,
              url: String(editor?.getAttributes("link").href || ""),
            })
          }
          title="Insert / Edit Link"
        >
          <Link2 className="w-3.5 h-3.5" />
        </ToolbarBtn>

        <span className="h-4 w-px bg-border mx-1 shrink-0" />

        <ToolbarBtn
          editorReady={Boolean(editor)}
          active={editor?.isActive("bulletList")}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
          title="Bullet List"
        >
          <List className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          editorReady={Boolean(editor)}
          active={editor?.isActive("orderedList")}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          title="Numbered List"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          editorReady={Boolean(editor)}
          active={editor?.isActive("taskList")}
          onClick={() => editor?.chain().focus().toggleTaskList().run()}
          title="Checklist"
        >
          <ListTodo className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          editorReady={Boolean(editor)}
          active={editor?.isActive("blockquote")}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          title="Quote"
        >
          <Quote className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          editorReady={Boolean(editor)}
          active={editor?.isActive("codeBlock")}
          onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
          title="Code Block"
        >
          <FileCode className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          editorReady={Boolean(editor)}
          onClick={() =>
            editor
              ?.chain()
              .focus()
              .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
              .run()
          }
          title="Insert 3×3 Table"
        >
          <TableIcon className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          editorReady={Boolean(editor)}
          onClick={() => editor?.chain().focus().setHorizontalRule().run()}
          title="Divider"
        >
          <Minus className="w-3.5 h-3.5" />
        </ToolbarBtn>

        <span className="h-4 w-px bg-border mx-1 shrink-0" />

        <ToolbarBtn
          editorReady={Boolean(editor)}
          isMath
          onClick={() =>
            setMathModal({ open: true, kind: "inline", latex: "" })
          }
          title="Insert Inline LaTeX Math ($...$)"
        >
          <Sigma className="w-3.5 h-3.5" />
          <span className="hidden sm:inline font-mono text-[10px]">$x$</span>
        </ToolbarBtn>
        <ToolbarBtn
          editorReady={Boolean(editor)}
          isMath
          onClick={() => setMathModal({ open: true, kind: "block", latex: "" })}
          title="Insert Block LaTeX Equation ($$...$$)"
        >
          <SquareSigma className="w-3.5 h-3.5" />
          <span className="hidden sm:inline font-mono text-[10px]">$$</span>
        </ToolbarBtn>

        <span className="h-4 w-px bg-border mx-1 shrink-0" />

        <ToolbarBtn
          editorReady={Boolean(editor)}
          disabled={!editor?.can().undo()}
          onClick={() => editor?.chain().focus().undo().run()}
          title="Undo"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          editorReady={Boolean(editor)}
          disabled={!editor?.can().redo()}
          onClick={() => editor?.chain().focus().redo().run()}
          title="Redo"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </ToolbarBtn>
      </div>

      {/* Editor Canvas */}
      <div className="relative flex-1 overflow-auto bg-background min-h-0">
        {isEmpty && (
          <p className="pointer-events-none absolute top-3.5 sm:top-5 left-3.5 sm:left-5 right-4 text-xs text-muted-foreground/60 italic select-none">
            {placeholder}
          </p>
        )}
        <EditorContent editor={editor} className="h-full" />
      </div>

      {/* Math Insert / Edit Dialog */}
      <Dialog
        open={mathModal.open}
        onOpenChange={(open) => {
          if (!open) setMathModal({ open: false, kind: "inline", latex: "" });
        }}
      >
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">
              {mathModal.pos !== undefined ? "Edit" : "Insert"}{" "}
              {mathModal.kind === "inline" ? "Inline Math" : "Block Equation"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleConfirmMath} className="space-y-3 pt-1">
            <div className="flex flex-wrap gap-1">
              {QUICK_LATEX_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    const el = mathInputRef.current;
                    const start = el?.selectionStart ?? mathModal.latex.length;
                    const end = el?.selectionEnd ?? mathModal.latex.length;
                    const next =
                      mathModal.latex.slice(0, start) +
                      chip.latex +
                      mathModal.latex.slice(end);
                    setMathModal((m) => ({ ...m, latex: next }));
                    requestAnimationFrame(() => {
                      if (!mathInputRef.current) return;
                      mathInputRef.current.focus();
                      const pos = start + chip.latex.length;
                      mathInputRef.current.setSelectionRange(pos, pos);
                    });
                  }}
                  title={chip.latex}
                  className="px-1.5 py-0.5 rounded border border-border bg-muted/40 hover:bg-muted text-[11px] font-mono cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <Input
              ref={mathInputRef}
              autoFocus
              value={mathModal.latex}
              onChange={(e) =>
                setMathModal((m) => ({ ...m, latex: e.target.value }))
              }
              placeholder="e.g. T(n) = 2T(n/2) + n \log n"
              className="text-xs font-mono"
            />
            <div className="min-h-12 p-3 rounded-lg border border-border/70 bg-muted/25 flex items-center justify-center overflow-x-auto">
              {mathModal.latex.trim() ? (
                <MathPreview content={`$$${mathModal.latex}$$`} />
              ) : (
                <span className="text-[11px] text-muted-foreground italic">
                  Live KaTeX preview...
                </span>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() =>
                  setMathModal({ open: false, kind: "inline", latex: "" })
                }
              >
                Cancel
              </Button>
              <Button type="submit" size="xs">
                {mathModal.pos !== undefined ? "Update Math" : "Insert Math"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Link Insert / Edit Dialog */}
      <Dialog
        open={linkModal.open}
        onOpenChange={(open) => {
          if (!open) setLinkModal({ open: false, url: "" });
        }}
      >
        <DialogContent className="sm:max-w-sm bg-card">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">
              Insert / Edit Link
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleConfirmLink} className="space-y-3 pt-1">
            <Input
              autoFocus
              type="url"
              value={linkModal.url}
              onChange={(e) =>
                setLinkModal((l) => ({ ...l, url: e.target.value }))
              }
              placeholder="https://example.com"
              className="text-xs"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setLinkModal({ open: false, url: "" })}
              >
                Cancel
              </Button>
              <Button type="submit" size="xs">
                Apply
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
