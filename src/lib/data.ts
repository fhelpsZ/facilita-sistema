export type Patient = {
  id: string;
  name: string;
  birth: string;
  sex: string;
  phone: string;
  conditions: string[];
  allergies: string[];
  medications: string[];
  status: string;
  lastVisit: string;
};
export type Note = {
  id: string;
  patientId: string;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  status: "draft" | "final";
  createdAt: string;
  author: string;
};
export type Appointment = {
  id: string;
  patientId: string;
  date: string;
  time: string;
  type: string;
  status: string;
};
export type Order = {
  id: string;
  patientId: string;
  name: string;
  type: "Exame" | "Encaminhamento" | "Medicamento";
  detail: string;
  status: string;
  date: string;
  result?: string;
};
export type Triage = {
  id: string;
  patientId: string;
  systolic: number;
  diastolic: number;
  hr: number;
  spo2: number;
  temp: number;
  rr: number;
  weight: number;
  height: number;
  priority: string;
  complaint: string;
  date: string;
};
export type Audit = {
  id: string;
  action: string;
  target: string;
  date: string;
};
export type Store = {
  patients: Patient[];
  notes: Note[];
  appointments: Appointment[];
  orders: Order[];
  triages: Triage[];
  audit: Audit[];
  settings: { clinic: string; name: string; registration: string };
};
export const today = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "America/Fortaleza" });
export const uid = () => {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};
export const age = (birth: string) => {
  const now = new Date(today() + "T12:00:00");
  const d = new Date(birth + "T12:00:00");
  let a = now.getFullYear() - d.getFullYear();
  if (
    now.getMonth() < d.getMonth() ||
    (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())
  )
    a--;
  return a;
};
export const dateBR = (date: string) =>
  new Date(date.slice(0, 10) + "T12:00:00").toLocaleDateString("pt-BR");
