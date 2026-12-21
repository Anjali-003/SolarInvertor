# Generation calculation (Jest, without API calls)

To test:

- raw registers to a meter reading (`normalizeInverterPayload.js`)
- the increase between two readings goes to day, month, year and total
- a new day, month and year starts at midnight IST
- the meter reading drops (counter reset, spec section 7.2)
- a reading older than the last one is not counted
- CUF
