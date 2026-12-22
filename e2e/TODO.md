# End to end tests

The whole way, like a real user: page, server and database together.
Not started. Planned tool: Playwright.

Only on a local computer, with a test database and a test MQTT broker.

To test:

1. Admin: log in, upload an Excel of Data Loggers, register them, see them
   in the devices list
2. User: enter the IMEI, the dashboard opens
3. Data Logger to screen: a test logger sends a reading over MQTT, the user's
   dashboard shows that number

Keep these few. They are slow and break when a page changes, so everything
else is tested in `server/tests/` (see `TESTS.md` there).
