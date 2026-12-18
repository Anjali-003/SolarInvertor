const assert = require("node:assert/strict");

const { extractInverterSerial } = require("../src/utils/extractInverterSerial");

const { normalizeInverterPayload } = require("../src/utils/normalizeInverterPayload");

const tests = [
    ["Valid serial", "INV20260001", "INV20260001"],
    ["Lowercase", "inv20260001", "INV20260001"],
    ["Hyphen", "INV-20260001", "INV20260001"],
    ["Spaces", " INV 20260001 ", "INV20260001"],
    ["Leading zeros", "0001710", "0001710"],
    ["Missing serial", undefined, null],
    ["Null serial", null, null],
    ["Empty serial", "", null],
    ["Whitespace", "   ", null],
    ["Negative placeholder", "-1", null],
    ["Zero placeholder", "000000", null],
    ["Unknown serial", "UNKNOWN", null],
    ["Numeric serial", 123456, null],
    ["Invalid characters", "---", null],
    ["Excessive length", "A".repeat(51), null],
];

let passed = 0;
let failed = 0;

function runTest(name, test) {
    try {
        test();

        console.log(`PASS: ${name}`);

        passed++;
    } catch (error) {
        console.error(`FAIL: ${name}`);

        console.error(error.message);

        failed++;
    }
}

for (const [name, input, expected] of tests) {
    runTest(name, () => {
        assert.equal(
            extractInverterSerial({
                INV_SN: input,
            }),
            expected,
        );
    });
}

// VD5 payload with inverter serial.

const vd5 = {
    VD: 5,
    IMEI: "860522087616845",
    INV_SN: "INV20260001",
    LKWH: 0,
    LKWL: 1,
    RAT: 1100,
    PV: 79.1,
    PI: 9.9,
    PPOW: 0,
};

runTest("VD5 normalization with serial", () => {
    const result = normalizeInverterPayload(vd5);

    assert.equal(result.deviceType, 5);
    assert.equal(result.invSerial, "INV20260001");
    assert.equal(result.cumulativeEnergy, 0.1);
    assert.equal(result.ratedCapacityKw, 1.1);
    assert.equal(result.solarPowerKw, 0);
});

runTest("VD5 backward compatibility", () => {
    const payload = { ...vd5 };

    delete payload.INV_SN;

    const result = normalizeInverterPayload(payload);

    assert.equal(result.invSerial, null);
    assert.equal(result.cumulativeEnergy, 0.1);
    assert.equal(result.ratedCapacityKw, 1.1);
    assert.equal(result.solarPowerKw, 0);
});

// VD7 regression test.

const vd7 = {
    VD: 7,
    INV_SN: "INV20260002",
    SRN_L: "0001710",
    SRN_H: "S1SEG327",
    SYSR_L: 1710,
    SYSR_H: 1710,
    LKWH_L: 915,
    LKWH_H: 915,
    DCP1: 150,
    DCP2: 150,
    DCP3: 145,
    DCP4: 145,
};

runTest("VD7 calculations remain unchanged", () => {
    const result = normalizeInverterPayload(vd7);

    const payload = { ...vd7 };

    delete payload.INV_SN;

    const previous = normalizeInverterPayload(payload);

    assert.equal(result.deviceType, 7);
    assert.equal(result.invSerial, "INV20260002");
    assert.equal(previous.invSerial, null);

    assert.equal(result.cumulativeEnergy, 915 * 65536 + 915);

    assert.equal(result.solarPowerKw, 0.3);

    assert.equal(result.ratedCapacityKw, previous.ratedCapacityKw);

    assert.equal(result.ratedVoltage, previous.ratedVoltage);

    assert.equal(result.systemRating, previous.systemRating);
});

console.log("\n============================");
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log("============================");

if (failed > 0) {
    process.exitCode = 1;
}
