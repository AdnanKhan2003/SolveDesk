"use client";

import React, { useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormDialog, type FormValues } from "@/components/hierarchy/form-dialog";
import {
  errorMessage,
  useCreateNode,
  useLesson,
  useLessons,
  useSetResourceLinks,
  useSubjects,
  useUnits,
  useUpdateNode,
  useUploadResourcePdf,
} from "@/hooks/use-hierarchy";
import {
  RESOURCE_KIND_LABELS,
  type LinkScope,
  type Resource,
  type ResourceKind,
  type ResourceLink,
  type ResourceLinkInput,
  type Unit,
} from "@/lib/api-types";
import { apiClient, type ApiResponseEnvelope } from "@/lib/axios";

export type ResourceHome = { scope: "subject" | "semester"; id: string };
type Target = { scope: LinkScope; scopeId: string };
type Place = Target & { from: string; to: string };

const fields = [
  { name: "title", label: "Title", placeholder: "e.g. CET 2023 paper", required: true, maxLength: 200 },
  {
    name: "kind",
    label: "Type",
    type: "select" as const,
    options: (Object.keys(RESOURCE_KIND_LABELS) as ResourceKind[]).map((k) => ({ value: k, label: RESOURCE_KIND_LABELS[k] })),
  },
  { name: "examYear", label: "Exam year", type: "number" as const, placeholder: "Optional, e.g. 2023", min: 1950, max: 2100 },
];

const selectClass = "w-full min-w-0 h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground";

const targetKey = (t: Target) => `${t.scope}:${t.scopeId}`;

const toPlaces = (links: ResourceLink[]): Place[] =>
  links.map((l) => ({
    scope: l.scope,
    scopeId: l.scopeId,
    from: l.startPage ? String(l.startPage) : "",
    to: l.endPage ? String(l.endPage) : "",
  }));

// the API rejects null, so an empty page is left out
const toLinks = (places: Place[]): ResourceLinkInput[] =>
  places.map((p) => ({
    scope: p.scope,
    scopeId: p.scopeId,
    ...(p.from ? { startPage: Number(p.from) } : {}),
    ...(p.to ? { endPage: Number(p.to) } : {}),
  }));

// the server returns links in its own order
const sameLinks = (a: ResourceLinkInput[], b: ResourceLinkInput[]) => {
  const key = (links: ResourceLinkInput[]) => JSON.stringify(links.map((l) => JSON.stringify(l)).sort());
  return key(a) === key(b);
};

const pageError = ({ from, to }: Place) =>
  to && !from
    ? "Enter the first page too"
    : to && Number(to) < Number(from)
      ? "The last page cannot be before the first"
      : null;

const useUnit = (id: string) =>
  useQuery({
    queryKey: ["hierarchy", "unit", id],
    queryFn: async () => (await apiClient.get<unknown, ApiResponseEnvelope<Unit>>(`/units/${id}`)).data,
  });

function SubjectName({ semesterId, subjectId }: { semesterId: string; subjectId?: string }) {
  const { data } = useSubjects(semesterId);
  return <>{data?.find((s) => s.id === subjectId)?.name ?? "Subject"}</>;
}

function UnitInSubject({ subjectId, id }: { subjectId: string; id: string }) {
  const { data } = useUnits(subjectId);
  return <>{data?.find((u) => u.id === id)?.title ?? "Unit"}</>;
}

function LessonInSubject({ subjectId, id }: { subjectId: string; id: string }) {
  const { data } = useLessons(subjectId);
  return <>{data?.find((l) => l.id === id)?.title ?? "Lesson"}</>;
}

// a semester link holds only the unit or lesson id, so its subject is looked up through it
function UnitInSemester({ semesterId, id }: { semesterId: string; id: string }) {
  const { data } = useUnit(id);
  return (
    <>
      <SubjectName semesterId={semesterId} subjectId={data?.subjectId} /> · {data?.title ?? "Unit"}
    </>
  );
}

function LessonInSemester({ semesterId, id }: { semesterId: string; id: string }) {
  const { data } = useLesson(id);
  return (
    <>
      <SubjectName semesterId={semesterId} subjectId={data?.subjectId} /> · {data?.title ?? "Lesson"}
    </>
  );
}

export function PlaceName({ home, scope, scopeId }: Target & { home: ResourceHome }) {
  if (scope === home.scope) return <>Whole {scope}</>;
  if (scope === "subject") return <SubjectName semesterId={home.id} subjectId={scopeId} />;
  if (home.scope === "subject") {
    return scope === "unit" ? (
      <UnitInSubject subjectId={home.id} id={scopeId} />
    ) : (
      <LessonInSubject subjectId={home.id} id={scopeId} />
    );
  }
  return scope === "unit" ? (
    <UnitInSemester semesterId={home.id} id={scopeId} />
  ) : (
    <LessonInSemester semesterId={home.id} id={scopeId} />
  );
}

interface PickerProps {
  value: string;
  onChange: (value: string) => void;
  taken: Set<string>;
  selectRef?: React.Ref<HTMLSelectElement>;
}

