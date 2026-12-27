import { useCallback, useEffect, useRef, useState } from "react";
import { useSaveNote } from "@/hooks/use-hierarchy";
import { usePendingMutations } from "@/hooks/use-pending-mutations";
import type { NoteDoc } from "@/lib/api-types";
import { findPendingNote } from "@/lib/offline/queue";

const AUTOSAVE_MS = 1500;

// The latest save per note that has not succeeded. It outlives the editor, so saves reach the server
// in order and a reopened editor starts from this text instead of the older cached note.
const unsaved = new Map<string, { body: string; done: Promise<void> }>();

/** Text of one note with autosave. Mount the editor with a key per note: `initial` is read once. */
export function useNoteAutosave(
  { scope, scopeId, kind }: Pick<NoteDoc, "scope" | "scopeId" | "kind">,
  initial: string
) {
  const key = `${scope}:${scopeId}:${kind}`;
  const [value, setValue] = useState(() => unsaved.get(key)?.body ?? initial);
  const [saved, setSaved] = useState(initial);
  const [failedValue, setFailedValue] = useState<string | null>(null);
  const { mutateAsync: saveNote, isPending: saving, error: saveError } = useSaveNote();
  const pendingMutations = usePendingMutations();
  const queued = findPendingNote(scope, scopeId, kind, pendingMutations) !== undefined;
  const dirty = value !== saved;

  const saveNow = useCallback(
    (body: string) => {
      const previous = unsaved.get(key)?.done ?? Promise.resolve();
      const done = previous
        .then(() => saveNote({ scope, scopeId, kind, bodyMarkdown: body }))
        .then(
          ({ doc }) => {
            if (unsaved.get(key) === entry) unsaved.delete(key);
            setSaved(doc.bodyMarkdown);
            setFailedValue(null);
          },
          () => setFailedValue(body)
        );
      const entry = { body, done };
      unsaved.set(key, entry);
    },
    [saveNote, key, scope, scopeId, kind]
  );

  useEffect(() => {
    if (!dirty || saving || value === failedValue) return;
    const timer = setTimeout(() => saveNow(value), AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [dirty, saving, value, failedValue, saveNow]);

  // latest values for the unmount flush, which runs outside render
  const latest = useRef({ value, dirty });
  useEffect(() => {
    latest.current = { value, dirty };
  });

  // closing the editor must not drop changes the autosave hadn't sent yet
  useEffect(() => {
    return () => {
      if (latest.current.dirty || unsaved.has(key)) saveNow(latest.current.value);
    };
  }, [key, saveNow]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return {
    value,
    setValue,
    dirty,
    saving,
    failed: failedValue !== null && value === failedValue,
    saveError,
    saveNow,
    queued,
  };
}
