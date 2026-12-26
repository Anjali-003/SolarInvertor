# Server tests

First by kind of test, then by what is tested.

| Folder               | Question                                        | Run (in `server/`)                             | State                             |
| -------------------- | ----------------------------------------------- | ------------------------------------------------ | --------------------------------- |
| `api/admin/`       | Does the admin API answer right?                | `npm test -- api/admin`                        | Login, change password, Upload IMEI, Register Device, devices list, Send Command, loggers by hand. Known bugs: see below |
| `api/device/`      | Does a Data Logger get the right settings?     | `npm test -- api/device`                       | Settings. To do: see below        |
| `api/mnre/`        | Do the MNRE APIs follow the spec?               | `npm test -- api/mnre`                         | API 1, 2 and 3. To do: see below  |
| `api/user/`        | Does the user app's API answer right?           | `npm test -- api/user`                         | Add Device, live data, energy summary and graphs, report. To do: see below |
| `unit/generation/` | Is the generation calculated right?             | `npm test -- unit/generation`                  | Meter reading, totals, CUF. To do: see below |
| `integration/mqtt/` | Does a logger's message reach the right tables? | `npm test -- integration/mqtt`                 | VD5 messages, also several at the same moment |
| `load/mnre/`       | Do the MNRE APIs hold the traffic?              | `npm run k6:smoke`, `k6:load`, `k6:stress` | API 1, 2 and 3 (daily and backfill), alone or together |
| `load/mqtt/`       | Does the server hold thousands of Data Loggers? |                                                  | Empty                             |
| `uat/`             | Is the UAT server ready for the MNRE tests?     |                                                  | Empty                             |

`npm test` runs every `*.test.js` (`api/`, `unit/` and `integration/`). They write to the
database, so they run only on a local one. Load tests never run on production.

Tests of the pages together with the server are in `e2e/` at the top of the
project (see `TESTS.md` there).

An empty folder has a `TODO.md` that says what to test there. Delete it when
the first test is written.

## To do in folders that already have tests

- `api/admin/`: only the known bugs

  - known bug, marked `test.failing` in `commands.test.js`: "select all matching" on
    the Send Command page always answers 400 (`adminCommandController.js`)
  - known bug, marked `test.failing` in `login.test.js`: a login without the email
    or the password answers 500
  - known bug, no test yet: two Excel uploads in the same second get the same file
    name (`uploadExcel.js`). Not urgent: there is only one admin
- `api/device/`: known problem, marked `test.failing` in `config.test.js`: how a
  logger proves who it is. Decide it first
- `api/mnre/`: API 3, daily generation (spec section 7)

  - known bug, marked `test.failing` in `api3-daily.test.js`: after a counter reset,
    a day with only 1 or 2 readings answers `null`
  - `dataStatus` ACTUAL and `lifetimeEnergyKwh`, when we start to send them (both optional)
- `api/user/`: only the known problems, marked `test.failing` in `report.test.js`

  - the fault report has only the last message of each day, so a fault that was
    gone by the evening is missing. Decide first what it should show
  - the 1 month and 3 months reports can start up to 3 days late at the end of a
    month (31 March: from 3 March)
- `unit/generation/`: a sudden very big jump of the meter reading. There is no
  rule for it now, it is counted in full. Decide the rule first
- `load/mnre/`: run it on the UAT server. On a laptop it only shows that the code is fast enough

## Time zone

The energy summary and graphs use the time zone of the process, the generation is
saved in IST. `index.js` sets `process.env.TZ` to IST in its first line, so the real
server is right on any machine. The tests do not load `index.js`: with
`TZ=UTC npm test -- api/user` (Git Bash) 4 of them still fail.
