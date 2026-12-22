const assert = require("node:assert/strict");

const {
    normalizeInverterPayload,
    combineUint16
} = require(
    "../src/utils/normalizeInverterPayload"
);

let passed = 0;
let failed = 0;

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
// REGISTER TESTS
// =====================================================

test("Valid registers", () => {

    assert.equal(
        combineUint16(1, 100),
        65636
    );

});

test("Zero registers are valid", () => {

    assert.equal(
        combineUint16(0, 0),
        0
    );

});

test("Maximum unsigned 32-bit value", () => {

    assert.equal(
        combineUint16(65535, 65535),
        4294967295
    );

});

test("Null registers are rejected", () => {

    assert.equal(
        combineUint16(null, null),
        null
    );

});

test("Empty registers are rejected", () => {

    assert.equal(
        combineUint16("", ""),
        null
    );

});

test("Whitespace registers are rejected", () => {

    assert.equal(
        combineUint16(" ", " "),
        null
    );

});

test("Boolean registers are rejected", () => {

    assert.equal(
        combineUint16(false, true),
        null
    );

});

test("Negative registers are rejected", () => {

    assert.equal(
        combineUint16(-1, 100),
        null
    );

});

test("Out-of-range registers are rejected", () => {

    assert.equal(
        combineUint16(65536, 100),
        null
    );

});

test("Decimal registers are rejected", () => {

    assert.equal(
        combineUint16(1.5, 100),
        null
    );

});

test("Numeric strings are accepted", () => {

    assert.equal(
        combineUint16("1", "100"),
        65636
    );

});


// =====================================================
// VD5 TESTS
// =====================================================

test("VD5 valid payload", () => {

    const result = normalizeInverterPayload({
        VD: 5,
        LKWH: 0,
        LKWL: 1553,
        RAT: 5000,
        PPOW: 2500
    });

    assert.equal(result.deviceType, 5);

    assert.equal(
        result.cumulativeEnergy,
        155.3
    );

    assert.equal(result.ratedCapacityKw, 5);

    assert.equal(result.solarPowerKw, 2.5);

});

test("VD5 null energy registers", () => {

    const result = normalizeInverterPayload({
        VD: 5,
        LKWH: null,
        LKWL: null,
        RAT: 5000,
        PPOW: null
    });

    assert.equal(
        result.cumulativeEnergy,
        null
    );

    assert.equal(result.solarPowerKw, null);

});

test("VD5 genuine zero generation", () => {

    const result = normalizeInverterPayload({
        VD: 5,
        LKWH: 0,
        LKWL: 0,
        RAT: 5000,
        PPOW: 0
    });

    assert.equal(result.cumulativeEnergy, 0);

    assert.equal(result.solarPowerKw, 0);

});


// =====================================================
// VD7 TESTS
// =====================================================

test("VD7 valid payload", () => {

    const systemRating =
        (25000 * 4096) + 415;

    const result = normalizeInverterPayload({
        VD: 7,
        LKWH_H: 0,
        LKWH_L: 100,
        SYSR_H: systemRating >>> 16,
        SYSR_L: systemRating & 0xFFFF,
        DCP1: 1500,
        DCP2: 2500
    });

    assert.equal(result.deviceType, 7);

    assert.equal(result.cumulativeEnergy, 100);

    assert.equal(result.ratedVA, 25000);

    assert.equal(result.ratedVoltage, 415);

    assert.equal(result.ratedCapacityKw, 25);

    assert.equal(result.solarPowerKw, 4);

});

test("VD7 invalid energy and power values", () => {

    const result = normalizeInverterPayload({
        VD: 7,
        LKWH_H: null,
        LKWH_L: null,
        SYSR_H: null,
        SYSR_L: null,
        DCP1: null,
        DCP2: 1000
    });

    assert.equal(result.cumulativeEnergy, null);

    assert.equal(result.ratedCapacityKw, null);

    assert.equal(result.solarPowerKw, null);

});

test("Unsupported device type is rejected", () => {

    assert.throws(() => {

        normalizeInverterPayload({
            VD: 999
        });

    });

});


// =====================================================
// TEST SUMMARY
// =====================================================

console.log("\n============================");

console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);

console.log("============================");

if (failed > 0) {

    process.exitCode = 1;

}