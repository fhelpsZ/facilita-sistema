// Deterministic workflow support; no probabilities or autonomous diagnosis.
export function caseReadiness(c, pathway) {
  const gaps = [];
  if (!c.complaint?.trim()) gaps.push("Queixa e contexto");
  if (!c.history?.trim()) gaps.push("História clínica");
  if (!c.exam?.trim()) gaps.push("Achados e exame físico");
  if (
    !c.hypotheses?.length ||
    !c.hypotheses.every(
      (h) => h.title?.trim() && h.support?.trim() && h.missing?.trim(),
    )
  )
    gaps.push("Hipótese com fundamentação e incertezas");
  if (
    c.actions?.some(
      (a) =>
        !a.question?.trim() ||
        !a.action?.trim() ||
        (a.status === "Concluída" && !a.result?.trim()),
    )
  )
    gaps.push("Investigação sem pergunta, ação ou resultado");
  if (!c.decision?.trim()) gaps.push("Decisão e justificativa");
  if (!c.followUp?.trim()) gaps.push("Plano de reavaliação");
  if (!c.safetyNet?.trim()) gaps.push("Orientações de segurança");
  const unknown = pathway.flags.filter(
    (f) => !["yes", "no"].includes(c.signals?.[f.id]),
  );
  if (unknown.length && !c.limitations?.trim())
    gaps.push("Sinais não avaliados: registrar limitações");
  if (!c.reviewAcknowledged) gaps.push("Revisão profissional");
  return gaps;
}
export function flagSummary(c, pathway) {
  return {
    present: pathway.flags.filter((f) => c.signals?.[f.id] === "yes"),
    unknown: pathway.flags.filter(
      (f) => !["yes", "no"].includes(c.signals?.[f.id]),
    ),
  };
}
export function decisionToSoap(c, pathway) {
  return {
    subjective: [c.complaint, c.history].filter(Boolean).join("\n\n"),
    objective: [
      c.exam,
      ...(c.actions || [])
        .filter((a) => a.result?.trim())
        .map(
          (a) =>
            `Investigação: ${a.question}\nResultado registrado: ${a.result}`,
        ),
    ].join("\n\n"),
    assessment: [
      "Raciocínio registrado pelo profissional (sem inferência automática):",
      "Sinais da linha, marcados pelo profissional:",
      ...pathway.flags.map(
        (f) =>
          `${f.label}: ${{ yes: "Presente", no: "Ausente", unknown: "Não avaliado" }[c.signals?.[f.id] || "unknown"] || "Não avaliado"}`,
      ),
      ...c.hypotheses.map(
        (h) =>
          `${h.title} [${h.role}]\nA favor: ${h.support || "não registrado"}\nContra / discordâncias: ${h.against || "não registrado"}\nA esclarecer: ${h.missing || "não registrado"}`,
      ),
      `Limitações: ${c.limitations || "não registradas"}`,
    ].join("\n\n"),
    plan: [
      c.decision,
      ...(c.actions || []).map(
        (a) =>
          `Pergunta de investigação: ${a.question}\nAção registrada: ${a.action}\nSituação: ${a.status}`,
      ),
      `Reavaliação: ${c.followUp}`,
      `Orientações de segurança: ${c.safetyNet}`,
      `Referência de apoio da linha (consulta não confirmada): ${pathway.source.title} — ${pathway.source.url}`,
      `Caso ${c.id}, revisão ${c.version}. Conteúdo transferido como rascunho para conferência.`,
    ].join("\n\n"),
  };
}
