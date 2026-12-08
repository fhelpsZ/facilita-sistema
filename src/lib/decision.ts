import { uid, type Patient } from "./data";
export type Answer = "unknown" | "yes" | "no";
export type Hypothesis = {
  id: string;
  title: string;
  role: "Principal" | "Alternativa" | "A excluir";
  support: string;
  against: string;
  missing: string;
  sourceIds: string[];
};
export type CaseAction = {
  id: string;
  question: string;
  action: string;
  status: "Pendente" | "Em análise" | "Concluída";
  result: string;
};
export type DecisionCase = {
  id: string;
  patientId: string;
  pathwayId: string;
  complaint: string;
  history: string;
  exam: string;
  signals: Record<string, Answer>;
  hypotheses: Hypothesis[];
  actions: CaseAction[];
  decision: string;
  followUp: string;
  safetyNet: string;
  limitations: string;
  reviewAcknowledged: boolean;
  status: "draft" | "reviewed";
  createdAt: string;
  updatedAt: string;
  reviewedAt?: string;
  version: number;
  supersedesId?: string;
};
export type Pathway = {
  id: string;
  title: string;
  description: string;
  source: { title: string; url: string; version: string };
  questions: string[];
  flags: { id: string; label: string }[];
};
export const pathways: Pathway[] = [
  {
    id: "general",
    title: "Avaliação clínica geral",
    description:
      "Estruture o problema e explicite o que ainda precisa ser esclarecido.",
    source: {
      title: "AHRQ • Competências em segurança diagnóstica",
      url: "https://www.ahrq.gov/diagnostic-safety/resources/issue-briefs/education-dx-outcomes-4.html",
      version: "Consulta 04/11/2026",
    },
    questions: [
      "Qual é o problema central e sua evolução?",
      "Que achados favorecem ou enfraquecem cada hipótese?",
      "Que informação mudaria a decisão?",
      "Que possibilidade relevante ainda não foi considerada?",
    ],
    flags: [
      {
        id: "deterioration",
        label: "Deterioração clínica identificada pelo profissional",
      },
      {
        id: "instability",
        label: "Instabilidade identificada na avaliação profissional",
      },
    ],
  },
  {
    id: "chest",
    title: "Dor torácica",
    description:
      "Organização da avaliação de dor torácica em adultos. Não é um protocolo de tratamento.",
    source: {
      title: "NICE CG95 • Dor torácica de início recente",
      url: "https://www.nice.org.uk/guidance/CG95/chapter/recommendations",
      version: "CG95 • consulta 04/11/2026",
    },
    questions: [
      "Caracterize início, duração, localização e irradiação.",
      "Registre fatores de piora/alívio e sintomas associados.",
      "Revise antecedentes e fatores de risco relevantes.",
      "Quais dados do exame e de exames complementares estão disponíveis?",
    ],
    flags: [
      {
        id: "prolonged",
        label: "Dor no tórax ou áreas associadas por mais de 15 minutos",
      },
      {
        id: "associated",
        label:
          "Dor acompanhada de dispneia, sudorese importante ou náusea/vômito",
      },
      {
        id: "instability",
        label: "Dor associada a instabilidade hemodinâmica",
      },
      {
        id: "worsening",
        label:
          "Dor recente ou piora abrupta com episódios recorrentes em pouco esforço",
      },
    ],
  },
  {
    id: "breath",
    title: "Dispneia",
    description:
      "Coleta dirigida de dados respiratórios e sinais que exigem atenção profissional.",
    source: {
      title: "NHS • Shortness of breath",
      url: "https://www.nhs.uk/symptoms/shortness-of-breath/",
      version: "Revisão 30/01/2024 • consulta 04/11/2026",
    },
    questions: [
      "Quando começou e como evoluiu a dificuldade respiratória?",
      "Qual o impacto na fala, no esforço e na posição?",
      "Há sintomas associados ou mudança em relação ao habitual?",
      "Revise antecedentes, medicamentos e medidas respiratórias disponíveis.",
    ],
    flags: [
      {
        id: "severe",
        label:
          "Dificuldade respiratória intensa ou incapacidade de falar frases",
      },
      {
        id: "cyanosis",
        label: "Pele ou lábios muito pálidos, azulados ou acinzentados",
      },
      { id: "confusion", label: "Confusão de início súbito" },
      {
        id: "chest",
        label:
          "Peso/aperto no peito ou dor irradiando para braços, dorso, pescoço ou mandíbula",
      },
    ],
  },
  {
    id: "headache",
    title: "Cefaleia",
    description: "Organização da avaliação de cefaleia em a partir de 12 anos.",
    source: {
      title: "NICE CG150 • Avaliação de cefaleia",
      url: "https://www.nice.org.uk/guidance/cg150/chapter/recommendations",
      version: "CG150 • consulta 04/11/2026",
    },
    questions: [
      "Defina início, padrão, frequência e mudança em relação ao habitual.",
      "Registre sintomas associados e achados neurológicos.",
      "Investigue trauma recente e fatores desencadeantes.",
      "Que dados adicionais distinguem as hipóteses consideradas?",
    ],
    flags: [
      {
        id: "sudden",
        label: "Início súbito com intensidade máxima em até 5 minutos",
      },
      {
        id: "neuro",
        label: "Novo déficit neurológico ou alteração da consciência/cognição",
      },
      { id: "fever", label: "Cefaleia em piora associada a febre" },
      {
        id: "trauma",
        label: "Trauma craniano recente ou mudança importante do padrão da dor",
      },
    ],
  },
];
export const pathwayOf = (c: DecisionCase) =>
  pathways.find((p) => p.id === c.pathwayId) || pathways[0];
export function makeCase(
  patientId: string,
  pathwayId = "general",
): DecisionCase {
  const now = new Date().toISOString();
  return {
    id: uid(),
    patientId,
    pathwayId,
    complaint: "",
    history: "",
    exam: "",
    signals: {},
    hypotheses: [],
    actions: [],
    decision: "",
    followUp: "",
    safetyNet: "",
    limitations: "",
    reviewAcknowledged: false,
    status: "draft",
    createdAt: now,
    updatedAt: now,
    version: 1,
  };
}
export function loadCases(patients: Patient[]): DecisionCase[] {
  try {
    const saved = JSON.parse(
      sessionStorage.getItem("facilita-decisions-v1") || "null",
    );
    if (Array.isArray(saved))
      return saved.filter((c) => patients.some((p) => p.id === c.patientId));
  } catch {}
  const examples = [
    [
      "p4",
      "chest",
      "Dor torácica a esclarecer",
      "Caso fictício: relato de desconforto torácico. Duração, fatores associados e exame ainda precisam ser registrados.",
    ],
    [
      "p3",
      "breath",
      "Dispneia em paciente com asma referida",
      "Caso fictício: queixa respiratória com antecedente de asma. Sem sinais vitais ou avaliação atual suficientes.",
    ],
    [
      "p1",
      "general",
      "Revisão do cuidado em condições crônicas",
      "Caso fictício: hipertensão e diabetes no histórico. Revisar adesão, exames e objetivos compartilhados.",
    ],
  ];
  return examples
    .filter((e) => patients.some((p) => p.id === e[0]))
    .map(([id, pw, title, h]) => ({
      ...makeCase(id, pw),
      complaint: title,
      history: h,
    }));
}
