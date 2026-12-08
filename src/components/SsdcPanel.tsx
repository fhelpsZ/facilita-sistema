import { useState } from 'react';
import { Activity, ChevronDown } from 'lucide-react';
import { predictSsdc, prepareSsdcCase, ssdcClasses, ssdcSymptoms } from '../lib/ssdc.mjs';

export type SsdcEstimate = ReturnType<typeof predictSsdc>;

type Props = {
  prepared: ReturnType<typeof prepareSsdcCase>;
  result: SsdcEstimate | null;
  stale: boolean;
  onEstimate: (result: SsdcEstimate) => void;
  symptoms: Record<string, string>;
  onSymptomChange: (key: string, value: string) => void;
  synthetic: boolean;
};

const percent = new Intl.NumberFormat('pt-BR', {style: 'percent', maximumFractionDigits: 1});

export default function SsdcPanel({prepared, result, stale, onEstimate, symptoms, onSymptomChange, synthetic}: Props) {
  const [attempted, setAttempted] = useState(false);
  const errors = synthetic ? prepared.errors : ['Confirme que o caso é fictício no formulário.'];

  function estimate() {
    setAttempted(true);
    if (!errors.length) onEstimate(predictSsdc(prepared));
  }

  return <section className="card er-ssdc">
    <div className="er-section-title">
      <div className="er-step ai"><Activity size={20}/></div>
      <div><h2>Estimativa de risco</h2><p>Modelo SSDC treinado com casos sintéticos</p></div>
    </div>
    <p className="er-hint">Use casos fictícios. A prioridade é registrada pela equipe.</p>
    <details className="er-details">
      <summary>Sintomas para o SSDC <ChevronDown size={15}/></summary>
      <div className="er-two">
        {Object.entries(ssdcSymptoms).map(([key, label]) => <label key={key} className="er-field">
          <span>{label}</span>
          <select value={symptoms[key] || ''} onChange={event => onSymptomChange(key, event.target.value)}>
            <option value="">Não informado</option>
            <option value="yes">Sim</option>
            <option value="no">Não</option>
          </select>
        </label>)}
      </div>
    </details>
    <button type="button" className="btn primary" onClick={estimate}><Activity size={16}/>Estimar risco no SSDC</button>
    {attempted && errors.length > 0 && <div className="er-warning" role="alert">
      <strong>Confira os dados para estimar o risco</strong>
      <ul>{errors.map(error => <li key={error}>{error}</li>)}</ul>
    </div>}
    {stale && <p className="er-hint" role="status">Os dados foram alterados. Gere uma nova estimativa.</p>}
    {result && <div className="er-ssdc-result" role="status">
      <strong>Classe estimada no exemplo: {ssdcClasses[result.category]}</strong>
      <dl>{ssdcClasses.map((label, index) => <div key={label}>
        <dt>{label}</dt><dd>{percent.format(result.probabilities[index])}</dd>
      </div>)}</dl>
      {result.probabilities[result.category] < 0.6 && <p className="er-hint">Neste exemplo, o modelo indica baixa separação entre as classes.</p>}
      {result.category !== 2 && result.probabilities[2] >= 0.1 && <p className="er-hint">A classe Alto recebeu {percent.format(result.probabilities[2])} no exemplo, embora outra classe tenha a maior estimativa.</p>}
      {prepared.missing.length > 0 && <p className="er-hint">Campos não informados: {prepared.missing.join(', ')}.</p>}
      <p className="er-hint">SSDC v{result.version} · Probabilidades do modelo sem calibração clínica.</p>
    </div>}
  </section>;
}
