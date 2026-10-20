# Rollback

GitHub starting point: b54b095ec3a52b6397835786876045f77b2ef5fd. Sites v6 source: 667e180441f71692727963d9f50130fcc56d8c4c. Both histories are retained; never force-reset a shared branch.

For application rollback, create a new branch from the current head, revert the implementation commits (review merge parents explicitly), run frozen install/check/browser/build, and publish a new version with the existing project_id. Alternatively select the existing previously saved Sites v6 version after inspecting its provenance and deploy that saved version. Preserve audience and bindings.

User documents live in browser memory or user-downloaded files; there is no production database migration to reverse. Session schema1 and DPRO1/TPPF1 remain compatible. Rollback does not restore an unsaved browser document; download a session first.
