import { useEffect, useState } from 'react';
import { ArrowRight, ClipboardList, Clock3, Plus } from 'lucide-react';
import { dueForReview, priorityFor, sortQueue, states } from '../lib/triage-queue.mjs';

export type QueueState = NonNullable<ReturnType<typeof import('../lib/triage-queue.mjs').updateQueue>>;
type TriageRecord = {id:string; code:string; arrival:string; intake:Record<string,string>};
export type QueueRecord = TriageRecord & {queue:QueueState};

const filters = [
  {id:'active', label:'Fila ativa'},
  {id:'pending', label:'A classificar'},
  {id:'attending', label:'Em atendimento'},
  {id:'completed', label:'Encerradas'},
  {id:'drafts', label:'Rascunhos'},
];
const isActive = (record: QueueRecord) => ['emergency','waiting','pending'].includes(record.queue.status);
const clock = new Intl.DateTimeFormat('pt-BR', {hour:'2-digit', minute:'2-digit'});

export default function TriageQueue({records, drafts, onOpen, onNew, onAction}:{
  records:QueueRecord[];
  drafts:TriageRecord[];
  onOpen:(id:string)=>void;
  onNew:()=>void;
  onAction:(id:string, action:'start'|'complete')=>void;
}) {
  const [filter,setFilter]=useState('active');
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const interval=window.setInterval(()=>setNow(Date.now()),1000);
    return ()=>window.clearInterval(interval);
  },[]);
  const matches = (record:QueueRecord, id:string) => id==='active' ? isActive(record) : record.queue.status===id;
  const ordered=sortQueue(records) as QueueRecord[];
  const visible=ordered.filter(record=>matches(record,filter));
  let position = 0;

  return <section aria-labelledby="queue-title" className="card tq-board">
    <div className="tq-board-heading">
      <div><h2 id="queue-title">Fila de atendimento</h2><p>Casos fictícios desta sessão · gravidade e horário de chegada.</p></div>
      <span className="tq-count"><Clock3 size={15}/>{ordered.filter(isActive).length} na fila ativa</span>
    </div>
    <div className="tq-filters" aria-label="Filtrar a fila">
      {filters.map(item=><button className={'btn '+(filter===item.id?'tq-filter-active':'')} key={item.id}
        type="button" aria-pressed={filter===item.id} onClick={()=>setFilter(item.id)}>
        {item.label}<span>{item.id==='drafts' ? drafts.length : ordered.filter(record=>matches(record,item.id)).length}</span>
      </button>)}
    </div>
    {filter==='drafts' && drafts.length ? <div className="tq-rows">
      {drafts.map(record=><article key={record.id} className="tq-row" aria-label={record.code || 'Rascunho'}>
        <div className="tq-case"><strong>{record.code || 'Caso sem identificador'}</strong><span>{record.intake.complaint || 'Queixa ainda não registrada'}</span></div>
        <span>Rascunho</span>
        <div className="tq-row-actions"><button className="btn" type="button" onClick={()=>onOpen(record.id)}>Abrir ficha<ArrowRight size={15}/></button></div>
      </article>)}
    </div> : visible.length ? <div className="tq-rows">
      {visible.map(record=>{
        const {queue}=record;
        const priority=priorityFor(queue.priority);
        const waiting=queue.status==='waiting';
        if (waiting) position++;
        const elapsed=Math.max(0,Math.floor(((queue.startedAt ? Date.parse(queue.startedAt) : now)-Date.parse(record.arrival))/60000));
        const reviewDue=dueForReview(record,now);
        return <article key={record.id} aria-label={record.code} className={'tq-row '+(queue.status==='emergency'?'tq-row-emergency':'')}>
          <div className="tq-case">
            <strong>{record.code}</strong>
            <span>{record.intake.complaint || 'Queixa ainda não registrada'}</span>
            <small>Chegada às {clock.format(new Date(record.arrival))} · {elapsed} min {queue.startedAt ? 'até o atendimento' : 'desde a chegada'}</small>
          </div>
          <div className="tq-row-status">
            {priority && <span className={`tq-risk tq-risk-${priority.id}`}>{priority.color} · {priority.label}</span>}
            <span>{waiting && filter==='active' ? `${position}º na espera · ` : ''}{states[queue.status as keyof typeof states]}</span>
            {queue.destination && <small>{queue.destination}</small>}
            {reviewDue && <strong className="tq-overdue">Reavaliação pendente</strong>}
            {!reviewDue && queue.reviewDueAt && <small>Reavaliar às {clock.format(new Date(queue.reviewDueAt))}</small>}
          </div>
          <div className="tq-row-actions">
            <button className="btn" type="button" onClick={()=>onOpen(record.id)}>{waiting||queue.status==='emergency'?'Reavaliar':'Abrir ficha'}<ArrowRight size={15}/></button>
            {(waiting||queue.status==='emergency') && <button className="btn primary" type="button" onClick={()=>onAction(record.id,'start')}>Iniciar atendimento</button>}
            {queue.status==='attending' && <button className="btn" type="button" onClick={()=>onAction(record.id,'complete')}>Registrar conclusão</button>}
          </div>
        </article>;
      })}
    </div> : <div className="tq-empty"><ClipboardList size={28}/><strong>Nenhuma triagem neste filtro</strong>
      {filter==='active' && <button type="button" className="btn primary" onClick={onNew}><Plus size={16}/>Nova triagem</button>}
    </div>}
  </section>;
}
