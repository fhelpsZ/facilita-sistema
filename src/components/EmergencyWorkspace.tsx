import { useEffect, useRef, useState } from 'react';
import { BrainCircuit, CheckCircle2, ChevronDown, ClipboardList, Download, HeartPulse, History, LoaderCircle, Plus, ShieldAlert } from 'lucide-react';
import { ANALYSIS_LANGUAGE, emptyIntake, intakeFields, intakeGaps, abcdeKeys, formatAnalysis, validateAnalysis, validateIntake } from '../lib/emergency.mjs';
import { generateEmergencyAnalysis, type Intake, type AnalysisResult } from '../lib/emergency-client';
import './emergency.css';
import SsdcPanel, {type SsdcEstimate} from './SsdcPanel';
import {prepareSsdcCase, ssdcClasses} from '../lib/ssdc.mjs';
import TriageQueue, {type QueueState, type QueueRecord} from './TriageQueue';
import {priorityFor, states, updateQueue} from '../lib/triage-queue.mjs';
import { uid } from '../lib/data';
type Classification = {priority:string; reason:string; role:string; professional:string; protocol:string; destination:string; reviewMinutes:string};
const emptyClassification:Classification = {priority:'',reason:'',role:'',professional:'',protocol:'',destination:'',reviewMinutes:''};
const receptionLabels={arrivalMode:'Forma de chegada',origin:'Origem',glasgow:'Glasgow',alerts:'Sinais de alerta ou vulnerabilidades'};
const arrivalModes=['Demanda espontânea','SAMU ou ambulância','Transferência de outra unidade','Outra forma de chegada'];

