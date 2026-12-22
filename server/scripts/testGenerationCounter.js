const assert = require("node:assert/strict");

const {
    evaluateGenerationReading,
    toValidEnergy,
    roundEnergy
} = require(
    "../src/utils/generationCounter"
);


let passed = 0;
let failed = 0;


// =====================================================
// TEST RUNNER
// =====================================================

function test(name, callback) {

    try {

        callback();

        passed++;

        console.log(`PASS: ${name}`);

    } catch (error) {

        failed++;

        console.error(`FAIL: ${name}`);

        console.error(error.message);

    }

}


// =====================================================
// SIMULATE GENERATION STATE
// =====================================================

function simulate(readings) {

    let state = {

        last_lkwh: readings[0],

        reset_candidate_count: 0,

        reset_candidate_start_lkwh: null,

        reset_candidate_last_lkwh: null,

        reset_candidate_at: null

    };


    let continuous = readings[0];

    let generated = 0;

    const results = [];


    const startTime = new Date(
        "2026-12-10T08:00:00+05:30"
    ).getTime();


    for (
        let index = 1;
        index < readings.length;
        index++
    ) {

        const reading = readings[index];

        if (toValidEnergy(reading) === null) {

            continue;

        }


        const recordedAt = new Date(
            startTime + index * 60000
        );


        const result =
            evaluateGenerationReading(
                state,
                reading,
                recordedAt
            );


        generated = roundEnergy(
            generated + result.delta
        );

        continuous = roundEnergy(
            continuous + result.delta
        );


        state = {

            last_lkwh:
                result.acceptedLkwh,

            reset_candidate_count:
                result.candidate.count,

            reset_candidate_start_lkwh:
                result.candidate.startLkwh,

            reset_candidate_last_lkwh:
                result.candidate.lastLkwh,

            reset_candidate_at:
                result.candidate.startedAt

        };


        results.push(result);

    }


    return {

        state,

        generated,

        continuous,

        results

    };

}


// =====================================================
// TEST CASES
// =====================================================

test("Normal generation", () => {

    const result = simulate(
        [100, 101, 102]
    );

    assert.equal(result.generated, 2);

    assert.equal(result.continuous, 102);

});


test("Single false zero", () => {

    const result = simulate(
        [100, 0, 101]
    );

    assert.equal(result.generated, 1);

    assert.equal(result.state.last_lkwh, 101);

});


test("False non-zero decrease", () => {

    const result = simulate(
        [100, 20, 101]
    );

    assert.equal(result.generated, 1);

});


test("Two false lower readings", () => {

    const result = simulate(
        [100, 0, 1, 101]
    );

    assert.equal(result.generated, 1);

    assert.equal(
        result.state.reset_candidate_count,
        0
    );

});


test("Genuine zero reset", () => {

    const result = simulate(
        [100, 0, 1, 2, 3]
    );

    assert.equal(result.generated, 3);

    assert.equal(result.continuous, 103);

    assert.equal(result.state.last_lkwh, 3);

});


test("Genuine non-zero reset", () => {

    const result = simulate(
        [100, 20, 21, 22]
    );

    assert.equal(result.generated, 2);

    assert.equal(result.continuous, 102);

});


test("Repeated zero readings", () => {

    const result = simulate(
        [100, 0, 0, 0, 1]
    );

    assert.equal(result.generated, 1);

    assert.equal(result.continuous, 101);

});


test("Multiple confirmed resets", () => {

    const result = simulate(
        [100, 0, 1, 2, 5, 0, 1, 2]
    );

    assert.equal(result.generated, 7);

    assert.equal(result.continuous, 107);

    assert.equal(result.state.last_lkwh, 2);

    assert.equal(
        result.state.reset_candidate_count,
        0
    );

    const confirmedResets = result.results.filter(
        item => item.status === "RESET_CONFIRMED"
    );

    assert.equal(confirmedResets.length, 2);

});

test("Second reset recovers to accepted baseline", () => {

    const result = simulate(
        [100, 0, 1, 2, 0, 1, 2]
    );

    assert.equal(result.generated, 2);

    assert.equal(result.continuous, 102);

    assert.equal(result.state.last_lkwh, 2);

    assert.equal(
        result.state.reset_candidate_count,
        0
    );

    assert.equal(
        result.results.at(-1).status,
        "RESET_CANCELLED"
    );

    const confirmedResets = result.results.filter(
        item => item.status === "RESET_CONFIRMED"
    );

    assert.equal(confirmedResets.length, 1);

});


test("Candidate decreases again", () => {

    const result = simulate(
        [100, 20, 21, 5, 6, 7]
    );

    assert.equal(result.generated, 2);

    assert.equal(result.continuous, 102);

});


test("Invalid readings are ignored", () => {

    const result = simulate(
        [100, null, "", -1, undefined, 101]
    );

    assert.equal(result.generated, 1);

});


test("Pending reset preserves baseline", () => {

    const result = simulate(
        [100, 0, 1]
    );

    assert.equal(result.state.last_lkwh, 100);

    assert.equal(result.generated, 0);

    assert.equal(
        result.state.reset_candidate_count,
        2
    );

});


test("Recovery to same baseline", () => {

    const result = simulate(
        [100, 0, 1, 100]
    );

    assert.equal(result.generated, 0);

    assert.equal(
        result.state.reset_candidate_count,
        0
    );

});


test("Decimal generation values", () => {

    const result = simulate(
        [100, 100.1, 100.2]
    );

    assert.equal(result.generated, 0.2);

});


test("Confirmed reset clears candidate", () => {

    const result = simulate(
        [100, 0, 1, 2]
    );

    assert.equal(
        result.state.reset_candidate_count,
        0
    );

    assert.equal(
        result.state.reset_candidate_start_lkwh,
        null
    );

    assert.equal(
        result.state.reset_candidate_last_lkwh,
        null
    );

    assert.equal(
        result.state.reset_candidate_at,
        null
    );

});


// =====================================================
// TEST SUMMARY
// =====================================================

console.log("\n==============================");

console.log("GENERATION COUNTER TEST SUMMARY");

console.log("==============================");

console.log("Passed:", passed);

console.log("Failed:", failed);

console.log("Total:", passed + failed);

console.log("==============================");


if (failed > 0) {

    process.exitCode = 1;

}