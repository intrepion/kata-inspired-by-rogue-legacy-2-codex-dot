# Heirs of the Hollow authored coverage

With Node 24, run `npm ci --prefix .github/coverage`, then `npm --prefix .github/coverage run report`.
All authored runtime TypeScript is measured. Use branch and statement coverage alongside line coverage because the source packs many statements on individual lines.
The UI tests use real handlers with deterministic in-memory DOM and Canvas fixtures. Selected late-game tests prepare positions, equipment or combat state using a setup helper appended after instrumentation; the helper is neither counted nor shipped. Drawing calls, not visual output, are tested. The report sets no gate and changes no runtime files.
