import test from "node:test";
import assert from "node:assert/strict";
import {
  caseReadiness,
  flagSummary,
  decisionToSoap,
} from "../src/lib/decision-rules.mjs";
const pathway = {
  flags: [
    { id: "a", label: "Alerta A" },
    { id: "b", label: "Alerta B" },
  ],
  source: { title: "Fonte de apoio", url: "https://example.org" },
};
const complete = () => ({
  id: "demo",
  version: 1,
  complaint: "Queixa",
  history: "História",
  exam: "Exame",
  hypotheses: [
    {
      title: "Hipótese",
      support: "Achado",
      against: "Discordância",
      missing: "Dado",
    },
  ],
  decision: "Decisão profissional",
  followUp: "Reavaliar",
  safetyNet: "Orientações",
  signals: { a: "no", b: "no" },
  reviewAcknowledged: true,
  limitations: "",
  actions: [],
});
test("unknown signals never count as absent and require limitations", () => {
  const c = complete();
  c.signals = { a: "no" };
  assert.equal(flagSummary(c, pathway).unknown.length, 1);
  assert.ok(
    caseReadiness(c, pathway).includes(
      "Sinais não avaliados: registrar limitações",
    ),
  );
  c.limitations = "Indisponível, profissional ciente";
  assert.equal(caseReadiness(c, pathway).length, 0);
});
test("positive flag remains visible even with all other flags unknown", () => {
  const c = complete();
  c.signals = { a: "yes" };
  assert.equal(flagSummary(c, pathway).present.length, 1);
  assert.equal(flagSummary(c, pathway).unknown.length, 1);
});
test("review blocks blank hypotheses, absent clinical reasoning and unsigned professional review", () => {
  const c = complete();
  assert.equal(caseReadiness(c, pathway).length, 0);
  c.hypotheses.push({ title: "", support: "", missing: "" });
  assert.ok(caseReadiness(c, pathway).length > 0);
  c.hypotheses = [];
  c.reviewAcknowledged = false;
  assert.ok(caseReadiness(c, pathway).includes("Revisão profissional"));
});
test("completed investigation must include question, action and result", () => {
  const c = complete();
  c.actions = [
    { question: "Pergunta", action: "Ação", status: "Concluída", result: "" },
  ];
  assert.ok(
    caseReadiness(c, pathway).some((g) => g.startsWith("Investigação")),
  );
  c.actions[0].result = "Resultado";
  assert.equal(caseReadiness(c, pathway).length, 0);
});
test("SOAP preserves professional reasoning and does not falsely claim sources were consulted", () => {
  const n = decisionToSoap(complete(), pathway);
  assert.match(n.assessment, /sem inferência automática/);
  assert.match(n.assessment, /Discordância/);
  assert.match(n.plan, /consulta não confirmada/);
  assert.match(n.plan, /rascunho/);
});

test("SOAP retains present and unknown red flags and investigation context", () => {
  const c = complete();
  c.signals = { a: "yes" };
  c.actions = [
    {
      question: "Questão",
      action: "Informação a obter",
      result: "Achado",
      status: "Concluída",
    },
  ];
  const n = decisionToSoap(c, pathway);
  assert.match(n.assessment, /Alerta A: Presente/);
  assert.match(n.assessment, /Alerta B: Não avaliado/);
  assert.match(n.objective, /Resultado registrado: Achado/);
  assert.match(n.plan, /Questão/);
});
