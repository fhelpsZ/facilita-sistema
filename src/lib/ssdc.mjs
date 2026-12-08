import model from './ssdc-model.mjs';

export const ssdcClasses = ['Baixo', 'Moderado', 'Alto'];
export const ssdcSymptoms = {
  dispneia: 'Falta de ar',
  dor_toracica: 'Dor torácica',
  confusao_mental: 'Confusão mental',
  sincope: 'Desmaio',
  cefaleia_intensa: 'Dor de cabeça intensa',
  vomitos_persistentes: 'Vômitos persistentes',
  febre: 'Febre',
  tosse: 'Tosse',
  outro_indicador: 'Outro sintoma ou indicador',
};

const numericFields = [
  ['age', 'Idade', 18, 120],
  ['temp', 'Temperatura', 30, 43],
  ['hr', 'Frequência cardíaca', 20, 250],
  ['rr', 'Frequência respiratória', 5, 60],
  ['systolic', 'Pressão sistólica', 50, 260],
  ['diastolic', 'Pressão diastólica', 30, 160],
  ['spo2', 'SpO₂', 50, 100],
  ['pain', 'Dor', 0, 10],
];

export function prepareSsdcCase(intake, symptoms) {
  const errors = [];
  const numbers = numericFields.map(([key, label, min, max]) => {
    const input = (intake[key] ?? '').trim();
    if (!input) {
      if (key !== 'pain') errors.push(label + ' é obrigatório para estimar o risco.');
      return null;
    }

    const value = Number(input);
    if (!Number.isFinite(value) || value < min || value > max ||
        (['age', 'pain'].includes(key) && !Number.isInteger(value))) {
      errors.push(label + ' deve ser ' + (['age', 'pain'].includes(key) ? 'um inteiro' : 'um número') + ' entre ' + min + ' e ' + max + '.');
    }
    return value;
  });
  if (!model.sexCategories.slice(0, 3).includes(intake.sex)) errors.push('Informe o sexo no formulário.');
  const systolic = numbers[4], diastolic = numbers[5];
  if (systolic !== null && diastolic !== null && systolic <= diastolic) {
    errors.push('A pressão sistólica deve ser maior que a diastólica.');
  }

  const binary = Object.keys(ssdcSymptoms).map(key => {
    const value = symptoms[key];
    return value === 'yes' ? 1 : value === 'no' ? 0 : null;
  });
  const missing = Object.values(ssdcSymptoms).filter((_, index) => binary[index] === null);
  if (numbers[7] === null) missing.push('Dor (0–10)');

  return { errors, numbers, sex: intake.sex, binary, missing };
}

// Segue a ordem do ColumnTransformer do SSDC v2 e a precisão usada nas árvores.
export function predictSsdc({numbers, sex, binary}) {
  const [age, , heartRate, , systolic] = numbers;
  const countPresent = values => values.filter(value => value === 1).length;
  const continuous = [
    ...numbers,
    heartRate === null || systolic === null ? null : heartRate / systolic,
    countPresent(binary.slice(0, 4)),
    countPresent(binary),
  ];
  const numeric = [
    ...continuous.map((value, index) => value ?? model.median[index]),
    numbers.slice(0, 7).filter(value => value === null).length,
    binary.filter(value => value === null).length,
  ];
  const features = [
    ...numeric.map((value, index) => Math.fround((value - model.mean[index]) / model.scale[index])),
    ...binary.map(value => value ?? 0),
    Number(age !== null && age >= 65),
    ...model.sexCategories.map(category => Number(category === (sex ?? 'Nao_informado'))),
  ];
  const margins = model.baseMargin.map(Math.fround);

  model.trees.forEach((tree, index) => {
    let node = tree[0];
    while (node.length > 1) {
      const [feature, threshold, left, right] = node;
      node = tree[features[feature] < Math.fround(threshold) ? left : right];
    }
    const category = index % ssdcClasses.length;
    margins[category] = Math.fround(margins[category] + Math.fround(node[0]));
  });

  const maxMargin = Math.max(...margins);
  const weights = margins.map(margin => Math.exp(margin - maxMargin));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const probabilities = weights.map(weight => weight / total);
  const category = margins.indexOf(maxMargin);

  return { version: model.version, category, probabilities };
}
