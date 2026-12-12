"use client";

import React, { useState } from "react";
import { RealPdfViewer } from "./real-pdf-viewer";
import { QuestionRecord } from "@/lib/store";

interface PdfPaneProps {
  paperId: string;
  pdfUrl?: string;
  questions?: QuestionRecord[];
  activeQuestion?: QuestionRecord | null;
  onSelectQuestion?: (question: QuestionRecord) => void;
  onSnipComplete: (snipDataUrl: string, pageNumber: number) => void;
}

export function PdfPane({
  paperId,
  pdfUrl,
  activeQuestion,
  onSnipComplete,
}: PdfPaneProps) {
  const [currentPage, setCurrentPage] = useState<number>(
    activeQuestion?.pageNumber || 1
  );

  return (
    <div className="flex flex-col h-full bg-background border-r border-border overflow-hidden select-none">
      {/* Real PDF Canvas Viewer with Optional Snip Tool */}
      <div className="flex-1 overflow-hidden">
        <RealPdfViewer
          paperId={paperId}
          pdfUrl={pdfUrl}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          onTotalPagesDetected={() => {}}
          onSnipComplete={onSnipComplete}
        />
      </div>
    </div>
  );
}
