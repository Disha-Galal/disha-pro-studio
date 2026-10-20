# Candidate verification — 2026-10-20

Version 3.0.0-rc.1; branch codex/parseflow-stability-v3. GitHub base b54b095ec3a52b6397835786876045f77b2ef5fd; Sites baseline 667e180441f71692727963d9f50130fcc56d8c4c. Exact final source is recorded by SOURCE_MANIFEST_SHA256.json and the Git commit containing this report. This replaces historical assertions, not evidence from the supplied audit.

Environment: Linux x64, Node24.19.0, pnpm11.25.0, system Chromium through Playwright1.58.2.

| Command/check | Result |
|---|---|
| Handoff verify_sources.py | PASS, all322 original files; original handoff unchanged |
| pnpm install --frozen-lockfile | PASS, exit0 |
| pnpm typecheck | PASS, exit0 |
| pnpm lint | PASS, exit0, zero warnings/errors; only licensed upstream minified assets excluded |
| pnpm test | PASS, 10 test groups, exit0 |
| pnpm test:browser | PASS, 17 test cases, exit0 |
| pnpm build | PASS, exit0, Vinext/Sites dist/client + dist/server |
| Local production Worker smoke (pnpm start --port8787) | PASS: HTTP, metadata, manual typing, built transform Worker, built Prompt Studio Worker, AR switch, desktop/mobile screenshots; zero page errors/external requests observed |
| pnpm audit --json | 2 advisories: one build-only high and one dormant developer-tool moderate; no critical; classified in DEPENDENCY_DECISIONS.md |
| PDF worker comparison | Byte-identical to pdfjs-dist6.3.289 |

Regression coverage: 20MiB DPRO1 roundtrip (+49-byte envelope), wrong password/tamper/truncation/oversize, independent Python TPPF1 vector, Office identity/corruption/expansion budgets including forged metadata, XLS/XLSX Arabic multi-sheet, DOCX roundtrip, EPUB/slide order, inert markup/DTD rejection, CSV controls/quotes/BOM, manual undo/redo/coalescing/memory bound, literal replacement, PDF-as-TXT recovery, actual PDF columns and blank PDF, real Arabic+English-engine OCR from synthetic image, repeated picker selection,11-file rejection, legacy session restore, hostile-regex timeout/cancel/Worker unavailable, stale AI apply, output source spans/Unicode digits, all7prompt goals in both languages and 11999/12000/12001/31999/32000/32001 boundaries with reconstruction of the exact input. Local engine tested with fetch forbidden; production smoke observed no external requests.

Responsive checks:360/390/768/1366px, AR/EN RTL/LTR,200%root font sizing. Real browser UI zoom, screen-reader audit, hardware Android/IME and broad handwritten Arabic OCR are not verified. These checks are not a WCAG certification.

Performance: input-event→next-frame p95 was approximately423ms near2M characters with the full native textarea, and approximately16ms after explicit section editing.10k/100k samples also below100ms. See docs/dev/PERFORMANCE.json for exact measurements and limitations. Tests also verify section edits and session download retain every source character. This is desktop-browser evidence, not phone performance.

Earlier test runs exposed and repaired Vinext worker URL rewriting (use Vite ?worker constructor), missing empty-note filtering in DOCX, and native large-text layout costs. Runs interrupted by dev-server rebuilds are excluded from final evidence. The final17-case run used stable source with no concurrent build.
