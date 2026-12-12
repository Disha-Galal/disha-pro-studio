# Disha Pro Studio

**Browser-based document processing studio · Extract · Edit · Convert · Analyze · Create**

Disha Pro Studio is a bilingual Arabic/English browser application for local document workflows, deployed independently on Cloudflare Workers.

**Open the public app:** https://disha-pro-studio.disha-labs.workers.dev

**DISHA LABS:** https://disha-galal.github.io/disha-labs/

المعالجة المحلية لا تتطلب حساب ChatGPT أو مفتاح API. ملفاتك لا تُرفع إلى خدمة AI؛ لا يوجد تكامل API أو خادم AI مفعّل. أسماء تسجيل الدخول القديمة، إن وُجدت في ملفات التوافق التاريخية، ليست مطلوبة للتشغيل.

## Features

- Read text/code, PDF, DOCX, XLS/XLSX, PPTX, ODT, EPUB, and images with Arabic and English OCR.
- Arabic-aware text cleanup, search, extraction, comparison, and undo/redo.
- Large documents remain intact and are edited in sections; search, copy, analysis, save, and export operate on the full document.
- Local Prompt Studio with extractive summaries and prompt generation; no external AI calls.
- DPRO1 AES-GCM encryption with PBKDF2-SHA256 (600,000 iterations), plus legacy TPPF1 decryption support.
- Export TXT/MD/HTML/JSON/CSV/DOCX or print to PDF. Export is text-based and does not recreate original layout.
- Session JSON is unencrypted and excludes passwords and original files; documents are not auto-saved.

PDF/OCR outputs should be reviewed. See [supported formats, limits, and implementation details](START_HERE_AR.md).

## Development and verification

Requires Node.js >=22.13 and pnpm 11.25.0:

```bash
pnpm install --frozen-lockfile
pnpm dev
pnpm check
pnpm test:browser
pnpm build
pnpm start
```

`pnpm start` runs the built Worker locally with Wrangler. Browser tests require Chromium; set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` if it is not at `/usr/bin/chromium`.

## Cloudflare Workers deployment

The project builds with **Vinext + Vite + `@cloudflare/vite-plugin`** into `dist/client` and `dist/server`; do not use `next build` or deploy an `out/` directory. GitHub Actions validates pull requests. A separate manual workflow builds, tests, and deploys the `disha-pro-studio` Worker from `main`.

Production deployment is configured and was verified on 2026-12-12. The manual **Deploy to Cloudflare Workers** workflow runs tests, builds the Worker, smoke-tests it locally, deploys to Cloudflare, then checks the public URL for HTTP 200 and Arabic/RTL markup without authentication.

The deployment uses the Cloudflare Workers free plan; no paid services or API backends are configured. Never commit or expose the Cloudflare token. Update the repository's GitHub **Homepage** metadata separately to the public URL; the current automation identity cannot edit repository settings.

## Limits and project notes

20 MiB per file before encryption; 2 million characters per document; 10 files/60 MiB per batch; 60 MiB expanded archive/4,096 entries; 64 sheets/100,000 rows/500,000 cells for spreadsheets; 16 million image pixels; 200 PDF pages or 20 OCR pages.

The former ChatGPT Sites project is retained only in Git history. This source no longer depends on its credentials or project ID. The current candidate is `3.0.0-rc.1`; see [test results](TEST_RESULTS.md), [release acceptance](RELEASE_ACCEPTANCE.md), [dependency decisions](docs/dev/DEPENDENCY_DECISIONS.md), and [rollback plan](ROLLBACK_PLAN.md). لا ننسب اختبارات Linux إلى هاتف Android فعلي.
