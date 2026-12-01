Knovara neutral UI redesign

Extract into the existing repository root (the folder containing .git and frontend). Replace matching files. This is a frontend overlay, not a complete repository. Based on the fixed source plus the TanStack Query and PDF/DOCX scrolling updates. Existing package manifests, routing, backend and SQL are not included or changed.

Build: cd frontend && npm run build
If TanStack Query was not installed yet, run npm install @tanstack/react-query@5 before building.

Commit from repository root: git add .; git status; git commit -m "style: redesign Knovara with a neutral design system"; git push origin main

Design: #FAFAFA and #0A0A0A canvases, hairline borders, vermilion accent, Geist and Geist Mono via Google Fonts with system fallbacks. Document preview content is not intentionally restyled. Syntax transpilation passed; dependency-aware build and browser tests were not run.
