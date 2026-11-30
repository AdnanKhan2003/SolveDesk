export async function fetchPaperPdf(paperId: string): Promise<ArrayBuffer | null> {
  const res = await fetch(`/api/v1/papers/${encodeURIComponent(paperId)}/pdf`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(await errorMessage(res, "Could not load the PDF"));
  return res.arrayBuffer();
}

export async function uploadPaperPdf(paperId: string, file: Blob, fileName: string): Promise<void> {
  const form = new FormData();
  form.append("file", file, fileName);
  const res = await fetch(`/api/v1/papers/${encodeURIComponent(paperId)}/pdf`, {
    method: "PUT",
    body: form,
  });
  if (!res.ok) throw new Error(await errorMessage(res, "Could not upload the PDF"));
}

async function errorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    return typeof body?.message === "string" ? body.message : fallback;
  } catch {
    return fallback;
  }
}