export const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("");
export const references = [
  {
    id: "soap",
    category: "Registro clínico",
    title: "Registro clínico orientado por problemas",
    subtitle: "Método SOAP e continuidade do cuidado",
    source: "Ministério da Saúde • e-SUS APS",
    url: "https://sisaps.saude.gov.br/sistemas/esusaps/docs/manual/PEC/PEC_00_base_conceitual/",
    body: "Organize a evolução em Subjetivo, Objetivo, Avaliação e Plano. Mantenha a lista de problemas e o histórico de intervenções para apoiar a continuidade do cuidado.",
    tags: ["Prontuário", "SOAP"],
  },
  {
    id: "who",
    category: "Apoio à decisão",
    title: "Diretrizes que acompanham o cuidado",
    subtitle: "Princípios das WHO SMART Guidelines",
    source: "Organização Mundial da Saúde",
    url: "https://www.who.int/teams/digital-health-and-innovation/smart-guidelines",
    body: "Diretrizes digitais precisam de fontes identificáveis, adaptação ao contexto local, requisitos claros e lógica testável. Esta plataforma organiza evidências; não implementa protocolos terapêuticos validados.",
    tags: ["Evidências", "Governança"],
  },
  {
    id: "fhir",
    category: "Interoperabilidade",
    title: "Informações clínicas conectadas",
    subtitle: "FHIR R4 e Clinical Reasoning",
    source: "HL7 International",
    url: "https://www.hl7.org/fhir/R4/clinicalreasoning-cds-on-fhir.html",
    body: "FHIR oferece recursos para representar dados clínicos e artefatos de conhecimento. A arquitetura futura prevê Patient, Encounter, Observation e ServiceRequest. Ainda não há integração certificada com a RNDS ou servidor FHIR.",
    tags: ["FHIR R4", "CDS Hooks"],
  },
  {
    id: "privacy",
    category: "Proteção de dados",
    title: "Privacidade desde a concepção",
    subtitle: "Dados de saúde são dados pessoais sensíveis",
    source: "ANPD • Perguntas frequentes",
    url: "https://www.gov.br/anpd/pt-br/acesso-a-informacao/perguntas-frequentes",
    body: "Restrinja acessos por organização e função, registre operações e defina finalidade, base legal, retenção e resposta a incidentes antes de receber dados reais. A demonstração utiliza exclusivamente dados fictícios.",
    tags: ["LGPD", "Segurança"],
  },
];
export function initialStore(): Store {
  const d = today();
  return {
    patients: [
      {
        id: "p1",
        name: "Helena Martins",
        birth: "1968-03-18",
        sex: "Feminino",
        phone: "",
        conditions: ["Hipertensão arterial", "Diabetes tipo 2"],
        allergies: ["Penicilina"],
        medications: ["Losartana — uso referido", "Metformina — uso referido"],
        status: "Em acompanhamento",
        lastVisit: d,
      },
      {
        id: "p2",
        name: "Antônio Costa",
        birth: "1954-07-22",
        sex: "Masculino",
        phone: "",
        conditions: ["Hipertensão arterial"],
        allergies: [],
        medications: ["Losartana — uso referido"],
        status: "Em acompanhamento",
        lastVisit: d,
      },
      {
        id: "p3",
        name: "Beatriz Oliveira",
        birth: "1992-11-10",
        sex: "Feminino",
        phone: "",
        conditions: ["Asma"],
        allergies: ["Dipirona"],
        medications: [],
        status: "Retorno pendente",
        lastVisit: d,
      },
      {
        id: "p4",
        name: "Rafael Almeida",
        birth: "1985-02-05",
        sex: "Masculino",
        phone: "",
        conditions: [],
        allergies: [],
        medications: [],
        status: "Novo paciente",
        lastVisit: d,
      },
      {
        id: "p5",
        name: "Lúcia Ferreira",
        birth: "1961-09-14",
        sex: "Feminino",
        phone: "",
        conditions: ["Diabetes tipo 2"],
        allergies: [],
        medications: [],
        status: "Em acompanhamento",
        lastVisit: d,
      },
      {
        id: "p6",
        name: "Pedro Santos",
        birth: "2000-05-23",
        sex: "Masculino",
        phone: "",
        conditions: [],
        allergies: [],
        medications: [],
        status: "Novo paciente",
        lastVisit: d,
      },
    ],
    notes: [
      {
        id: "n1",
        patientId: "p1",
        subjective:
          "Paciente fictícia em consulta de acompanhamento. Refere dúvidas sobre a rotina de cuidado.",
        objective:
          "Registro de exemplo: paciente orientada e comunicativa. Ver sinais vitais na triagem.",
        assessment:
          "Hipertensão e diabetes registradas no histórico. Avaliação de acompanhamento.",
        plan: "Revisar exames disponíveis e pactuar plano de acompanhamento com a paciente.",
        status: "final",
        createdAt: new Date().toISOString(),
        author: "Equipe demonstrativa",
      },
    ],
    appointments: [
      {
        id: "a1",
        patientId: "p1",
        date: d,
        time: "08:00",
        type: "Acompanhamento",
        status: "Em atendimento",
      },
      {
        id: "a2",
        patientId: "p2",
        date: d,
        time: "08:30",
        type: "Retorno",
        status: "Aguardando",
      },
      {
        id: "a3",
        patientId: "p3",
        date: d,
        time: "09:00",
        type: "Retorno",
        status: "Aguardando",
      },
      {
        id: "a4",
        patientId: "p4",
        date: d,
        time: "09:30",
        type: "Primeira consulta",
        status: "Agendado",
      },
      {
        id: "a5",
        patientId: "p5",
        date: d,
        time: "10:00",
        type: "Acompanhamento",
        status: "Agendado",
      },
    ],
    orders: [
      {
        id: "o1",
        patientId: "p1",
        name: "Hemoglobina glicada",
        type: "Exame",
        detail: "Solicitação fictícia para demonstração do fluxo.",
        status: "Solicitado",
        date: d,
      },
      {
        id: "o2",
        patientId: "p2",
        name: "Hemograma completo",
        type: "Exame",
        detail: "Resultado de exemplo.",
        status: "Resultado disponível",
        result: "Resultado fictício anexado para revisão. Sem laudo clínico.",
        date: d,
      },
      {
        id: "o3",
        patientId: "p3",
        name: "Avaliação em pneumologia",
        type: "Encaminhamento",
        detail: "Encaminhamento de exemplo.",
        status: "Solicitado",
        date: d,
      },
    ],
    triages: [
      {
        id: "t1",
        patientId: "p1",
        systolic: 132,
        diastolic: 84,
        hr: 78,
        spo2: 98,
        temp: 36.5,
        rr: 16,
        weight: 72,
        height: 162,
        priority: "Rotina",
        complaint: "Consulta de acompanhamento",
        date: new Date().toISOString(),
      },
    ],
    audit: [
      {
        id: "log1",
        action: "Demonstração iniciada",
        target: "Ambiente com dados fictícios",
        date: new Date().toISOString(),
      },
    ],
    settings: {
      clinic: "Unidade de cuidado",
      name: "Profissional de exemplo",
      registration: "Não configurado",
    },
  };
}
