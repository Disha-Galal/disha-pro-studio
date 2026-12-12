# Baseline — 2026-10-20

Working repository: Disha-Galal/disha-pro-studio at b54b095ec3a52b6397835786876045f77b2ef5fd.
Handoff source: Sites v6, 667e180441f71692727963d9f50130fcc56d8c4c. All 322 supplied source hashes verified before edits. The original handoff is retained separately.

The newer GitHub repository removes unused scaffolding and contains an earlier page/i18n revision missing several baseline guards. Preserve the repository history and restore those guards through the new controllers. The Sites project ID was retained for the historical deployment only and is no longer used after migration to an independent Cloudflare Worker.

Environment: Linux x64, Node 24.19.0, pnpm 11.25.0. Fresh frozen installation passed after restoring executable modes on four shell helpers. Typecheck and production build passed. Lint failed with the two documented errors (effect state initialization and logo navigation).

Commands: `bash scripts/install-pnpm.sh`, `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm build`.
Historical build contract: `dist/client` + `dist/server` (Vinext/Sites Worker); no `out/` deployment. The current Worker target is independent Cloudflare Workers.

User explicitly authorizes implementation of the full core plan, new Disha Pro Studio branding, and publication to GitHub. This supersedes the handoff's local-only/stage-only delivery restrictions. Optional paid/provider stages 06/07 remain out of scope.
