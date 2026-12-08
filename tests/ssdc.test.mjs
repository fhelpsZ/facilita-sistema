import assert from 'node:assert/strict';
import test from 'node:test';
import { prepareSsdcCase, predictSsdc } from '../src/lib/ssdc.mjs';

const intake = {
  age: '28', sex: 'Feminino', temp: '36.7', hr: '72', rr: '16',
  systolic: '118', diastolic: '76', spo2: '98', pain: '1',
};

test('SSDC reproduces the native XGBoost predictions for the three bundled examples', () => {
  const examples = [
    [intake, {tosse: 'no'}, [0.99326658, 0.00609473, 0.00063871]],
    [{...intake, age: '55', sex: 'Masculino', temp: '38.6', hr: '104', rr: '22', systolic: '138', diastolic: '88', spo2: '94', pain: '4'},
      {febre: 'yes', tosse: 'yes'}, [0.01651473, 0.94878966, 0.03469565]],
    [{...intake, age: '78', temp: '38.9', hr: '124', rr: '29', systolic: '92', diastolic: '58', spo2: '86', pain: '6'},
      {dispneia: 'yes', confusao_mental: 'yes', febre: 'yes'}, [0.00004973, 0.00051151, 0.99943870]],
  ];

  examples.forEach(([fields, symptoms, expected], category) => {
    const prepared = prepareSsdcCase(fields, symptoms);
    assert.deepEqual(prepared.errors, []);
    const result = predictSsdc(prepared);
    assert.equal(result.category, category);
    result.probabilities.forEach((probability, index) => {
      assert.ok(Math.abs(probability - expected[index]) < 1e-6);
    });
  });
});

test('SSDC distinguishes an omitted symptom from a reported absence and validates required measurements', () => {
  const prepared = prepareSsdcCase({...intake, spo2: '97.5', pain: ''}, {febre: 'no'});
  assert.deepEqual(prepared.errors, []);
  assert.equal(prepared.numbers[6], 97.5);
  assert.equal(prepared.binary[6], 0);
  assert.equal(prepared.binary[7], null);
  assert.ok(prepared.missing.includes('Tosse'));
  assert.ok(!prepared.missing.includes('Febre'));
  assert.ok(prepared.missing.includes('Dor (0–10)'));

  const invalid = prepareSsdcCase({...intake, sex: '', spo2: '', systolic: '65', pain: '2.5'}, {});
  assert.equal(invalid.errors.length, 4);
});
