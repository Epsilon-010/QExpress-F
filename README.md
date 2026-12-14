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

## Screens

| Route    | Who can open it | What it is                                        |
| -------- | --------------- | ------------------------------------------------- |
| `/login` | anyone          | Email and password login, with the server status  |
| `/`      | admin, staff    | Home page inside the app layout                   |
| `/users` | admin           | List, create, edit and delete users of the system |

An anonymous visitor is sent to `/login` and returned to the page they were opening. A `staff` user who opens
`/users` sees a "no permission" page. The screens only decide what is offered: the backend enforces every
permission.

## Session

The session lives in httpOnly cookies, so the app never reads a token. `src/shared/api/client.ts` is the only
HTTP client: after a 401 it calls `POST /api/v1/auth/refresh` once (one shared call for every request that failed
at the same time, because a refresh token works exactly once) and repeats the request. When the refresh is
rejected, the session provider in `src/features/auth/` returns the app to the login page.

## Tests

Tests replace global `fetch` with `stubApi` from `src/test/fakeApi.ts` (a route table that records every request)
and render the whole app with `renderApp` from `src/test/renderApp.tsx`.

`npm run api` copies `../QBackend/openapi.json` and regenerates `src/shared/api/schema.d.ts`; commit both.
