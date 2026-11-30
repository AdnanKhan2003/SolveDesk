"use client";

import React from "react";
import ReactMarkdown, { defaultUrlTransform, type Components } from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from "rehype-sanitize";

interface MathPreviewProps {
  content: string;
  className?: string;
}

// Sanitize runs before KaTeX, so it only ever sees user-derived nodes.
const sanitizeSchema: SanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    code: [["className", /^language-./, "math-inline", "math-display"]],
  },
  protocols: {
    ...defaultSchema.protocols,
    src: [...(defaultSchema.protocols?.src ?? []), "data"],
  },
};

// snipped questions are stored as base64 PNG data URLs
const SAFE_DATA_IMAGE = /^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+$/i;

function urlTransform(url: string, key: string, node: { tagName?: string }): string {
  if (key === "src" && node.tagName === "img" && SAFE_DATA_IMAGE.test(url)) {
    return url;
  }
  return defaultUrlTransform(url);
}

// remark-math treats one-line $$...$$ as inline, but existing notes expect display math.
function normalizeDisplayMath(content: string): string {
  return content.replace(/^[ \t]*\$\$([^\n]+?)\$\$[ \t]*$/gm, "\n$$$$\n$1\n$$$$\n");
}

const components: Components = {
  h1: ({ children }) => <h2 className="text-base font-bold text-foreground mt-4 mb-2">{children}</h2>,
  h2: ({ children }) => <h2 className="text-base font-bold text-foreground mt-4 mb-2">{children}</h2>,
  h3: ({ children }) => <h3 className="text-sm font-bold text-foreground mt-3 mb-1">{children}</h3>,
  p: ({ children }) => <p className="mb-2 leading-relaxed text-foreground/90">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  ul: ({ children }) => <ul className="mb-2 ml-4 list-disc space-y-0.5">{children}</ul>,
  ol: ({ children }) => <ol className="mb-2 ml-4 list-decimal space-y-0.5">{children}</ol>,
  code: ({ children }) => (
    <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono text-primary">{children}</code>
  ),
  pre: ({ children }) => (
    <pre className="my-2 p-3 bg-muted rounded-md overflow-x-auto text-xs">{children}</pre>
  ),
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-primary underline">
      {children}
    </a>
  ),
  img: ({ src, alt }) =>
    src ? (
      <span className="my-3 p-1.5 border border-border rounded-lg bg-card inline-block max-w-full">
        {/* eslint-disable-next-line @next/next/no-img-element -- user content, often data: URLs */}
        <img src={typeof src === "string" ? src : undefined} alt={alt ?? ""} className="max-w-full rounded" />
      </span>
    ) : null,
};

function MathPreviewComponent({ content, className = "" }: MathPreviewProps) {
  if (!content) return null;

  return (
    <div className={`max-w-none text-xs leading-relaxed [&_.katex-display]:my-3 [&_.katex-display]:py-2 [&_.katex-display]:px-3 [&_.katex-display]:bg-muted/40 [&_.katex-display]:rounded-md [&_.katex-display]:overflow-x-auto ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[[rehypeSanitize, sanitizeSchema], rehypeKatex]}
        urlTransform={urlTransform}
        components={components}
      >
        {normalizeDisplayMath(content)}
      </ReactMarkdown>
    </div>
  );
}

export const MathPreview = React.memo(MathPreviewComponent);