type Draft = {id:string; code:string; arrival:string; intake:Intake; result:AnalysisResult|null; resultInput:string; review:string; reviewed:boolean; ssdcSymptoms?:Record<string, string>; estimate?:{input:string; result:SsdcEstimate}; classification?:Classification; queue?:QueueState; reception?:Record<string,string>};
const fresh = ():Draft => ({id:uid(),code:'',arrival:new Date().toISOString(),intake:emptyIntake(),result:null,resultInput:'',review:'',reviewed:false});
function restore():Draft {
  try { const d=JSON.parse(sessionStorage.getItem('facilita-emergency-v1')||'null'); if(d?.intake && typeof d.id==='string') return {...fresh(),...d,intake:{...emptyIntake(),...d.intake}}; } catch {} return fresh();
}
const demo:Intake = {...emptyIntake(),age:'58',sex:'Masculino',complaint:'Desconforto torácico',onset:'Início há aproximadamente 40 minutos, em repouso.',history:'Caso inteiramente fictício. Desconforto em aperto, associado a náusea. Irradiação ainda não investigada.',systolic:'145',diastolic:'90',hr:'104',rr:'22',spo2:'96',temp:'36.7',pain:'7',oxygen:'Ar ambiente',consciousness:'Alerta',airway:'Sem alteração identificada',breathing:'Não avaliado',circulation:'Não avaliado',disability:'Não avaliado',exposure:'Não avaliado',conditions:'Hipertensão referida. Demais antecedentes a confirmar.',allergies:'Desconhecidas',medications:'Não confirmados',exam:'Paciente alerta, comunicativo. Exame cardiopulmonar e perfusão ainda não documentados.',results:'ECG e exames laboratoriais ainda não disponíveis.',interventions:'Sem medidas registradas neste exemplo.'};
export default function EmergencyWorkspace() {
  const [draft,setDraft]=useState<Draft>(restore);
  const [history,setHistory]=useState<Draft[]>(()=>{try{return JSON.parse(sessionStorage.getItem('facilita-emergency-history-v1')||'[]')}catch{return []}});
  const [connection,setConnection]=useState<'checking'|'enabled'|'disabled'|'error'>('checking');
  const [model,setModel]=useState('');
  const [synthetic,setSynthetic]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[showGaps,setShowGaps]=useState(false),[view,setView]=useState<'form'|'queue'>('form');
  const request=useRef<AbortController|null>(null);
  const currentDraft=useRef(draft); currentDraft.current=draft;
  const resultRef=useRef<HTMLElement>(null);
  const checkConnection=()=>{
    setConnection('checking');
    fetch('/api/agent',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(r=>{if(typeof r.enabled!=='boolean')throw Error();setConnection(r.enabled?'enabled':'disabled');setModel(r.model||'')}).catch(()=>setConnection('error'));
  };
  useEffect(()=>{checkConnection(); return ()=>request.current?.abort()},[]);
  useEffect(()=>{sessionStorage.setItem('facilita-emergency-v1',JSON.stringify(draft))},[draft]);
  useEffect(()=>{sessionStorage.setItem('facilita-emergency-history-v1',JSON.stringify(history))},[history]);
  const analysisIntake={...draft.intake, priority:'', glasgow:draft.reception?.glasgow??'', alerts:draft.reception?.alerts??''};
  const snapshot=JSON.stringify(analysisIntake);
  const prepared=prepareSsdcCase(draft.intake,draft.ssdcSymptoms??{});
  const estimateInput=JSON.stringify([prepared.numbers,prepared.sex,prepared.binary,prepared.errors]);
  const estimate=draft.estimate?.input===estimateInput ? draft.estimate.result : null;
  const stale=Boolean(draft.result && draft.resultInput!==snapshot);
  const previousLanguage=Boolean(draft.result && (draft.result.language!==ANALYSIS_LANGUAGE || !draft.result.analysis.risk));
  const validResult=draft.result && !stale && !previousLanguage ? draft.result : null;
  const gaps=intakeGaps(draft.intake);
  const abnormal=abcdeKeys.filter(k=>draft.intake[k]==='Alteração identificada');
  const unknown=Object.keys(intakeFields).filter(k=>!draft.intake[k] || draft.intake[k]==='Não avaliado');
  const edit=(key:string,value:string)=>{
    request.current?.abort();setBusy(false);setError('');
    setDraft(d=>({...d,intake:{...d.intake,[key]:value},reviewed:false}));
  };
  const archive=(d:Draft)=>{
    if (!d.queue && !d.code.trim() && !Object.values(d.intake).some(value=>value.trim()) && !Object.values(d.ssdcSymptoms ?? {}).some(Boolean)) return;
    setHistory(h=>{
      const items=h.filter(c=>c.id!==d.id);
      const drafts=items.filter(c=>!c.queue).slice(0,d.queue?20:19);
      return [d,...items.filter(c=>c.queue||drafts.includes(c))];
    });
  };
  const replace=(d:Draft)=>{request.current?.abort();setBusy(false);archive(draft);setDraft(d);setSynthetic(false);setError('');setShowGaps(false);setView('form')};
  const suggestedRisk=validResult?.analysis.risk;
  const suggestedPriority=priorityFor(suggestedRisk?.priority);
  const classification={...emptyClassification,...draft.classification, priority:suggestedPriority?.id??'', reason:suggestedRisk?.reason??''};
  const queueRecords=history.filter((record):record is Draft & QueueRecord=>Boolean(record.queue));
  const queueStatus=draft.queue?.status;
  const lastAssessment=draft.queue?.events.slice().reverse().find(event=>event.assessment)?.assessment;
  const canClassify=queueStatus!=='completed';
  const nextReview=classification.reviewMinutes ? Number(classification.reviewMinutes) : null;
  const validGlasgow=!draft.reception?.glasgow || /^(?:[3-9]|1[0-5])$/.test(draft.reception.glasgow);
  const validInterval=nextReview===null || (Number.isInteger(nextReview)&&nextReview>=1&&nextReview<=1440);
  const classificationReady=Boolean(synthetic && !busy && validResult && draft.reviewed && draft.intake.complaint.trim() && classification.priority
    && classification.role && classification.professional.trim() && classification.protocol.trim()
    && classification.reason.trim() && validInterval && validGlasgow);
  function setClassification(key:keyof Classification, value:string) {
    setDraft(current=>({...current,classification:{...emptyClassification,...current.classification,[key]:value}}));
  }
  function setReception(key:string,value:string) {
    request.current?.abort();setBusy(false);setError('');
    setDraft(current=>({...current,reception:{...current.reception,[key]:value},reviewed:false}));
  }
  function queueAction(action:'arrival'|'classify'|'emergency'|'start'|'complete', id=draft.id) {
    const existing=id===draft.id ? draft : history.find(record=>record.id===id);
    if (!existing || (['arrival','classify','emergency'].includes(action) && !synthetic)
      || (action==='classify' && !classificationReady)) return;
    const now=new Date().toISOString();
    const queue=updateQueue(existing.queue,{
      action,...classification,reviewMinutes:nextReview,
      assessment:{...existing.intake,...existing.reception,...Object.fromEntries(Object.entries(existing.ssdcSymptoms??{}).map(([key,value])=>['ssdc:'+key,value]))},
    },now);
    if (!queue || queue===existing.queue) return;
    const intake=existing.intake;
    const next={...existing,code:existing.code.trim()||`TR-${existing.id.slice(-6).toUpperCase()}`,queue,intake,
      reviewed:action==='classify'||existing.reviewed,
      classification:action==='classify'?{...classification,reason:''}:existing.classification};
    if(id===draft.id)setDraft(next);
    archive(next);
    setView('queue');
    window.scrollTo(0,0);
  }
  function openQueueRecord(id:string) {
    const selected=history.find(record=>record.id===id);
    if(selected && id!==draft.id) replace(selected);
    setView('form');
    window.scrollTo(0,0);
  }
  const generate=async()=>{
    setShowGaps(true);setError('');
    if(gaps.length || !synthetic)return;
    try {validateIntake(analysisIntake)} catch {setError('Confira os valores numéricos dos sinais vitais. Deixe em branco o que não foi medido.');return;}
    request.current?.abort();const controller=new AbortController(); request.current=controller;
    const input=snapshot, id=draft.id;setBusy(true);
    try {
      const result=await generateEmergencyAnalysis(analysisIntake,synthetic,controller.signal);
      validateAnalysis(result.analysis);
      if(controller.signal.aborted || currentDraft.current.id!==id || JSON.stringify({...currentDraft.current.intake,priority:'',glasgow:currentDraft.current.reception?.glasgow??'',alerts:currentDraft.current.reception?.alerts??''})!==input)return;
      const next={...currentDraft.current,result,resultInput:input,reviewed:false};
      setDraft(next);archive(next);
      resultRef.current?.scrollIntoView({behavior:'smooth',block:'start'});
    }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Falha ao gerar a análise.')}
    finally {if(request.current===controller)setBusy(false)}
  };
  function exportTriage() {
    const fields = Object.entries(intakeFields)
      .filter(([key])=>draft.intake[key]?.trim())
      .map(([key, label])=>`${label} — ${draft.intake[key]}`);
    const text = [
      'FACILITA · TRIAGEM DEMONSTRATIVA',
      draft.code && `Identificador local — ${draft.code}`,
      ...fields,
      draft.queue?.priority && `Classificação registrada — ${priorityFor(draft.queue.priority)?.label}`,
      draft.queue?.reason,
      ...Object.entries(draft.reception??{}).filter(([,value])=>value.trim()).map(([key,value])=>`${receptionLabels[key as keyof typeof receptionLabels]} — ${value}`),
      estimate && `Estimativa experimental (SSDC v${estimate.version}) — ${ssdcClasses[estimate.category]}`,
      `Revisão da equipe — ${draft.reviewed ? 'Registrada' : 'Pendente'}`,
      draft.review.trim(),
      ...((draft.queue?.events??[]).map(event=>[
        new Date(event.at).toLocaleString('pt-BR'), event.label,
        event.priority&&priorityFor(event.priority)?.label, event.role, event.professional, event.protocol, event.reason,
      ].filter(Boolean).join(' · '))),
      validResult && formatAnalysis(validResult),
    ].filter(Boolean).join('\n');
    const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;
    link.download='facilita-triagem.txt';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const field=(key:string,rows?:number)=> <label className={'er-field er-'+key} key={key}><span>{intakeFields[key as keyof typeof intakeFields]}</span>{rows ? <textarea maxLength={3000} rows={rows} value={draft.intake[key]} onChange={e=>edit(key,e.target.value)} placeholder="Não informado"/> : <input type={['age','systolic','diastolic','hr','rr','spo2','temp','glucose','pain'].includes(key)?'number':'text'} step={['age','pain'].includes(key)?'1':'any'} maxLength={3000} value={draft.intake[key]} onChange={e=>edit(key,e.target.value)} placeholder="—"/>}</label>;
  const list=(title:string,items:string[],kind='')=><section className={'er-analysis-section '+kind}><h3>{title}</h3>{items.length?<ul>{items.map((s,i)=><li key={i}>{s}</li>)}</ul>:<p>Nenhum item gerado. Isso não exclui risco ou necessidade de avaliação.</p>}</section>;
  return <div className="emergency-workspace">
    <header className="er-heading">
      <div><h1>Triagem de urgência</h1><p>Pronto atendimento adulto · use somente casos fictícios.</p></div>
      <div className="triage-heading-actions">
        <button type="button" className="btn primary" onClick={()=>{replace(fresh());window.scrollTo(0,0)}}><Plus size={16}/>Nova triagem</button>
      </div>
    </header>
    <nav className="tq-nav" aria-label="Triagem de urgência">
      <button type="button" className="btn" aria-current={view==='form'?'page':undefined} onClick={()=>setView('form')}><ClipboardList size={16}/>Ficha de triagem</button>
      <button type="button" className="btn" aria-current={view==='queue'?'page':undefined} onClick={()=>setView('queue')}><History size={16}/>Fila de atendimento <span>{queueRecords.filter(record=>['pending','waiting','emergency'].includes(record.queue.status)).length}</span></button>
    </nav>
    {view==='queue' ? <TriageQueue records={queueRecords} drafts={history.filter(record=>!record.queue)} onOpen={openQueueRecord} onNew={()=>replace(fresh())} onAction={(id,action)=>queueAction(action,id)}/> : <>
    <div className="er-layout">
      <section className="card er-intake"><div className="er-section-title"><div><h2>Dados da chegada</h2><p>Registre a queixa, o contexto da chegada e os achados disponíveis.</p></div><button className="text-btn" onClick={()=>replace({...fresh(),code:'EXEMPLO-001',intake:{...demo},ssdcSymptoms:{dor_toracica:'yes'}})}>Carregar exemplo fictício</button></div>
        <label className="er-confirm"><input type="checkbox" checked={synthetic} onChange={e=>setSynthetic(e.target.checked)}/>Confirmo que este é um caso fictício, sem informações pessoais reais.</label>
        <div className="tq-intake-actions">
          {!draft.queue && <button className="btn" type="button" disabled={!synthetic} onClick={()=>queueAction('arrival')}>Registrar chegada</button>}
          {canClassify && queueStatus!=='emergency' && !(queueStatus==='attending'&&draft.queue?.priority==='red') &&
            <button className="btn tq-emergency-button" type="button" disabled={!synthetic} onClick={()=>queueAction('emergency')}><ShieldAlert size={16}/>Encaminhar à emergência</button>}
          {draft.queue && <span role="status">{states[draft.queue.status as keyof typeof states]}</span>}
        </div>
        <div className="er-identity"><label className="er-field"><span>Identificador local do caso</span><input placeholder="Ex.: BOX-03 · sem nome ou documento" maxLength={60} value={draft.code} onChange={e=>setDraft(d=>({...d,code:e.target.value}))}/></label><span>Chegada nesta sessão<br/><strong>{new Date(draft.arrival).toLocaleString('pt-BR')}</strong></span></div>
        <div className="er-demographics">{field('age')}<label className="er-field"><span>Sexo informado</span><select value={draft.intake.sex === 'Outro / não informado' ? '' : draft.intake.sex} onChange={e=>edit('sex',e.target.value)}><option value="">Não informado</option>{['Feminino','Masculino','Outro'].map(v=><option key={v}>{v}</option>)}</select></label></div>
        <div className="er-two">
          <label className="er-field"><span>Forma de chegada</span><select value={draft.reception?.arrivalMode??''} onChange={e=>setReception('arrivalMode',e.target.value)}><option value="">Não informada</option>{arrivalModes.map(mode=><option key={mode}>{mode}</option>)}</select></label>
          <label className="er-field"><span>Origem ou unidade de referência</span><input maxLength={120} placeholder="Opcional" value={draft.reception?.origin??''} onChange={e=>setReception('origin',e.target.value)}/></label>
        </div>
        <h3 className="er-subheading">Queixa e história clínica</h3>{field('complaint',2)}<div className="er-two er-clinical-history">{field('onset',3)}{field('history',3)}</div>
        <h3 className="er-subheading"><HeartPulse size={17}/> Sinais vitais</h3><div className="er-vitals">{['systolic','diastolic','hr','rr','spo2','temp','glucose','pain'].map(k=>field(k))}</div>
        <div className="er-two">{field('oxygen')}<label className="er-field"><span>Consciência (AVPU)</span><select value={draft.intake.consciousness} onChange={e=>edit('consciousness',e.target.value)}><option value="">Não avaliada</option>{['Alerta','Responde à voz','Responde à dor','Não responsivo'].map(v=><option key={v}>{v}</option>)}</select></label></div>
        <div className="er-two">
          <label className="er-field"><span>Glasgow (3–15), se avaliada</span><input type="number" min="3" max="15" step="1" aria-invalid={!validGlasgow} value={draft.reception?.glasgow??''} onChange={e=>setReception('glasgow',e.target.value)}/></label>
          <label className="er-field"><span>Sinais de alerta ou vulnerabilidades</span><input maxLength={300} value={draft.reception?.alerts??''} onChange={e=>setReception('alerts',e.target.value)}/></label>
        </div>
        <h3 className="er-subheading">Avaliação inicial · ABCDE</h3><p className="er-hint">Registre os achados para compor a análise da IA. Deixe como não avaliado o que ainda não foi verificado.</p><div className="er-abcde">{abcdeKeys.map(key=><label className="er-field" key={key}><span>{intakeFields[key as keyof typeof intakeFields]}</span><select value={draft.intake[key]} onChange={e=>edit(key,e.target.value)}><option value="">Não avaliado</option><option>Sem alteração identificada</option><option>Alteração identificada</option></select></label>)}</div>
        {field('exam',3)}
        <details className="er-details"><summary>Antecedentes, exames e medidas realizadas <ChevronDown size={15}/></summary><div className="er-two">{field('conditions',2)}{field('allergies',2)}{field('medications',2)}{field('pregnancy',2)}{field('results',3)}{field('interventions',2)}</div></details>
        <div className="er-intake-submit"><button type="button" className="btn primary" disabled={busy} onClick={generate}>
          {busy&&<LoaderCircle size={19} className="er-spin"/>}{busy?'Analisando os dados…':'Avaliar esta triagem'}
        </button></div>
      </section>
      <aside className="er-output" aria-label="Resultado e revisão da triagem">
        {(abnormal.length>0||draft.queue?.priority==='red'||draft.intake.priority==='Atendimento imediato')&&<div className="er-urgent" role="alert"><ShieldAlert size={22}/><div><strong>Atenção imediata pela equipe</strong><p>{abnormal.length?`Alteração assinalada em ${abnormal.map(k=>intakeFields[k as keyof typeof intakeFields].split(' · ')[0]).join(', ')}.`:'Prioridade imediata registrada pelo profissional.'} Confira o encaminhamento com a equipe responsável.</p></div></div>}
        <details className="card er-assistance" open>
          <summary><BrainCircuit size={18}/>Avaliação com IA<ChevronDown size={16}/></summary>
          <p className="er-hint">Avalie os dados para preencher automaticamente a classificação de risco e sua justificativa. Uso demonstrativo em casos fictícios de adultos.</p>
          <div className={'er-connection '+(connection==='enabled'?'connected':'')}><BrainCircuit size={20}/><div><strong>{connection==='checking'?'Verificando conexão com o LLM…':connection==='enabled'?`LLM conectado · ${model}`:connection==='disabled'?'LLM aguardando configuração':'Conexão com o serviço de IA indisponível'}</strong><p>{connection==='enabled'?'Disponível para avaliar os dados preenchidos em português brasileiro.':'A análise depende da configuração do modelo e das credenciais no servidor. Nenhuma resposta é simulada.'}</p></div><button className="text-btn" onClick={checkConnection}>Verificar conexão</button></div>
        <div className="er-generate">
          {showGaps&&gaps.length>0&&<div className="er-warning" role="alert"><strong>Preencha antes de gerar:</strong><ul>{gaps.map(g=><li key={g}>{g}</li>)}</ul></div>}
          {showGaps&&!synthetic&&<p className="er-error" role="alert">Confirme o uso de um caso fictício.</p>}
          <button className="btn primary er-generate-btn" disabled={busy} onClick={generate}>{busy&&<LoaderCircle size={19} className="er-spin"/>} {busy?'LLM analisando os dados…':'Avaliar e classificar risco'}</button>
        </div>
        <section className="er-result" ref={resultRef}><div className="er-section-title"><div><h2>Análise do caso por IA</h2><p>{busy?'Gerando a partir dos dados preenchidos':validResult?'Conteúdo gerado pelo LLM · revisão obrigatória':'O resultado do LLM aparece aqui'}</p></div></div>
          {error&&<div className="er-warning" role="alert"><strong>Análise não gerada</strong><p>{error}</p></div>}
          {previousLanguage&&!stale&&<div className="er-warning" role="status"><strong>Há uma análise de uma versão anterior.</strong><p>Gere novamente para ver a análise em português brasileiro.</p></div>}
          {stale&&<div className="er-warning" role="status"><strong>Os dados do caso foram alterados.</strong><p>A análise anterior foi invalidada. Gere novamente para analisar os dados atuais.</p></div>}
          {busy?<div className="er-empty" role="status"><LoaderCircle size={42} className="er-spin"/><h3>Organizando o caso clínico</h3><p>O modelo está avaliando os achados enviados. Continue o atendimento sem aguardar a IA.</p><button className="btn" onClick={()=>{request.current?.abort();setBusy(false)}}>Cancelar geração</button></div>:validResult?<>
            <div className="er-result-meta"><span>Gerado por <strong>{validResult.model}</strong></span><span>{new Date(validResult.generatedAt).toLocaleString('pt-BR')}</span></div>
            <section className="er-synthesis"><span>SÍNTESE DO CASO</span><p>{validResult.analysis.synthesis}</p></section>
            {list('Alertas e pontos de atenção',validResult.analysis.alerts,'alerts')}
            <section className="er-analysis-section"><h3>Hipóteses a considerar</h3><p className="er-hint">Sugestões do modelo, não diagnósticos confirmados.</p>{validResult.analysis.hypotheses.map((h,i)=><article className="er-hypothesis" key={i}><h4>{h.title}</h4><dl><dt>Achados a favor</dt><dd>{h.supporting}</dd><dt>Discordâncias / limites</dt><dd>{h.conflicting}</dd><dt>A esclarecer</dt><dd>{h.toClarify}</dd></dl></article>)}</section>
            {list('Dados faltantes e perguntas dirigidas',validResult.analysis.missingData)}
            {list('Investigação para considerar',validResult.analysis.investigation)}
            {list('Pontos para a decisão profissional',validResult.analysis.nextSteps)}
            {list('Limitações da análise',validResult.analysis.limitations,'limitations')}
            <p className="er-hint">Sem busca de evidências nesta geração. Confira as sugestões em protocolos locais. Execução: {validResult.requestId}</p>
          </>:null}
        </section>
          <details className="er-details er-method"><summary><ClipboardList size={16}/> Como a IA utiliza os dados</summary>
            <p>O serviço analisa os dados do formulário e omite o identificador local do caso. Há {unknown.length} campos desconhecidos ou não avaliados.</p>
          </details>
        </details>
        <section className="card er-review">
          <div className="er-section-title"><div><h2>Classificação de risco</h2><p>O nível e a justificativa são preenchidos pela análise da IA. Revise antes de registrar na fila.</p></div></div>
          {draft.queue?.priority && <p className="tq-current" role="status">Classificação registrada: <strong>{priorityFor(draft.queue.priority)?.label}</strong></p>}
          {lastAssessment && <details className="er-details">
            <summary>Últimas medidas registradas <ChevronDown size={15}/></summary>
            <dl className="tq-measurements">
              {['systolic','diastolic','hr','rr','spo2','temp','pain','glasgow'].map(key=><div key={key}>
                <dt>{key==='glasgow'?'Glasgow':intakeFields[key as keyof typeof intakeFields]}</dt><dd>{lastAssessment[key]||'Não informada'}</dd>
              </div>)}
            </dl>
          </details>}
          {canClassify && <>
            <div className={`tq-automatic-risk ${suggestedPriority?'tq-risk-'+suggestedPriority.id:''}`} role="status" aria-live="polite">
              <span>Classificação automática pela IA</span>
              <strong>{busy?'Analisando os dados…':suggestedPriority?`${suggestedPriority.color} · ${suggestedPriority.label}`:suggestedRisk?'Dados insuficientes para classificar':stale?'Atualize a análise após alterar os dados':'Aguardando avaliação'}</strong>
              <p>{suggestedRisk?.reason??'Preencha a ficha e clique em Avaliar para gerar o nível de risco.'}</p>
            </div>
            <div className="er-two">
              <label className="er-field"><span>Responsável pela classificação</span><select value={classification.role} onChange={e=>setClassification('role',e.target.value)}><option value="">Selecione</option><option>Enfermeiro(a)</option><option>Médico(a)</option></select></label>
              <label className="er-field"><span>Identificação profissional fictícia</span><input maxLength={100} value={classification.professional} onChange={e=>setClassification('professional',e.target.value)} /></label>
            </div>
            <label className="er-field"><span>Protocolo aplicado pela equipe</span><input maxLength={120} placeholder="Ex.: protocolo institucional · simulação" value={classification.protocol} onChange={e=>setClassification('protocol',e.target.value)} /></label>
            <label className="er-field"><span>Justificativa gerada pela IA</span><textarea rows={4} readOnly value={classification.reason} placeholder="Será preenchida após a avaliação" /></label>
            <div className="er-two">
              <label className="er-field"><span>Setor de destino (opcional)</span><input maxLength={120} value={classification.destination} onChange={e=>setClassification('destination',e.target.value)} /></label>
              <label className="er-field"><span>Reavaliar em (min, opcional)</span><input type="number" min="1" max="1440" step="1" aria-invalid={!validInterval} value={classification.reviewMinutes} onChange={e=>setClassification('reviewMinutes',e.target.value)} /></label>
            </div>
            <label className="er-confirm"><input type="checkbox" checked={Boolean(validResult&&draft.reviewed)} disabled={!validResult||!suggestedPriority||busy} onChange={e=>setDraft(d=>({...d,reviewed:e.target.checked}))}/>Revisei a sugestão da IA e confirmo o registro neste caso fictício.</label>
            <button className="btn primary" type="button" disabled={!classificationReady} onClick={()=>queueAction('classify')}>
              <CheckCircle2 size={16}/>{draft.queue?.priority?'Registrar reavaliação':classification.priority==='red'?'Registrar e encaminhar à emergência':'Registrar classificação'}
            </button>
            {!validGlasgow && <p className="er-error" role="alert">Glasgow deve estar entre 3 e 15 quando informado.</p>}
            {!validInterval && <p className="er-error" role="alert">Informe de 1 a 1.440 minutos ou deixe em branco.</p>}
            {!classificationReady && <p className="er-hint">Gere a análise, revise a classificação automática e informe o responsável e o protocolo para registrar na fila.</p>}
          </>}
          {draft.queue && <>
            <details className="er-details">
              <summary>Histórico da triagem <ChevronDown size={15}/></summary>
              <ol className="tq-events">{[...draft.queue.events].reverse().map((event,index)=><li key={`${event.at}-${index}`}>
                <strong>{event.label}</strong> · {new Date(event.at).toLocaleString('pt-BR')}
                {event.priority && <div>{event.previousPriority&&`${priorityFor(event.previousPriority)?.label} → `}{priorityFor(event.priority)?.label}</div>}
                {event.professional&&<div>{event.role} · {event.professional} · {event.protocol}</div>}
                {event.reason&&<div>{event.reason}</div>}
              </li>)}</ol>
            </details>
            <button className="btn" type="button" onClick={exportTriage}><Download size={16}/>Exportar triagem</button>
          </>}
        </section>
        <SsdcPanel
          key={draft.id}
          prepared={prepared}
          result={estimate}
          stale={Boolean(draft.estimate&&!estimate)}
          onEstimate={result=>{const next={...draft,estimate:{input:estimateInput,result}};setDraft(next);archive(next)}}
          synthetic={synthetic}
          symptoms={draft.ssdcSymptoms ?? {}}
          onSymptomChange={(key, value)=>setDraft(d=>({...d,ssdcSymptoms:{...d.ssdcSymptoms,[key]:value},reviewed:false}))}
        />
      </aside>
    </div>
    </>}
  </div>;
}

