# Dependency decisions — 2026-10-20

Owner: Disha Pro Studio maintainers. Scope: core local plan 00→01→02→03→04→05→08. Browser BYOK and server proxy (06/07) are intentionally not enabled.

| Area | Decision | Evidence / remaining condition |
|---|---|---|
| Spreadsheet parser | xlsx 0.18.5 → official SheetJS 0.20.3 tarball, exact URL + lockfile integrity | https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz; fixes GHSA-4r6h-8v6p-xvw6 and GHSA-5pgg-2g8v-p4x9. No runtime CDN loader. XLS/XLSX Arabic multi-sheet corpus passes in Node and real Worker. |
| Next / React / RSC | next and eslint-config-next 16.3.4→16.3.8; React/DOM/RSC 19.2.6→19.2.8 | Fixes reported Next critical GHSA-vcvr-r3jv-pc5j and RSC GHSA-wx67-qw84-cm4g. No app ImageResponse routes or imports. Framework/Sites preserved and build/smoke checked. |
| Vite | 8.0.13→8.0.16 | Patches GHSA-v6wh-96g9-6wx3 and GHSA-fx2h-pf6j-xcff without changing framework generation. |
| Transitive patches | Scoped, exact overrides in pnpm-workspace.yaml | undici 7.29.1, ws 8.21.0, js-yaml 4.3.2, brace-expansion 1.1.21/5.0.12, source-map-js 1.2.2, sharp 0.35.5, browserslist 4.28.7, baseline-browser-mapping 2.11.0, image-size 2.0.3, fast-uri 3.1.8, Babel 7.29.6, fflate 0.7.5 under opentype, esbuild 0.28.1 for modern consumers. Same-major patches except modern esbuild, whose transform/build compatibility is checked. No force audit fix. |
| DOCX / markup | Replace Mammoth import with bounded ZIP + streaming XML text reader; remove unused Mammoth dependency | Prevents duplicate unbounded ZIP decoding and removes argparse/sprintf-js path. DOCX paragraphs/tabs/footnotes/endnotes retained; generated DOCX roundtrip passes. htmlparser2 10.0.0 and saxes 6.0.0 work in Workers; no DOM injection, external entities or resource loading. |
| PDF | pdfjs-dist 6.3.289 preserved | Public worker compared byte-for-byte with installed package; fonts/CMaps/licenses retained. Layout moved to Worker. |
| OCR | Tesseract 7 and matching core, OEM1 LSTM | Versioned code, WASM and ara/eng models served from local public/ocr; checksums/licenses retained. Actual browser OCR passes. |

Fresh audit: **65 → 2 advisories**, zero critical. The tool result is a dependency inventory, not a statement that every advisory was exploitable in the app.

Remaining advisory classifications:

- **GHSA-vfj7-8cjw-p6xm, braces 3.0.3, high, no patched release reported.** Reached by micromatch→fast-glob under eslint-config-next and Vinext's build-time dynamic-import tooling. Uploaded document contents never enter glob expansion. Builds use trusted repository patterns; production document processing does not import these tools. Mitigation: build-only trusted inputs, no service accepting user-controlled build globs. Review when a patched compatible braces/micromatch release is available, or before introducing untrusted source builds. Owner: maintainers.
- **GHSA-67mh-4wv8-2f99, esbuild 0.18.20, moderate.** Legacy dependency under drizzle-kit→@esbuild-kit/esm-loader, retained developer scaffolding. It is not the active Vite dev server or production parser; no exposed esbuild serve() endpoint. New Vite/tsx consumers use patched 0.28.1. Review with a compatible drizzle-kit migration or deliberate removal of database examples. Owner: maintainers.

Unused UI/database example files are retained; deleting them was not required to repair the active product. No assumption that deleting scaffold reduces initial transfer size. pnpm lockfile is authoritative and installations remain frozen in CI. All 322 supplied baseline hashes passed; original handoff was kept unchanged outside this checkout.
