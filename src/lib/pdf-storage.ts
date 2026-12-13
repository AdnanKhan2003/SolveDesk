"use client";

import type { PdfAnnotationDocument } from "@/components/workspace/pdf-editor-types";

const DB_NAME = "solvedesk_pdf_db";
const STORE_NAME = "pdf_files";
const ANNOTATIONS_STORE = "pdf_annotations";
const DB_VERSION = 2;

function openPdfDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      return reject(new Error("IndexedDB is only available in browser"));
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "paperId" });
      }
      if (!db.objectStoreNames.contains(ANNOTATIONS_STORE)) {
        db.createObjectStore(ANNOTATIONS_STORE, { keyPath: "paperId" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function savePdfToStorage(
  paperId: string,
  file: File | Blob,
  fileName: string
): Promise<void> {
  const db = await openPdfDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);

    const record = {
      paperId,
      fileName,
      file,
      updatedAt: Date.now(),
    };

    const request = store.put(record);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function getPdfFromStorage(
  paperId: string
): Promise<{ file: Blob; fileName: string } | null> {
  const db = await openPdfDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);

    const request = store.get(paperId);
    request.onsuccess = () => {
      if (request.result) {
        resolve({
          file: request.result.file,
          fileName: request.result.fileName || "paper.pdf",
        });
      } else {
        resolve(null);
      }
    };
    request.onerror = () => reject(request.error);
  });
}

export async function deletePdfFromStorage(paperId: string): Promise<void> {
  const db = await openPdfDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);

    const request = store.delete(paperId);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function savePdfAnnotationsToStorage(
  paperId: string,
  annotations: PdfAnnotationDocument
): Promise<void> {
  const db = await openPdfDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ANNOTATIONS_STORE, "readwrite");
    const store = tx.objectStore(ANNOTATIONS_STORE);
    const request = store.put({
      paperId,
      annotations,
      updatedAt: Date.now(),
    });
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function getPdfAnnotationsFromStorage(
  paperId: string
): Promise<PdfAnnotationDocument | null> {
  const db = await openPdfDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ANNOTATIONS_STORE, "readonly");
    const store = tx.objectStore(ANNOTATIONS_STORE);
    const request = store.get(paperId);
    request.onsuccess = () => {
      resolve(request.result?.annotations ?? null);
    };
    request.onerror = () => reject(request.error);
  });
}
