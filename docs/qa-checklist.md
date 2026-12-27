# Manual QA checklist

There are no automated tests, so run through this before each release. Use two normal accounts (A and B) and one admin account. Keep the browser dev tools Network tab open.

## Auth

- [ ] Signed out, `/papers`, `/dashboard` and `/profile` redirect to `/login`.
- [ ] `curl -H "Cookie: better-auth.session_token=fake" <app>/api/v1/papers` returns 401.
- [ ] Sign up a new account: you land in the app and see exactly 4 starter papers, and the GATE 2024 paper has 4 questions and 2 notes.
- [ ] Delete all 4 starter papers and reload: the list stays empty (no re-seeding).
- [ ] Forgot password sends an email (or, in dev without SMTP, logs the link). The token and link never appear in production logs.
- [ ] Resetting to the same password is rejected.
- [ ] Sign out from the sidebar and from the profile page: both land on `/login`, and the back button doesn't show the previous user's data.

## Ownership (user B against user A's data)

Copy a paper ID and question ID from user A's Network tab, then, as B:

- [ ] Open `/papers/<A's paper id>`: not found.
- [ ] `GET /api/v1/questions?paperId=<A's paper>` returns 404.
- [ ] `GET /api/v1/notes?paperId=<A's paper>` returns 404.
- [ ] `POST /api/v1/notes` with B's own `paperId` and A's `questionId` returns 404, and A's note is unchanged.
- [ ] `DELETE /api/v1/papers/<A's paper>` returns 404, and the paper still exists for A.
- [ ] `GET /api/v1/papers/<A's paper>/pdf` and `GET /api/v1/questions/<A's question>/snip` return 404.
- [ ] As admin, `/papers` opens in watcher mode with A's and B's papers listed, and A's PDF opens. `/papers?watcher=false` shows only the admin's own papers.

## Papers list and dashboard

- [ ] Typing in search sends one request after you stop typing (not one per keystroke), and the table doesn't flash a skeleton.
- [ ] Searching for `%` or `_` matches only papers whose title, exam, subject, or owner's name or email contains that character.
- [ ] The subject filter works regardless of case, and after picking a subject the dropdown still lists every subject.
- [ ] With more than 50 papers, "Load more" appears and loads the rest without duplicates.
- [ ] Marking questions solved, doubt or revision updates the counts on `/papers` and `/dashboard`.

## Workspace

- [ ] Clicking a question highlights it instantly and the URL gets `?q=<id>` with no network request for the page. Reloading keeps the same question.
- [ ] Upload a small PDF: it renders, and opening the paper in another browser shows the same PDF.
- [ ] Upload a 15–25 MB PDF: it succeeds and renders fully.
- [ ] Upload a file over 25 MB, or a non-PDF renamed to `.pdf`: you see a clear error.
- [ ] Snip a question: a new question appears with the image. The image URL is `/api/v1/questions/<id>/snip`, not `data:`.
- [ ] Two quick snips on the same paper get consecutive numbers (for example Q5 and Q6), never a duplicate.
- [ ] Save solution notes, then LMR notes: both persist after a reload, and neither overwrites the other.
- [ ] `POST /api/v1/notes` with only `questionId` and `paperId` returns 400 and leaves the note unchanged.
- [ ] A note containing `<img src=x onerror=alert(1)>` and `[x](javascript:alert(1))` renders as harmless text or link text, with no alert.
- [ ] Math renders: inline `$x^2$`, block `$$...$$`, and one-line `$$...$$`. Inline code in notes uses a monospace font.
- [ ] Pin a formula, then delete it: both persist after a reload.
- [ ] Delete a paper that has a PDF and snips: its files are gone from Cloudinary's `papers/` and `snips/<paperId>/` folders.

## Profile

- [ ] Change the target exam and save: the dashboard banner shows the new value without a reload.
- [ ] `PATCH /api/v1/user/profile` with only `name` leaves the target exam and score unchanged.

## Limits and errors

- [ ] More than 30 paper creations in a minute returns 429 with a `Retry-After` header.
- [ ] A JSON body over 2 MB sent without a `Content-Length` header (chunked) returns 413.
- [ ] With the database unreachable, saving a note shows an error. It never shows as saved.
