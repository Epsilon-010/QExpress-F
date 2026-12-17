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

| Route               | Who can open it | What it is                                                                                                           |
| ------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------- |
| `/login`            | anyone          | Email and password login, with the server status                                                                     |
| `/`                 | admin, staff    | Home page inside the app layout                                                                                      |
| `/customers`        | admin, staff    | Search, page through, create and edit customers                                                                      |
| `/customers/:id`    | admin, staff    | Data of one customer and its vehicles; create and edit a vehicle                                                     |
| `/vehicles`         | admin, staff    | Search and page through every vehicle, with a link to its owner                                                      |
| `/workers`          | admin, staff    | List (active, inactive or all), create, edit, deactivate and reactivate                                              |
| `/orders/:id/print` | admin, staff    | The order with the layout of the paper form, on an oficio page (215.9 × 340 mm), for the print dialog of the browser |
| `/users`            | admin           | List, create, edit and delete users of the system                                                                    |
| `/audit`            | admin           | Every change, filtered by user, action and record; `?order=<id>` for one order                                       |

An anonymous visitor is sent to `/login` and returned to the page they were opening. A `staff` user who opens
`/users` or `/audit` sees a "no permission" page. The screens only decide what is offered: the backend enforces every
permission.

Lists read through `useLoaded` and screens send changes through `useChange` (both in `src/shared/api/`), which
turn an RFC 9457 answer into the Spanish message of `problemMessage`. Forms made only of text fields use
`TextForm` with a rules file per feature (`*FormRules.ts`): an edit sends only the fields that changed, and an
emptied optional field is sent as `""` so the backend clears it.

Each payment carries a `request_id` made by `newRequestId`: the form keeps it while the same payment is sent again, so
a retry after a lost answer does not charge twice, and takes a new one when the amount, the method or the date changes.

## Printed order

The customer and the vehicle are printed from the order, which keeps them as they were once it is closed.

`OrderPaper.tsx` copies the paper form of the workshop: its blocks, its texts and the rows of the inventory, which
come from the catalog by position. What an order does not have stays blank, to be written by hand; internal notes and
cancelled work are not printed. An order with more work than fits continues on a second page.

The header (owner, RFC, addresses and phones) is not in the code because this repository is public. Copy `.env.example`
to `.env.local`, fill in the `VITE_WORKSHOP_*` variables and restart or rebuild: the values are fixed at build time.
They end up in the built files, so anyone who can open the app can read them.

## Session

The session lives in httpOnly cookies, so the app never reads a token. `src/shared/api/client.ts` is the only
HTTP client: after a 401 it calls `POST /api/v1/auth/refresh` once (one shared call for every request that failed
at the same time, because a refresh token works exactly once) and repeats the request. When the refresh is
rejected, the session provider in `src/features/auth/` returns the app to the login page. A 429 or a 5xx does not
end the session: the request that failed gets that answer, and at startup the app shows the reason with a retry button.

Logging out ends the session on the screen only when the server confirms it (or answers 401: there was no
session left). Any other failure keeps the user signed in and shows an error, because the cookies are still valid.

## Tests

Tests replace global `fetch` with `stubApi` from `src/test/fakeApi.ts` (a route table that records every request)
and render the whole app with `renderApp` from `src/test/renderApp.tsx`.

`npm run api` copies `../QBackend/openapi.json` and regenerates `src/shared/api/schema.d.ts`; commit both.
