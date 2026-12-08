// Informational only. Not a diagnosis, triage engine, or treatment protocol.
export function bmi(weight, heightCm) {
  if (
    !Number.isFinite(weight) ||
    !Number.isFinite(heightCm) ||
    weight < 20 ||
    weight > 400 ||
    heightCm < 80 ||
    heightCm > 250
  )
    return null;
  return Math.round((weight / (heightCm / 100) ** 2) * 10) / 10;
}
export function completeness(note) {
  return Math.round(
    (["subjective", "objective", "assessment", "plan"].filter((k) =>
      String(note[k] || "").trim(),
    ).length /
      4) *
      100,
  );
}
export function reviewWarnings(patient, note) {
  const warnings = [];
  if (patient.allergies?.length)
    warnings.push({
      id: "allergy",
      title: "Alergia registrada",
      detail:
        patient.allergies.join(", ") +
        ". Confira a substância antes de registrar medicamentos.",
      severity: "warning",
    });
  if (!note.objective?.trim())
    warnings.push({
      id: "objective",
      title: "Dados objetivos não registrados",
      detail: "Revise sinais vitais, exame físico e resultados disponíveis.",
      severity: "info",
    });
  if (!note.plan?.trim())
    warnings.push({
      id: "plan",
      title: "Plano de cuidado pendente",
      detail:
        "Registre a conduta e as orientações definidas pelo profissional.",
      severity: "info",
    });
  return warnings;
}
export function validVital(field, value) {
  const ranges = {
    systolic: [40, 300],
    diastolic: [20, 200],
    hr: [20, 250],
    spo2: [40, 100],
    temp: [30, 45],
    rr: [3, 80],
    weight: [1, 400],
    height: [30, 250],
  };
  const range = ranges[field];
  return (
    !!range &&
    Number.isFinite(Number(value)) &&
    value !== "" &&
    Number(value) >= range[0] &&
    Number(value) <= range[1]
  );
}
