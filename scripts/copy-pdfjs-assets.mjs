// pdf.js fetches its image decoders, CMaps and standard fonts by URL, so serve the installed version's copies from public/
import { cpSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../node_modules/pdfjs-dist/", import.meta.url));
const target = fileURLToPath(new URL("../public/pdfjs/", import.meta.url));

rmSync(target, { recursive: true, force: true });
for (const dir of ["wasm", "cmaps", "standard_fonts"]) {
  cpSync(source + dir, target + dir, { recursive: true });
}
