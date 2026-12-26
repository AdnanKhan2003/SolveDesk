import assert from "node:assert/strict";
import { test } from "node:test";
import type { LinkScope, ResourceKind } from "@/lib/api-types";
// @ts-expect-error -- node needs the .ts extension, tsc rejects it
import { closestFirst } from "./topic-resources.ts";

const row = (id: string, scope: LinkScope, kind: ResourceKind = "other", title = id) => ({
  id,
  kind,
  title,
  link: { scope },
});
const order = (rows: ReturnType<typeof row>[]) =>
  closestFirst(rows).map((r: ReturnType<typeof row>) => `${r.id}:${r.link.scope}`);

test("all four levels, closest first", () => {
  assert.deepEqual(
    order([row("a", "semester"), row("b", "subject"), row("c", "unit"), row("d", "lesson")]),
    ["d:lesson", "c:unit", "b:subject", "a:semester"]
  );
});

test("a PDF linked at two levels appears once, through its closest link", () => {
  assert.deepEqual(order([row("a", "semester"), row("b", "subject"), row("a", "unit")]), ["a:unit", "b:subject"]);
});

test("a lesson without a unit", () => {
  assert.deepEqual(order([row("a", "subject"), row("b", "lesson")]), ["b:lesson", "a:subject"]);
});

test("ties go by kind, then title", () => {
  assert.deepEqual(
    order([
      row("1", "subject", "other", "A"),
      row("2", "subject", "textbook", "A"),
      row("3", "subject", "pyq", "B"),
      row("4", "subject", "pyq", "A"),
      row("5", "subject", "syllabus", "A"),
    ]),
    ["4:subject", "3:subject", "5:subject", "2:subject", "1:subject"]
  );
});

test("input is not changed and may be empty", () => {
  const rows = [row("a", "semester"), row("b", "lesson")];
  closestFirst(rows);
  assert.equal(rows[0].id, "a");
  assert.deepEqual(closestFirst([]), []);
});