function PartSelect({ subjectId, value, onChange, taken, selectRef }: PickerProps & { subjectId: string }) {
  const units = useUnits(subjectId);
  const lessons = useLessons(subjectId);
  const loadError = (!units.data && units.error) || (!lessons.data && lessons.error);

  const option = (key: string, label: string) => (
    <option key={key} value={key} disabled={taken.has(key)}>
      {label}
    </option>
  );
  const lessonOptions = (unitId: string | null) =>
    lessons.data?.filter((l) => l.unitId === unitId).map((l) => option(`lesson:${l.id}`, l.title)) ?? [];
  const ungrouped = lessonOptions(null);

  return (
    <>
      <select
        ref={selectRef}
        aria-label="Subject, unit or lesson to add"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={selectClass}
      >
        <option value="">Choose a place...</option>
        {option(`subject:${subjectId}`, "Whole subject")}
        {units.data?.map((u) => (
          <optgroup key={u.id} label={u.title}>
            {option(`unit:${u.id}`, `${u.title} (whole unit)`)}
            {lessonOptions(u.id)}
          </optgroup>
        ))}
        {ungrouped.length > 0 && (
          <optgroup label={units.data?.length ? "Lessons without a unit" : "Lessons"}>{ungrouped}</optgroup>
        )}
        {(units.isLoading || lessons.isLoading) && <option disabled>Loading...</option>}
      </select>
      {loadError && (
        <p role="alert" className="text-[11px] text-destructive">
          {errorMessage(loadError, "Could not load units and lessons")}
        </p>
      )}
    </>
  );
}

