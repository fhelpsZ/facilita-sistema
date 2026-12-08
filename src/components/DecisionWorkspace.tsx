import { useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  BrainCircuit,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Download,
  FileText,
  FlaskConical,
  GitBranch,
  History,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Target,
  X,
} from "lucide-react";
import { age, dateBR, initials, uid, type Store, type Note } from "../lib/data";
import {
  pathways,
  pathwayOf,
  makeCase,
  loadCases,
  type DecisionCase,
  type Hypothesis,
} from "../lib/decision";
import {
  caseReadiness,
  flagSummary,
  decisionToSoap,
} from "../lib/decision-rules.mjs";
import "./decision.css";
type Props = {
  db: Store;
  view: "home" | "case";
  initialPatientId: string | null;
  onOpen: () => void;
  onHome: () => void;
  onPatient: (id: string) => void;
  onSoap: (
    id: string,
    note: Pick<Note, "subjective" | "objective" | "assessment" | "plan">,
  ) => void;
  onAgent: (patientId?: string) => void;
  notify: (message: string) => void;
  onAudit: (action: string, target: string) => void;
};
export default function DecisionWorkspace({
  db,
  view,
  initialPatientId,
  onOpen,
  onHome,
  onPatient,
  onSoap,
  onAgent,
  notify,
  onAudit,
}: Props) {
  const [cases, setCases] = useState<DecisionCase[]>(() =>
    loadCases(db.patients),
  );
  const [selectedId, setSelectedId] = useState<string>(
    () =>
      cases.find((c) => c.patientId === initialPatientId)?.id ||
      cases[0]?.id ||
      "",
  );
  const [query, setQuery] = useState(""),
    [statusFilter, setStatusFilter] = useState("Todos"),
    [showHistory, setShowHistory] = useState(false);
  const [creating, setCreating] = useState(false),
    [newPatient, setNewPatient] = useState(
      initialPatientId || db.patients[0]?.id || "",
    ),
    [newPathway, setNewPathway] = useState("general"),
    [confirmReview, setConfirmReview] = useState(false),
    [confirmSoap, setConfirmSoap] = useState(false);
  useEffect(() => {
    sessionStorage.setItem("facilita-decisions-v1", JSON.stringify(cases));
  }, [cases]);
  useEffect(() => {
    if (
      initialPatientId &&
      !cases.some((c) => c.patientId === initialPatientId)
    ) {
      setNewPatient(initialPatientId);
      setCreating(true);
    }
  }, [initialPatientId]);
  const dialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!creating && !confirmReview && !confirmSoap) return;
    const previous = document.activeElement as HTMLElement;
    const root = dialogRef.current;
    root?.querySelector<HTMLElement>("button,input,select,textarea")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCreating(false);
        setConfirmReview(false);
        setConfirmSoap(false);
      }
      if (e.key === "Tab" && root) {
        const els = [
          ...root.querySelectorAll<HTMLElement>(
            "button:not([disabled]),input,select,textarea,a[href]",
          ),
        ];
        const first = els[0],
          last = els.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, [creating, confirmReview, confirmSoap]);
  const current = cases.find((c) => c.id === selectedId) || cases[0];
  const p = current
    ? db.patients.find((p) => p.id === current.patientId)
    : undefined;
  const pathway = current ? pathwayOf(current) : pathways[0];
  const summary = current
    ? flagSummary(current, pathway)
    : { present: [], unknown: [] };
  const gaps = current ? caseReadiness(current, pathway) : [];
  const editable = current?.status === "draft";
  const patientFor = (id: string) => db.patients.find((p) => p.id === id)!;
  const filtered = cases
    .filter(
      (c) =>
        statusFilter === "Todos" ||
        (statusFilter === "Em análise"
          ? c.status === "draft"
          : c.status === "reviewed"),
    )
    .filter((c) =>
      (c.complaint + " " + patientFor(c.patientId)?.name)
        .toLocaleLowerCase()
        .includes(query.toLocaleLowerCase()),
    );
  const choose = (c: DecisionCase) => {
    setSelectedId(c.id);
    onOpen();
  };
  const update = (patch: Partial<DecisionCase>) => {
    if (!current || !editable) return;
    setCases((prev) =>
      prev.map((c) =>
        c.id === current.id
          ? { ...c, ...patch, updatedAt: new Date().toISOString() }
          : c,
      ),
    );
  };
  const updateHyp = (id: string, patch: Partial<Hypothesis>) =>
    update({
      hypotheses: current.hypotheses.map((h) =>
        h.id === id ? { ...h, ...patch } : h,
      ),
    });
  const create = () => {
    if (!newPatient) return;
    const patientAge = age(patientFor(newPatient).birth);
    if (
      (newPathway === "chest" && patientAge < 18) ||
      (newPathway === "headache" && patientAge < 12)
    ) {
      notify(
        "Esta linha não se aplica à faixa etária. Use a avaliação clínica geral.",
      );
      return;
    }
    const c = makeCase(newPatient, newPathway);
    setCases((prev) => [c, ...prev]);
    setSelectedId(c.id);
    setCreating(false);
    onAudit("Caso clínico aberto", patientFor(newPatient).name);
    onOpen();
  };
  const review = () => {
    if (!current || gaps.length) {
      notify("Revise os itens pendentes antes de concluir a análise.");
      return;
    }
    setCases((prev) =>
      prev.map((c) =>
        c.id === current.id
          ? {
              ...c,
              status: "reviewed",
              reviewedAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            }
          : c,
      ),
    );
    setConfirmReview(false);
    onAudit("Decisão clínica revisada", patientFor(current.patientId).name);
    notify("Análise revisada e preservada no histórico da demonstração.");
  };
  const newVersion = () => {
    const c = {
      ...structuredClone(current),
      id: uid(),
      version: current.version + 1,
      supersedesId: current.id,
      status: "draft" as const,
      reviewAcknowledged: false,
      reviewedAt: undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setCases((prev) => [c, ...prev]);
    setSelectedId(c.id);
    onAudit("Nova revisão de caso", p!.name);
    notify("Nova revisão criada. A anterior foi preservada.");
  };
  const exportCase = () => {
    if (!current) return;
    const n = decisionToSoap(current, pathway);
    const text = `FACILITA — RESUMO DE RACIOCÍNIO CLÍNICO\nDados fictícios • Sem assinatura ou validade clínica\n${p!.name} • Caso ${current.id} • Revisão ${current.version}\nOrigem: registro profissional, sem IA ativa\nStatus: ${current.status === "reviewed" ? "Revisado" : "Rascunho"}\n\n${Object.entries(
      n,
    )
      .map(([k, v]) => `${k.toUpperCase()}\n${v}`)
      .join(
        "\n\n",
      )}\n\nSinais de alerta:\n${pathway.flags.map((f) => `${f.label}: ${({ yes: "Presente", no: "Ausente", unknown: "Não avaliado" } as Record<string, string>)[current.signals[f.id] || "unknown"]}`).join("\n")}`;
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `facilita-caso-revisao-${current.version}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  };
  return (
    <div className="direct-clinical">
      <div className="dc-toolbar">
        <div>
          <h1>Decisão clínica</h1>
          <span className="dc-mode">
            {editable ? "Rascunho" : "Revisado"} · revisão{" "}
            {current?.version || 1}
          </span>
        </div>
        <div className="dc-toolbar-actions">
          <button className="btn" onClick={() => setShowHistory(!showHistory)}>
            <History size={15} />
            Casos salvos
          </button>
          <button
            className="btn primary"
            onClick={() => {
              setNewPatient(initialPatientId || db.patients[0]?.id || "");
              setCreating(true);
            }}
          >
            <Plus size={15} />
            Novo caso
          </button>
        </div>
      </div>
      {showHistory && (
        <section className="card dc-history">
          <div className="dc-card-title">
            <h2>Casos salvos</h2>
            <button
              className="icon-btn"
              aria-label="Fechar casos salvos"
              onClick={() => setShowHistory(false)}
            >
              <X size={16} />
            </button>
          </div>
          <div className="case-list-controls">
            <div className="search-input">
              <Search size={15} />
              <input
                aria-label="Buscar caso clínico"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Paciente ou queixa"
              />
            </div>
            <select
              aria-label="Situação dos casos"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {["Em análise", "Revisados", "Todos"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          {filtered.map((c) => (
            <button
              className={
                "dc-history-row " + (c.id === current?.id ? "selected" : "")
              }
              key={c.id}
              onClick={() => {
                choose(c);
                setShowHistory(false);
              }}
            >
              <strong>{patientFor(c.patientId).name}</strong>
              <span>{c.complaint || "Caso sem queixa"}</span>
              <small>
                {c.status === "reviewed" ? "Revisado" : "Rascunho"} · v
                {c.version}
              </small>
              <ArrowRight size={14} />
            </button>
          ))}
          {!filtered.length && (
            <p className="decision-small">Nenhum caso nesta seleção.</p>
          )}
        </section>
      )}
      {current && p ? (
        <>
          <div className="dc-case-bar">
            <span className="dc-avatar">{initials(p.name)}</span>
            <div>
              <strong>{p.name}</strong>
              <small>
                {age(p.birth)} anos · {p.sex}
              </small>
            </div>
            <label className="dc-case-select">
              <span>Caso em análise</span>
              <select
                aria-label="Selecionar caso"
                value={current.id}
                onChange={(e) => {
                  const c = cases.find((c) => c.id === e.target.value);
                  if (c) choose(c);
                }}
              >
                {cases.map((c) => (
                  <option value={c.id} key={c.id}>
                    {patientFor(c.patientId).name} —{" "}
                    {c.complaint || "Novo caso"}
                  </option>
                ))}
              </select>
            </label>
            <button className="text-btn" onClick={() => onPatient(p.id)}>
              Prontuário <ArrowUpRight size={14} />
            </button>
          </div>
          <div className="dc-workbench">
            <section className="card dc-input-panel">
              <div className="dc-card-title">
                <h2>
                  <Stethoscope size={17} />
                  Dados do caso
                </h2>
                <span>{pathway.title}</span>
              </div>
              <fieldset disabled={!editable} className="dc-fieldset">
                <label className="decision-field">
                  <span>Queixa principal</span>
                  <textarea
                    aria-label="Queixa principal"
                    rows={2}
                    maxLength={1500}
                    value={current.complaint}
                    onChange={(e) => update({ complaint: e.target.value })}
                    placeholder="O que está acontecendo?"
                  />
                </label>
                <label className="decision-field">
                  <span>História e sintomas</span>
                  <textarea
                    rows={3}
                    maxLength={6000}
                    value={current.history}
                    onChange={(e) => update({ history: e.target.value })}
                    placeholder="Início, duração, evolução e sintomas associados"
                  />
                </label>
                <label className="decision-field">
                  <span>Achados e sinais vitais</span>
                  <textarea
                    rows={3}
                    maxLength={6000}
                    value={current.exam}
                    onChange={(e) => update({ exam: e.target.value })}
                    placeholder="Exame físico, PA, FC, FR, SpO₂, temperatura e resultados disponíveis"
                  />
                </label>
                <div className="dc-context-line">
                  <span>Antecedentes</span>
                  <p>{p.conditions.join(" · ") || "Não informados"}</p>
                </div>
                <div
                  className={
                    "dc-context-line " +
                    (p.allergies.length ? "dc-allergy" : "")
                  }
                >
                  <span>Alergias</span>
                  <p>
                    {p.allergies.join(" · ") || "Não informadas — confirmar"}
                  </p>
                </div>
                {db.triages
                  .filter((t) => t.patientId === p.id)
                  .slice(0, 1)
                  .map((t) => (
                    <div className="dc-prior-vitals" key={t.id}>
                      <span>Triagem anterior · {dateBR(t.date)}</span>
                      <p>
                        PA {t.systolic}/{t.diastolic} · FC {t.hr} · SpO₂{" "}
                        {t.spo2}% · T {t.temp}°C
                      </p>
                      <small>
                        Confirme se as medidas ainda representam o caso atual.
                      </small>
                    </div>
                  ))}
                <div className="dc-section-divider">
                  <h3>
                    <ShieldAlert size={16} />
                    Sinais de alerta
                  </h3>
                  <span>Marcação profissional</span>
                </div>
                {pathway.flags.map((f) => (
                  <label
                    className={
                      "dc-signal " +
                      (current.signals[f.id] === "yes" ? "positive" : "")
                    }
                    key={f.id}
                  >
                    <span>{f.label}</span>
                    <select
                      aria-label={f.label}
                      value={current.signals[f.id] || "unknown"}
                      onChange={(e) =>
                        update({
                          signals: {
                            ...current.signals,
                            [f.id]: e.target.value as "unknown" | "yes" | "no",
                          },
                        })
                      }
                    >
                      <option value="unknown">Não avaliado</option>
                      <option value="yes">Presente</option>
                      <option value="no">Ausente</option>
                    </select>
                  </label>
                ))}
                {(summary.unknown.length > 0 || current.limitations) && (
                  <div className="dc-limitations">
                    {" "}
                    <label className="decision-field">
                      <span>Dados indisponíveis / limitações</span>
                      <textarea
                        rows={3}
                        maxLength={4000}
                        value={current.limitations}
                        onChange={(e) =>
                          update({ limitations: e.target.value })
                        }
                        placeholder="O que não foi possível avaliar e como afeta sua decisão?"
                      />
                    </label>
                  </div>
                )}
                <details className="dc-extra">
                  <summary>Medicamentos referidos</summary>
                  <p className="decision-small">
                    {p.medications.join(" · ") || "Não informados"}
                  </p>
                </details>
              </fieldset>
            </section>
            <div className="dc-decision-panel">
              <section
                className={
                  "dc-assessment " + (summary.present.length ? "alert" : "")
                }
                aria-live="polite"
              >
                <div className="dc-assessment-top">
                  <ShieldAlert size={20} />
                  <strong>
                    {summary.present.length
                      ? "Revisão imediata dos sinais assinalados"
                      : summary.unknown.length
                        ? "Alertas ainda não avaliados"
                        : "Checklist preenchido"}
                  </strong>
                  <span>Atualização ao preencher</span>
                </div>
                <p>
                  {summary.present.length
                    ? "Avalie a necessidade de fluxo de urgência conforme o contexto e o protocolo local."
                    : summary.unknown.length
                      ? "Complete os sinais indicados ao lado. Dado não avaliado não equivale a ausente."
                      : "Nenhum sinal desta lista foi assinalado como presente. Isso não exclui gravidade."}
                </p>
                {summary.present.length > 0 && (
                  <ul>
                    {summary.present.map((f: { id: string; label: string }) => (
                      <li key={f.id}>{f.label}</li>
                    ))}
                  </ul>
                )}
                <div className="dc-assessment-meta">
                  <span>{summary.present.length} presente(s)</span>
                  <span>{summary.unknown.length} não avaliado(s)</span>
                  <span>Sem cálculo de risco</span>
                </div>
              </section>
              <section className="card dc-reasoning">
                <div className="dc-card-title">
                  <h2>
                    <GitBranch size={17} />
                    Hipóteses clínicas
                  </h2>
                  <span>Registradas pelo profissional</span>
                </div>
                <fieldset disabled={!editable} className="dc-fieldset">
                  {current.hypotheses.map((h, i) => (
                    <article className="dc-hypothesis" key={h.id}>
                      <div className="dc-hypothesis-top">
                        <label className="decision-field">
                          <span>Hipótese {i + 1}</span>
                          <input
                            aria-label={"Hipótese " + (i + 1)}
                            value={h.title}
                            maxLength={250}
                            onChange={(e) =>
                              updateHyp(h.id, { title: e.target.value })
                            }
                            placeholder="Condição a considerar"
                          />
                        </label>
                        <select
                          aria-label={"Papel da hipótese " + (i + 1)}
                          value={h.role}
                          onChange={(e) =>
                            updateHyp(h.id, {
                              role: e.target.value as Hypothesis["role"],
                            })
                          }
                        >
                          <option>Principal</option>
                          <option>Alternativa</option>
                          <option>A excluir</option>
                        </select>
                        <button
                          className="icon-btn"
                          aria-label={"Remover hipótese " + (i + 1)}
                          onClick={() =>
                            update({
                              hypotheses: current.hypotheses.filter(
                                (x) => x.id !== h.id,
                              ),
                            })
                          }
                        >
                          <X size={15} />
                        </button>
                      </div>
                      <div className="dc-two-fields">
                        <label className="decision-field">
                          <span>O que sustenta</span>
                          <textarea
                            aria-label={
                              "Achados a favor da hipótese " + (i + 1)
                            }
                            rows={2}
                            maxLength={3000}
                            value={h.support}
                            onChange={(e) =>
                              updateHyp(h.id, { support: e.target.value })
                            }
                          />
                        </label>
                        <label className="decision-field">
                          <span>O que falta esclarecer</span>
                          <textarea
                            aria-label={"Incertezas da hipótese " + (i + 1)}
                            rows={2}
                            maxLength={3000}
                            value={h.missing}
                            onChange={(e) =>
                              updateHyp(h.id, { missing: e.target.value })
                            }
                          />
                        </label>
                      </div>
                      <details className="dc-extra">
                        <summary>Achados contra e referência</summary>
                        <label className="decision-field">
                          <span>Achados contra / discordantes</span>
                          <textarea
                            rows={2}
                            maxLength={3000}
                            value={h.against}
                            onChange={(e) =>
                              updateHyp(h.id, { against: e.target.value })
                            }
                          />
                        </label>
                        <label className="case-check">
                          <input
                            type="checkbox"
                            checked={h.sourceIds.includes(pathway.id)}
                            onChange={(e) =>
                              updateHyp(h.id, {
                                sourceIds: e.target.checked ? [pathway.id] : [],
                              })
                            }
                          />
                          <span>
                            Vincular a referência desta linha à hipótese; não
                            implica confirmação.
                          </span>
                        </label>
                      </details>
                    </article>
                  ))}
                  {!current.hypotheses.length && (
                    <div className="dc-no-hypothesis">
                      <p>Nenhuma hipótese registrada.</p>
                      <span>
                        Adicione a principal, uma alternativa ou uma condição a
                        excluir.
                      </span>
                    </div>
                  )}
                  <button
                    className="dc-add-btn"
                    onClick={() =>
                      update({
                        hypotheses: [
                          ...current.hypotheses,
                          {
                            id: uid(),
                            title: "",
                            role: current.hypotheses.length
                              ? "Alternativa"
                              : "Principal",
                            support: "",
                            against: "",
                            missing: "",
                            sourceIds: [],
                          },
                        ],
                      })
                    }
                  >
                    <Plus size={15} />
                    Adicionar hipótese
                  </button>
                </fieldset>
              </section>
              <section className="card dc-investigate">
                <details className="dc-extra">
                  <summary>
                    <span>
                      <FlaskConical size={16} />
                      Exames e investigação{" "}
                      <b>
                        {current.actions.length +
                          db.orders.filter(
                            (o) => o.patientId === p.id && o.type === "Exame",
                          ).length}
                      </b>
                    </span>
                  </summary>
                  <fieldset disabled={!editable} className="dc-fieldset">
                    {current.actions.map((a, i) => (
                      <article className="dc-action" key={a.id}>
                        <div className="dc-action-heading">
                          <strong>Investigação {i + 1}</strong>
                          <select
                            aria-label={"Situação da investigação " + (i + 1)}
                            value={a.status}
                            onChange={(e) =>
                              update({
                                actions: current.actions.map((x) =>
                                  x.id === a.id
                                    ? {
                                        ...x,
                                        status: e.target
                                          .value as typeof a.status,
                                      }
                                    : x,
                                ),
                              })
                            }
                          >
                            {["Pendente", "Em análise", "Concluída"].map(
                              (s) => (
                                <option key={s}>{s}</option>
                              ),
                            )}
                          </select>
                          <button
                            className="icon-btn"
                            aria-label={"Remover investigação " + (i + 1)}
                            onClick={() =>
                              update({
                                actions: current.actions.filter(
                                  (x) => x.id !== a.id,
                                ),
                              })
                            }
                          >
                            <X size={14} />
                          </button>
                        </div>
                        {[
                          ["question", "Pergunta clínica"],
                          ["action", "Exame ou informação a obter"],
                          ["result", "Resultado e impacto na decisão"],
                        ].map(([k, l]) => (
                          <label className="decision-field" key={k}>
                            <span>{l}</span>
                            <textarea
                              rows={2}
                              maxLength={4000}
                              value={a[k as "question" | "action" | "result"]}
                              onChange={(e) =>
                                update({
                                  actions: current.actions.map((x) =>
                                    x.id === a.id
                                      ? { ...x, [k]: e.target.value }
                                      : x,
                                  ),
                                })
                              }
                            />
                          </label>
                        ))}
                      </article>
                    ))}
                    <button
                      className="dc-add-btn"
                      onClick={() =>
                        update({
                          actions: [
                            ...current.actions,
                            {
                              id: uid(),
                              question: "",
                              action: "",
                              status: "Pendente",
                              result: "",
                            },
                          ],
                        })
                      }
                    >
                      <Plus size={15} />
                      Adicionar investigação
                    </button>
                  </fieldset>
                  {db.orders
                    .filter((o) => o.patientId === p.id && o.type === "Exame")
                    .map((o) => (
                      <div className="dc-linked-exam" key={o.id}>
                        <strong>{o.name}</strong>
                        <span>{o.status}</span>
                        {o.result && <p>{o.result}</p>}
                      </div>
                    ))}
                </details>
              </section>
              <section className="card dc-decision">
                <div className="dc-card-title">
                  <h2>
                    <Target size={17} />
                    Decisão
                  </h2>
                  {!editable && <span>Revisão preservada</span>}
                </div>
                <fieldset disabled={!editable} className="dc-fieldset">
                  <label className="decision-field">
                    <span>Conduta e justificativa</span>
                    <textarea
                      rows={3}
                      maxLength={6000}
                      value={current.decision}
                      onChange={(e) => update({ decision: e.target.value })}
                      placeholder="Qual é o próximo passo e por quê?"
                    />
                  </label>
                  <div className="dc-two-fields">
                    <label className="decision-field">
                      <span>Reavaliação</span>
                      <textarea
                        rows={2}
                        maxLength={4000}
                        value={current.followUp}
                        onChange={(e) => update({ followUp: e.target.value })}
                        placeholder="Quando, o quê e por quem?"
                      />
                    </label>
                    <label className="decision-field">
                      <span>Orientações de segurança</span>
                      <textarea
                        rows={2}
                        maxLength={4000}
                        value={current.safetyNet}
                        onChange={(e) => update({ safetyNet: e.target.value })}
                        placeholder="Quando retornar e qual fluxo seguir?"
                      />
                    </label>
                  </div>
                  <label className="case-check">
                    <input
                      type="checkbox"
                      checked={current.reviewAcknowledged}
                      onChange={(e) =>
                        update({ reviewAcknowledged: e.target.checked })
                      }
                    />
                    <span>
                      Revisei os dados, alertas, hipóteses e limitações. A
                      decisão registrada é profissional.
                    </span>
                  </label>
                </fieldset>
              </section>
              <div className="dc-evidence">
                <BookOpen size={16} />
                <div>
                  <a href={pathway.source.url} target="_blank" rel="noreferrer">
                    {pathway.source.title} <ArrowUpRight size={12} />
                  </a>
                  <details>
                    <summary>Pontos para conferir na avaliação</summary>
                    <ul>
                      {pathway.questions.map((q) => (
                        <li key={q}>{q}</li>
                      ))}
                    </ul>
                    <small>
                      Roteiro parcial. Confira aplicabilidade e protocolo local.
                    </small>
                  </details>
                </div>
              </div>
            </div>
          </div>
          <div className="dc-bottom-bar">
            <div>
              <span
                className={"dc-save-dot " + (!editable ? "reviewed" : "")}
              />
              <span>
                {editable
                  ? "Rascunho salvo nesta sessão"
                  : "Revisão preservada"}
                <small>
                  Verificação de registro e alertas · IA não conectada
                </small>
              </span>
            </div>
            <div>
              <button className="btn" onClick={exportCase}>
                <Download size={14} />
                Exportar
              </button>
              <button
                className="btn"
                onClick={() => onAgent(current.patientId)}
              >
                <Sparkles size={14} />
                Assistente
              </button>
              {editable ? (
                <button
                  className="btn primary"
                  onClick={() => setConfirmReview(true)}
                >
                  <CheckCircle2 size={15} />
                  Revisar e concluir
                </button>
              ) : (
                <>
                  <button className="btn" onClick={newVersion}>
                    <History size={14} />
                    Nova revisão
                  </button>
                  <button
                    className="btn primary"
                    onClick={() => setConfirmSoap(true)}
                  >
                    <FileText size={15} />
                    Preparar SOAP
                  </button>
                </>
              )}
            </div>
          </div>
        </>
      ) : (
        <section className="card dc-empty">
          <BrainCircuit size={26} />
          <h2>Novo caso clínico</h2>
          <p>Selecione o paciente e a linha de avaliação.</p>
          <button className="btn primary" onClick={() => setCreating(true)}>
            <Plus size={15} />
            Iniciar caso
          </button>
        </section>
      )}
      {creating && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) =>
            e.target === e.currentTarget && setCreating(false)
          }
        >
          <section
            className="modal decision-dialog"
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Novo caso clínico"
          >
            <div className="modal-header">
              <div>
                <span className="decision-kicker">RACIOCÍNIO CLÍNICO</span>
                <h2>Abrir uma análise</h2>
              </div>
              <button
                className="icon-btn"
                aria-label="Fechar novo caso"
                onClick={() => setCreating(false)}
              >
                <X size={20} />
              </button>
            </div>
            <label className="decision-field">
              <span>Paciente fictício</span>
              <select
                value={newPatient}
                onChange={(e) => setNewPatient(e.target.value)}
              >
                {db.patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="decision-field">
              <span>Linha de avaliação</span>
              <select
                value={newPathway}
                onChange={(e) => setNewPathway(e.target.value)}
              >
                {pathways.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
            <p className="decision-small">
              A linha organiza perguntas e referências. Não define diagnóstico,
              prioridade ou tratamento.
            </p>
            <div className="modal-footer">
              <button className="btn" onClick={() => setCreating(false)}>
                Cancelar
              </button>
              <button className="btn primary" onClick={create}>
                <BrainCircuit size={16} />
                Iniciar raciocínio
              </button>
            </div>
          </section>
        </div>
      )}
      {confirmReview && (
        <div className="modal-backdrop">
          <section
            className="modal decision-dialog"
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Revisão da decisão"
          >
            <div className="modal-header">
              <h2>Concluir revisão profissional</h2>
              <button
                className="icon-btn"
                aria-label="Fechar revisão"
                onClick={() => setConfirmReview(false)}
              >
                <X size={20} />
              </button>
            </div>
            {gaps.length ? (
              <>
                <p>
                  Complete os itens antes de registrar a decisão como revisada.
                </p>
                <ul className="review-gap-list">
                  {gaps.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p>
                A análise será preservada como revisão {current.version}.
                Alterações futuras criarão uma nova revisão. Isso não assina ou
                finaliza um prontuário.
              </p>
            )}
            <div className="modal-footer">
              <button className="btn" onClick={() => setConfirmReview(false)}>
                Voltar à análise
              </button>
              <button
                className="btn primary"
                disabled={gaps.length > 0}
                onClick={review}
              >
                Confirmar revisão
              </button>
            </div>
          </section>
        </div>
      )}
      {confirmSoap && (
        <div className="modal-backdrop">
          <section
            className="modal decision-dialog"
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Preparar rascunho SOAP"
          >
            <div className="modal-header">
              <h2>Preparar evolução SOAP</h2>
              <button
                className="icon-btn"
                aria-label="Fechar preparação SOAP"
                onClick={() => setConfirmSoap(false)}
              >
                <X size={20} />
              </button>
            </div>
            <p>
              Uma nova evolução em rascunho será preparada com o contexto, o
              raciocínio e a decisão que você registrou. A evolução precisa ser
              conferida antes da finalização.
            </p>
            <div className="modal-footer">
              <button className="btn" onClick={() => setConfirmSoap(false)}>
                Voltar
              </button>
              <button
                className="btn primary"
                onClick={() => {
                  onSoap(current.patientId, decisionToSoap(current, pathway));
                  setConfirmSoap(false);
                }}
              >
                Preparar rascunho
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
