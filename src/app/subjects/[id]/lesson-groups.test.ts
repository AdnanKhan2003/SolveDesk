import assert from "node:assert/strict";
import { test } from "node:test";
import type { Lesson, Unit } from "@/lib/api-types";
// @ts-expect-error -- node needs the .ts extension, tsc rejects it
import { changedLessonOrder, groupLessons } from "./lesson-groups.ts";

const unit = (id: string) => ({ id, title: id }) as Unit;
const lesson = (id: string, unitId: string | null, position: number) => ({ id, unitId, position }) as Lesson;
const shape = (units: Unit[], lessons: Lesson[]) =>
  groupLessons(units, lessons).map(
    (g: { unit: Unit | null; lessons: Lesson[] }) => `${g.unit?.id ?? "-"}:${g.lessons.map((l) => l.id).join("")}`
  );

test("groups follow unit order; empty units stay, an empty no-unit group does not", () => {
  assert.deepEqual(shape([unit("u2"), unit("u1")], [lesson("a", "u1", 0)]), ["u2:", "u1:a"]);
  assert.deepEqual(shape([unit("u1")], [lesson("a", null, 0), lesson("b", "u1", 1)]), ["u1:b", "-:a"]);
});

test("a lesson of an unknown unit is still shown", () => {
  assert.deepEqual(shape([unit("u1")], [lesson("a", "gone", 0)]), ["u1:", "-:a"]);
});

test("the order covers every lesson, and is null when positions already match", () => {
  const units = [unit("u1"), unit("u2")];
  assert.equal(changedLessonOrder(units, [lesson("a", "u1", 0), lesson("b", "u2", 3), lesson("c", null, 4)]), null);
  assert.deepEqual(
    changedLessonOrder(units, [lesson("a", "u1", 0), lesson("b", "u2", 1), lesson("c", null, 2), lesson("d", "u1", 3)]),
    ["a", "d", "b", "c"]
  );
});
