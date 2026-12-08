export const ANALYSIS_LANGUAGE = 'pt-BR';

export const intakeFields = {
  age: 'Idade (anos)', sex: 'Sexo informado', priority: 'Prioridade registrada',
  complaint: 'Queixa principal', onset: 'Início e evolução', history: 'História e sintomas associados',
  systolic: 'PA sistólica (mmHg)', diastolic: 'PA diastólica (mmHg)', hr: 'FC (bpm)', rr: 'FR (irpm)',
  spo2: 'SpO₂ (%)', temp: 'Temperatura (°C)', glucose: 'Glicemia (mg/dL)', pain: 'Dor (0–10)',
  glasgow: 'Glasgow (3–15)', alerts: 'Sinais de alerta ou vulnerabilidades', oxygen: 'Oxigênio em uso / suporte', consciousness: 'Consciência (AVPU)',
  airway: 'A · Via aérea', breathing: 'B · Respiração', circulation: 'C · Circulação',
  disability: 'D · Avaliação neurológica', exposure: 'E · Exposição / trauma',
  conditions: 'Antecedentes', allergies: 'Alergias', medications: 'Medicamentos em uso',
  pregnancy: 'Gestação / possibilidade', exam: 'Exame físico', results: 'Exames e resultados disponíveis',
  interventions: 'Medidas já realizadas e resposta',
};
export const emptyIntake = () => Object.fromEntries(Object.keys(intakeFields).map(k => [k, '']));
export const abcdeKeys = ['airway', 'breathing', 'circulation', 'disability', 'exposure'];
export function intakeGaps(c) {
  const gaps = [];
  if (!String(c.complaint || '').trim()) gaps.push('Queixa principal');
  if (!String(c.history || '').trim()) gaps.push('História da chegada');
  if (!String(c.age || '').trim()) gaps.push('Idade');
  else if (!Number.isInteger(Number(c.age)) || Number(c.age) < 18 || Number(c.age) > 120) gaps.push('Este protótipo de análise contempla adultos (18–120 anos)');
  if (!String(c.exam || '').trim()) gaps.push('Exame físico');
  return gaps;
}
export function validateIntake(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('INVALID_INPUT');
  const out = emptyIntake();
  for (const k of Object.keys(out)) {
    const v = input[k];
    if (v !== undefined && typeof v !== 'string') throw new Error('INVALID_INPUT');
    if ((v || '').length > 3000) throw new Error('INPUT_TOO_LONG');
    out[k] = (v || '').trim();
  }
  const ranges = {systolic:[20,300], diastolic:[10,200], hr:[10,300], rr:[1,100], spo2:[1,100], temp:[25,45], glucose:[1,1500], pain:[0,10], glasgow:[3,15]};
  for (const [key, [min, max]] of Object.entries(ranges)) {
    if (out[key] !== '' && (!Number.isFinite(Number(out[key])) || Number(out[key]) < min || Number(out[key]) > max)) throw new Error('INVALID_VITALS');
  }
  if (out.glasgow && !Number.isInteger(Number(out.glasgow))) throw new Error('INVALID_VITALS');
  for (const k of abcdeKeys) if (!['', 'Não avaliado', 'Sem alteração identificada', 'Alteração identificada'].includes(out[k])) throw new Error('INVALID_ABCDE');
  if (JSON.stringify(out).length > 24000 || intakeGaps(out).length) throw new Error('INCOMPLETE_INPUT');
  return out;
}
const text = {type:'string', maxLength:2400};
const texts = {type:'array', items:text, maxItems:8};
export const analysisSchema = {
  type:'object', additionalProperties:false,
  properties:{
    synthesis:text, alerts:texts,
    risk:{type:'object', additionalProperties:false, properties:{priority:{type:'string', maxLength:20, enum:['red','orange','yellow','green','blue','undetermined']}, reason:{type:'string', minLength:1, maxLength:1500}}, required:['priority','reason']},
    hypotheses:{type:'array', maxItems:6, items:{type:'object', additionalProperties:false,
      properties:{title:text, supporting:text, conflicting:text, toClarify:text},
      required:['title','supporting','conflicting','toClarify']}},
    missingData:texts, investigation:texts, nextSteps:texts, limitations:texts,
  }, required:['risk','synthesis','alerts','hypotheses','missingData','investigation','nextSteps','limitations'],
};
export function validateAnalysis(value, schema = analysisSchema) {
  if (schema.type === 'string') {
    if (typeof value !== 'string' || value.length > schema.maxLength || (schema.minLength && value.trim().length < schema.minLength) || (schema.enum && !schema.enum.includes(value))) throw new Error('INVALID_ANALYSIS');
  } else if (schema.type === 'array') {
    if (!Array.isArray(value) || value.length > schema.maxItems) throw new Error('INVALID_ANALYSIS');
    value.forEach(v => validateAnalysis(v, schema.items));
  } else {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('INVALID_ANALYSIS');
    if (Object.keys(value).some(k => !schema.properties[k]) || schema.required.some(k => !(k in value))) throw new Error('INVALID_ANALYSIS');
    for (const [k,s] of Object.entries(schema.properties)) validateAnalysis(value[k],s);
  }
  return value;
}
export function formatAnalysis(r) {
  const a = r.analysis;
  return `FACILITA · ANÁLISE LLM — PROTÓTIPO COM DADOS FICTÍCIOS\nModelo: ${r.model}\nGerada: ${r.generatedAt}\nExecução: ${r.requestId}\nRevisão profissional obrigatória. Sem validade de prescrição.\n\nSíntese\n${a.synthesis}\n\nClassificação sugerida pela IA (revisão obrigatória)\n${({red:'Vermelho · Emergência',orange:'Laranja · Muito urgente',yellow:'Amarelo · Urgente',green:'Verde · Pouco urgente',blue:'Azul · Não urgente',undetermined:'Dados insuficientes'})[a.risk.priority]}\n${a.risk.reason}\n\nAlertas\n${a.alerts.join('\n')}\n\nHipóteses, não diagnósticos confirmados\n${a.hypotheses.map(h=>`${h.title}\nA favor: ${h.supporting}\nDiscordâncias: ${h.conflicting}\nA esclarecer: ${h.toClarify}`).join('\n\n')}\n\nDados faltantes\n${a.missingData.join('\n')}\n\nInvestigação para considerar\n${a.investigation.join('\n')}\n\nPontos para decisão profissional\n${a.nextSteps.join('\n')}\n\nLimitações\n${a.limitations.join('\n')}\n\nSem busca de evidências ou validação automática de diretrizes.`;
}

