import type { Lesson, Unit } from "@/lib/api-types";

export interface LessonGroup {
  unit: Unit | null;
  lessons: Lesson[];
}

/** One group per unit in unit order, then the lessons without a (known) unit. */
export function groupLessons(units: Unit[], lessons: Lesson[]): LessonGroup[] {
  const known = new Set(units.map((u) => u.id));
  const groups: LessonGroup[] = units.map((unit) => ({ unit, lessons: lessons.filter((l) => l.unitId === unit.id) }));
  const loose = lessons.filter((l) => !l.unitId || !known.has(l.unitId));
  return loose.length ? [...groups, { unit: null, lessons: loose }] : groups;
}

/** The subject's lesson ids as shown on screen, or null when the saved positions already give that order. */
export function changedLessonOrder(units: Unit[], lessons: Lesson[]): string[] | null {
  const shown = groupLessons(units, lessons).flatMap((g) => g.lessons);
  const changed = shown.some((l, i) => i > 0 && l.position <= shown[i - 1].position);
  return changed ? shown.map((l) => l.id) : null;
}
