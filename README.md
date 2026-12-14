# QFrontend

Web app of the QExpress workshop system (React, TypeScript, Vite, Tailwind). Project rules live in `../CLAUDE.md`.

```bash
npm install
npm run dev        # http://127.0.0.1:5183, proxies /api to the backend on port 8030
```

| Task                                        | Command                                                     |
| ------------------------------------------- | ----------------------------------------------------------- |
| Everything the CI checks                    | `npm run check`                                             |
| Format and autofix                          | `npm run fix`                                               |
| Regenerate API types after a backend change | `npm run api`                                               |
| Tests                                       | `npm test`                                                  |
| Mutation testing                            | `npm run mutants` (report in `reports/mutation/index.html`) |

`npm run api` copies `../QBackend/openapi.json` and regenerates `src/shared/api/schema.d.ts`; commit both.