function SemesterPicker({ semesterId, value, onChange, taken, selectRef }: PickerProps & { semesterId: string }) {
  const { data: subjects, error } = useSubjects(semesterId);
  const [subjectId, setSubjectId] = useState("");
  const whole = `semester:${semesterId}`;

  return (
    <>
      <select
        ref={selectRef}
        aria-label="Semester or subject to add"
        value={value === whole ? whole : subjectId}
        onChange={(e) => {
          const next = e.target.value;
          const isSubject = next !== "" && next !== whole;
          setSubjectId(isSubject ? next : "");
          onChange(!isSubject ? next : taken.has(`subject:${next}`) ? "" : `subject:${next}`);
        }}
        className={selectClass}
      >
        <option value="">Choose a place...</option>
        <option value={whole} disabled={taken.has(whole)}>
          Whole semester
        </option>
        {subjects?.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      {error && !subjects && (
        <p role="alert" className="text-[11px] text-destructive">
          {errorMessage(error, "Could not load subjects")}
        </p>
      )}
      {subjectId && <PartSelect subjectId={subjectId} value={value} onChange={onChange} taken={taken} />}
    </>
  );
}

interface PlacesFieldProps {
  home: ResourceHome;
  places: Place[];
  onChange: (places: Place[]) => void;
  picked: string;
  onPick: (value: string) => void;
}

function PlacesField({ home, places, onChange, picked, onPick }: PlacesFieldProps) {
  const baseId = useId();
  const pickerRef = useRef<HTMLSelectElement>(null);
  const [round, setRound] = useState(0);
  const picker = { value: picked, onChange: onPick, taken: new Set(places.map(targetKey)), selectRef: pickerRef };

  const edit = (index: number, change: Partial<Place>) =>
    onChange(places.map((p, i) => (i === index ? { ...p, ...change } : p)));

  const add = () => {
    const [scope, scopeId] = picked.split(":") as [LinkScope, string];
    onChange([...places, { scope, scopeId, from: "", to: "" }]);
    onPick("");
    setRound(round + 1);
    // the button that had focus is about to be disabled
    requestAnimationFrame(() => pickerRef.current?.focus());
  };

  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-xs font-medium text-foreground">Applies to</legend>
      <p role="status" className={places.length ? "sr-only" : "text-[11px] text-amber-600 dark:text-amber-400"}>
        {places.length
          ? `Applies to ${places.length} ${places.length === 1 ? "place" : "places"}`
          : "Not linked: students will not see it on any lesson"}
      </p>

      {places.length > 0 && (
        <ul className="rounded-md border border-border divide-y divide-border">
          {places.map((place, i) => {
            const nameId = `${baseId}-${targetKey(place)}`;
            const problem = pageError(place);
            return (
              <li key={targetKey(place)}>
                <div role="group" aria-labelledby={nameId} className="p-2 space-y-1.5">
                  <div className="flex items-start gap-2">
                    <span id={nameId} className="min-w-0 flex-1 text-xs text-foreground break-words">
                      <PlaceName home={home} scope={place.scope} scopeId={place.scopeId} />
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      title="Remove place"
                      onClick={() => {
                        onChange(places.filter((_, index) => index !== i));
                        pickerRef.current?.focus();
                      }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    {(["from", "to"] as const).map((side) => (
                      <label key={side} className="flex min-w-0 flex-1 items-center gap-1.5">
                        <span className="shrink-0">{side === "from" ? "From page" : "to page"}</span>
                        <Input
                          type="number"
                          min={1}
                          max={10000}
                          value={place[side]}
                          onChange={(e) => edit(i, { [side]: e.target.value })}
                          placeholder="Any"
                          aria-invalid={!!problem}
                          aria-describedby={problem ? `${nameId}-error` : undefined}
                          className="h-7 text-xs"
                        />
                      </label>
                    ))}
                  </div>
                  {problem && (
                    <p id={`${nameId}-error`} className="text-[11px] text-destructive">
                      {problem}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1 space-y-2">
          {home.scope === "subject" ? (
            <PartSelect subjectId={home.id} {...picker} />
          ) : (
            <SemesterPicker key={round} semesterId={home.id} {...picker} />
          )}
        </div>
        <Button type="button" variant="outline" className="gap-1.5 text-xs" disabled={!picked} onClick={add}>
          <Plus className="w-3.5 h-3.5" />
          Add place
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        A place covers every lesson in it. Pages are optional: the PDF opens at the first one.
      </p>
    </fieldset>
  );
}

export function ResourceDialog({
  open,
  onOpenChange,
  home,
  defaultTarget,
  resource,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  home: ResourceHome;
  defaultTarget?: Target;
  resource?: Resource;
}): React.ReactElement {
  const create = useCreateNode<Resource>(home.scope === "subject" ? "resource" : "semester-resource", home.id);
  const update = useUpdateNode<Resource>("resource");
  const setLinks = useSetResourceLinks();
  const upload = useUploadResourcePdf();

  const startPlaces = (): Place[] =>
    resource
      ? toPlaces(resource.links)
      : [{ ...(defaultTarget ?? { scope: home.scope, scopeId: home.id }), from: "", to: "" }];

  // what the server holds now; set after a create, so a retry continues with that resource
  const [saved, setSaved] = useState(resource);
  const [places, setPlaces] = useState(startPlaces);
  const [picked, setPicked] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploaded, setUploaded] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  const busy = useRef(false);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setSaved(resource);
      setPlaces(startPlaces());
      setPicked("");
      setFile(null);
      setUploaded(false);
    }
  }

  const save = async (v: FormValues) => {
    if (picked) throw new Error('You chose a place but did not add it. Press "Add place", or set it back to "Choose a place...".');
    if (places.some(pageError)) throw new Error("Check the page numbers under Applies to");

    const title = v.title.trim();
    const kind = (v.kind || "other") as ResourceKind;
    const examYear = v.examYear ? Number(v.examYear) : null;
    const links = toLinks(places);

    let current = saved;
    let detailsSaved = false;
    if (!current) {
      current = await create.mutateAsync({ title, kind, ...(examYear ? { examYear } : {}), links });
      setSaved(current);
    } else if (title !== current.title || kind !== current.kind || examYear !== current.examYear) {
      current = await update.mutateAsync({ id: current.id, input: { title, kind, examYear } });
      setSaved(current);
      detailsSaved = true;
    }

    if (file && !uploaded) {
      try {
        await upload.mutateAsync({ id: current.id, file });
      } catch (err) {
        throw new Error(
          `The resource is saved, but its PDF was not uploaded: ${errorMessage(err, "Could not upload the PDF")}. Press Save to try the upload again.`
        );
      }
      setUploaded(true);
    }

    // an upload that reached the server but looked failed makes its retry a replacement, which clears the pages
    const pagesAtRisk = !!saved && !!file && links.some((l) => l.startPage);
    if (pagesAtRisk || !sameLinks(links, toLinks(toPlaces(current.links)))) {
      try {
        setSaved(await setLinks.mutateAsync({ id: current.id, links }));
      } catch (err) {
        const message = errorMessage(err, "Could not save the places");
        throw new Error(
          detailsSaved || file
            ? `Everything except "Applies to" is saved. Places were not changed: ${message}. Press Save to try again.`
            : message
        );
      }
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => {
        // closing mid-save would hide a failure
        if (!busy.current) onOpenChange(next);
      }}
      title={resource ? "Edit resource" : "Add resource"}
      submitLabel={saved ? "Save" : "Create"}
      fields={fields}
      initialValues={
        resource
          ? { title: resource.title, kind: resource.kind, examYear: resource.examYear ? String(resource.examYear) : "" }
          : { kind: "pyq" }
      }
      onSubmit={async (v) => {
        busy.current = true;
        try {
          await save(v);
        } finally {
          busy.current = false;
        }
      }}
    >
      {/* FormDialog does not scroll, so this part does: everything else in it takes about 27rem */}
      <div className="-mx-1 px-1 pb-1 space-y-4 min-h-40 max-h-[calc(100dvh-27rem)] overflow-y-auto">
        {!resource &&
          (uploaded ? (
            <p className="text-xs text-muted-foreground">PDF uploaded</p>
          ) : (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-foreground">PDF file</span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-muted-foreground file:mr-2 file:rounded-md file:border-0 file:bg-muted file:px-2 file:py-1 file:text-xs file:text-foreground"
              />
              <span className="text-[11px] text-muted-foreground">Optional now; you can upload it later. Up to 25 MB.</span>
            </label>
          ))}
        <PlacesField home={home} places={places} onChange={setPlaces} picked={picked} onPick={setPicked} />
      </div>
    </FormDialog>
  );
}
