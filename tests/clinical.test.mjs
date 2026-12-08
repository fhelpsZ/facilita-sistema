import test from "node:test";
import assert from "node:assert/strict";
import {
  bmi,
  completeness,
  reviewWarnings,
  validVital,
} from "../src/lib/clinical.mjs";
test("BMI formula and invalid/empty boundaries", () => {
  assert.equal(bmi(72, 162), 27.4);
  for (const args of [
    [0, 0],
    [72, 0],
    [NaN, 162],
    [401, 162],
    [72, 251],
  ])
    assert.equal(bmi(...args), null);
});
test("SOAP requires all four non-blank fields", () => {
  assert.equal(
    completeness({
      subjective: "x",
      objective: " ",
      assessment: "x",
      plan: "",
    }),
    50,
  );
  assert.equal(
    completeness({
      subjective: "x",
      objective: "x",
      assessment: "x",
      plan: "x",
    }),
    100,
  );
});
test("Review warnings explicitly flag recorded allergies and missing data", () => {
  const warnings = reviewWarnings(
    { allergies: ["Penicilina"] },
    { objective: "", plan: "" },
  );
  assert.equal(warnings.length, 3);
  assert.match(warnings[0].detail, /Penicilina/);
  assert.equal(
    reviewWarnings({ allergies: [] }, { objective: "x", plan: "x" }).length,
    0,
  );
});
test("Vital entry ranges reject missing and implausible inputs", () => {
  assert.equal(validVital("spo2", "98"), true);
  assert.equal(validVital("spo2", "101"), false);
  assert.equal(validVital("temp", ""), false);
  assert.equal(validVital("hr", "abc"), false);
});
