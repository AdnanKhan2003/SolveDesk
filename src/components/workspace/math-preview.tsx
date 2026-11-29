"use client";

import React, { useMemo } from "react";
import katex from "katex";

interface MathPreviewProps {
  content: string;
  className?: string;
}

function MathPreviewComponent({ content, className = "" }: MathPreviewProps) {
  const renderedHtml = useMemo(() => {
    if (!content) return "";

    // 1. Markdown Images: ![alt](src)
    let formatted = content.replace(
      /!\[(.*?)\]\((.*?)\)/g,
      '<div class="my-3 p-1.5 border border-border rounded-lg bg-card inline-block max-w-full"><img src="$2" alt="$1" class="max-w-full rounded" /></div>'
    );

    // 2. Block math: $$...$$
    formatted = formatted.replace(/\$\$([\s\S]*?)\$\$/g, (_, math) => {
      try {
        return `<div class="my-3 py-2 px-3 bg-muted/40 rounded-md overflow-x-auto text-center">${katex.renderToString(
          math.trim(),
          { displayMode: true, throwOnError: false }
        )}</div>`;
      } catch {
        return `<pre class="text-destructive font-mono text-xs">${math}</pre>`;
      }
    });

    // 3. Inline math: $...$
    formatted = formatted.replace(/\$([^\$\n]+?)\$/g, (_, math) => {
      try {
        return katex.renderToString(math.trim(), {
          displayMode: false,
          throwOnError: false,
        });
      } catch {
        return `$${math}$`;
      }
    });

    // 4. Basic Markdown (Headers, bold, code)
    formatted = formatted.replace(
      /^### (.*$)/gim,
      '<h3 class="text-sm font-bold text-foreground mt-3 mb-1">$1</h3>'
    );
    formatted = formatted.replace(
      /^## (.*$)/gim,
      '<h2 class="text-base font-bold text-foreground mt-4 mb-2">$1</h2>'
    );
    formatted = formatted.replace(
      /\*\*(.*?)\*\*/g,
      '<strong class="font-semibold text-foreground">$1</strong>'
    );
    formatted = formatted.replace(
      /`([^`]+)`/g,
      '<code class="bg-muted px-1.5 py-0.5 rounded text-xs font-mono text-primary">$1</code>'
    );

    // Line breaks
    const lines = formatted.split("\n\n");
    return lines
      .map((line) => {
        if (
          line.startsWith("<h") ||
          line.startsWith("<div") ||
          line.startsWith("<img")
        )
          return line;
        return `<p class="mb-2 leading-relaxed text-foreground/90">${line.replace(
          /\n/g,
          "<br/>"
        )}</p>`;
      })
      .join("");
  }, [content]);

  return (
    <div
      className={`prose prose-sm dark:prose-invert max-w-none text-xs leading-relaxed ${className}`}
      dangerouslySetInnerHTML={{ __html: renderedHtml }}
    />
  );
}

export const MathPreview = React.memo(MathPreviewComponent);
