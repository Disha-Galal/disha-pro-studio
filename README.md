# Disha Pro Studio

**Browser-based document processing studio · Extract · Edit · Convert · Analyze · Create**

Disha Pro Studio is a bilingual Arabic/English browser application for local document workflows. It is being prepared for independent deployment to Cloudflare Workers. The verified public production URL is **pending Cloudflare account authorization and first deployment**. Follow [DISHA LABS](https://disha-galal.github.io/disha-labs/) for the product launch.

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

Before deploying, the repository owner must:

1. Enable the account's `workers.dev` subdomain in Cloudflare.
2. Create a Cloudflare API token scoped to the target account with Workers Scripts edit and Account read permissions.
3. In the GitHub repository, create the `cloudflare-production` Actions environment and add `CLOUDFLARE_API_TOKEN` as an environment secret and `CLOUDFLARE_ACCOUNT_ID` as an environment variable.
4. Run **Deploy to Cloudflare Workers** manually from `main`; confirm the published URL and test the public app before adding it to the repository Homepage and the DISHA LABS product catalog.

Never commit or expose the Cloudflare token. Deployment and the public URL are not claimed until that workflow succeeds and a public smoke test passes. The Cloudflare free plan is sufficient for the Worker; no paid services or API backends are configured.

## Limits and project notes

20 MiB per file before encryption; 2 million characters per document; 10 files/60 MiB per batch; 60 MiB expanded archive/4,096 entries; 64 sheets/100,000 rows/500,000 cells for spreadsheets; 16 million image pixels; 200 PDF pages or 20 OCR pages.

The former ChatGPT Sites project is retained only in Git history. This source no longer depends on its credentials or project ID. The current candidate is `3.0.0-rc.1`; see [test results](TEST_RESULTS.md), [release acceptance](RELEASE_ACCEPTANCE.md), [dependency decisions](docs/dev/DEPENDENCY_DECISIONS.md), and [rollback plan](ROLLBACK_PLAN.md). لا ننسب اختبارات Linux إلى هاتف Android فعلي.
