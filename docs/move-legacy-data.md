# Moving the old data into the new schema

`scripts/move-legacy-data.mjs` moves the data of the old papers/questions app into the course hierarchy tables, in the same database. It needs Node 24.2 or newer.

Running `pnpm db:migrate` directly on the old database does not work: migration 0000 creates tables that already exist, and 0003 drops the old ones. The script first parks the old tables in a schema called `legacy`. It never deletes a row, a table or a Cloudinary file.

## Before you start

- Stop the old app, including the deployed one. From `prepare` on, it no longer finds its tables.
- Make a backup, for example `pg_dump "<session pooler URL>" -Fc -n public -f solvedesk-before.dump`.

## Commands, in this order (PowerShell)

```powershell
# Session pooler (5432) instead of the transaction pooler (6543): migrations use prepared statements
$env:DATABASE_URL = node --env-file=.env.local -p "process.env.DATABASE_URL.replace(':6543/', ':5432/')"

node --env-file=.env.local scripts/move-legacy-data.mjs status
node --env-file=.env.local scripts/move-legacy-data.mjs prepare          # shows the tables, changes nothing
node --env-file=.env.local scripts/move-legacy-data.mjs prepare --yes
pnpm db:migrate
node --env-file=.env.local scripts/move-legacy-data.mjs copy             # rehearsal: full report, then rolled back
node --env-file=.env.local scripts/move-legacy-data.mjs copy --yes
node --env-file=.env.local scripts/move-legacy-data.mjs copy-pdfs        # lists the PDFs
node --env-file=.env.local scripts/move-legacy-data.mjs copy-pdfs --yes
node --env-file=.env.local scripts/move-legacy-data.mjs status

Remove-Item Env:DATABASE_URL
```

Every command prints the host first. Check it. Stop at the first error; each step can be run again safely. `copy-pdfs` needs `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`.

If `copy` says rows have no owner, run it with `--owner=<email>`: that user gets them.

## Going back

```powershell
node --env-file=.env.local scripts/move-legacy-data.mjs undo             # shows what would happen
node --env-file=.env.local scripts/move-legacy-data.mjs undo --yes
```

This works after any step, as long as the schema `legacy` exists. It refuses when something was added, edited or deleted in the new app after the copy. `--force` goes back anyway. The new tables are not deleted: they are kept in a schema named `undone_<time>`. New sign-ins do not count as changes.

When you are sure about the new app, drop `legacy` (and any `undone_…` schema) by hand. After that there is no way back.

## Where things go

| Old | New |
| --- | --- |
| course | course with Year 1 and Semester 1; category becomes the exam name; description becomes the lesson "About this course" |
| subject | subject; its notes and revision text become the lessons "Subject notes" and "Last minute revision" |
| subject note | lesson with notes, in a unit named after `unit_name` (no unit when that is empty) |
| paper | previous-year PDF linked to its subject; the year is set when the exam text holds exactly one plausible year |
| questions and their notes | one lesson "Solutions: …" per paper with number, page, status, prompt, solution and revision text |
| formula | formula on the paper's solutions lesson, otherwise on a lesson "Formulas" |

- Titles that are too long are shortened, duplicate names get " (2)". The report lists each one with the full old text.
- Content that one user wrote in another user's subject goes to that user's own copy of the subject.
- PDFs that Cloudinary blocks from public download (its default) are fetched with a signed link from the same account.
- Images in notes keep their old public Cloudinary addresses. Do not delete `solvedesk/snips` in Cloudinary.
- Not carried over, but still in `legacy`: question crop rectangles, page rotations, and annotations the new format rejects.
- PDFs and drawings that the old app saved only in a browser are not in the database and are not moved.
