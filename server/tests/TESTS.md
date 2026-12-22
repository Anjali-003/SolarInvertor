# Server tests

First by kind of test, then by what is tested.

| Folder               | Question                                        | Run (in `server/`)                             | State                             |
| -------------------- | ----------------------------------------------- | ------------------------------------------------ | --------------------------------- |
| `api/admin/`       | Does the admin API answer right?                | `npm test -- api/admin`                        | Change password. To do: see below |
| `api/mnre/`        | Do the MNRE APIs follow the spec?               | `npm test -- api/mnre`                         | API 1 and 2. To do: API 3         |
| `api/user/`        | Does the user app's API answer right?           |                                                  | Empty                             |
| `unit/generation/` | Is the generation calculated right?             |                                                  | Empty                             |
| `load/mnre/`       | Do the MNRE APIs hold the traffic?              | `npm run k6:smoke`, `k6:load`, `k6:stress` | API 2. To do: API 3               |
| `load/mqtt/`       | Does the server hold thousands of Data Loggers? |                                                  | Empty                             |
| `uat/`             | Is the UAT server ready for the MNRE tests?     |                                                  | Empty                             |

`npm test` runs every `*.test.js` (`api/` and `unit/`). They write to the
database, so they run only on a local one. Load tests never run on production.

Tests of the pages together with the server are in `e2e/` at the top of the
project (empty for now).

An empty folder has a `TODO.md` that says what to test there. Delete it when
the first test is written.

## To do in folders that already have tests

- `api/admin/`: login, Upload IMEI (check, save, undo), Register Device, devices list
- `api/mnre/`: API 3, daily generation (spec section 7)

  - one row for each day of the range, also for days without data
  - no increase is `0`, no data is `null`
  - counter reset inside a day (7.2)
  - `dataStatus` and `lifetimeEnergyKwh`
  - at most 1,000 serials in a request, rate limit of at least 1,000 a minute
- `load/mnre/`: API 3, 1,000 requests a minute with 1,000 serials each.
  95% of the answers for a single day within 3 seconds
