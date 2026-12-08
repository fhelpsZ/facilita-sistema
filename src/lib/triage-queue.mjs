export const priorities = [
  { id: 'red', label: 'Emergência', color: 'Vermelho' },
  { id: 'orange', label: 'Muito urgente', color: 'Laranja' },
  { id: 'yellow', label: 'Urgente', color: 'Amarelo' },
  { id: 'green', label: 'Pouco urgente', color: 'Verde' },
  { id: 'blue', label: 'Não urgente', color: 'Azul' },
];

export const states = {
  pending: 'Aguardando classificação',
  waiting: 'Aguardando atendimento',
  emergency: 'Encaminhado à emergência',
  attending: 'Em atendimento',
  completed: 'Atendimento registrado',
};

export function priorityFor(id) {
  return priorities.find(priority => priority.id === id);
}

export function sortQueue(records) {
  const rank = {emergency: 0, waiting: 1, pending: 2, attending: 3, completed: 4};
  const priorityRank = id => priorities.findIndex(priority => priority.id === id);
  return [...records].sort((a, b) => {
    const group = rank[a.queue.status] - rank[b.queue.status];
    if (group) return group;
    if (a.queue.status === 'waiting') {
      const severity = priorityRank(a.queue.priority) - priorityRank(b.queue.priority);
      if (severity) return severity;
    }
    return Date.parse(a.arrival) - Date.parse(b.arrival) || a.id.localeCompare(b.id);
  });
}

export function dueForReview(record, now) {
  return record.queue.status === 'waiting' && Boolean(record.queue.reviewDueAt)
    && Date.parse(record.queue.reviewDueAt) <= now;
}

/**
 * @typedef {{label:string, at:string, priority?:string, previousPriority?:string|null, reason?:string,
 * role?:string, professional?:string, protocol?:string, assessment?:Record<string,string>}} QueueEvent
 * @typedef {{status:string, priority:string|null, reviewDueAt:string|null, events:QueueEvent[], classifiedAt?:string,
 * destination?:string, reason?:string, startedAt?:string, completedAt?:string}} QueueState
 * @param {QueueState|undefined} current
 * @param {{action:string, priority?:string, reason?:string, role?:string, professional?:string, protocol?:string,
 * destination?:string, reviewMinutes?:number|null, assessment?:Record<string,string>}} input
 * @param {string} now
 * @returns {QueueState|undefined}
 */
export function updateQueue(current, input, now) {
  const queue = current ?? {status: 'pending', priority: null, reviewDueAt: null, events: []};
  const { action } = input;
  const {status} = queue;
  let next = queue;
  let event;
  if (action === 'arrival' && !current) {
    event = {label: 'Chegada registrada'};
  } else if (action === 'classify' && ['pending','waiting','emergency','attending'].includes(status)) {
    const priority = priorityFor(input.priority);
    const inProgress = status === 'attending';
    if (!priority || !input.reason?.trim() || !['Enfermeiro(a)', 'Médico(a)'].includes(input.role)
      || !input.professional?.trim() || !input.protocol?.trim()) return current;
    const nextStatus = inProgress ? status : priority.id === 'red' ? 'emergency' : 'waiting';
    const interval = input.reviewMinutes ?? null;
    if (interval !== null && (!Number.isInteger(interval) || interval < 1 || interval > 1440)) return current;
    next = {
      ...queue,
      status: nextStatus,
      priority: priority.id,
      reviewDueAt: nextStatus === 'waiting' && interval ? new Date(Date.parse(now) + interval * 60000).toISOString() : null,
      classifiedAt: queue.classifiedAt ?? now,
      destination: nextStatus === 'emergency' ? 'Sala de emergência' : input.destination?.trim(),
      reason: input.reason.trim(),
    };
    event = {
      label: queue.priority ? 'Reavaliação registrada' : 'Classificação registrada',
      priority: priority.id,
      previousPriority: queue.priority,
      reason: next.reason,
      role: input.role,
      professional: input.professional.trim(),
      protocol: input.protocol.trim(),
      assessment: input.assessment,
    };
  } else if (action === 'emergency' && ['pending','waiting','emergency','attending'].includes(status)) {
    if (status === 'emergency' || (status === 'attending' && queue.priority === 'red')) return current;
    next = {...queue, status: status === 'attending' ? 'attending' : 'emergency', priority: 'red', destination: 'Sala de emergência', reviewDueAt: null, classifiedAt: queue.classifiedAt ?? now, reason: 'Encaminhamento imediato registrado pela equipe.'};
    event = {label: 'Encaminhamento imediato à emergência', priority: 'red', previousPriority: queue.priority};
  } else if (action === 'start' && ['waiting','emergency'].includes(status)) {
    next = {...queue, status: 'attending', startedAt: now, reviewDueAt: null};
    event = {label: 'Atendimento iniciado'};
  } else if (action === 'complete' && status === 'attending') {
    next = {...queue, status: 'completed', completedAt: now};
    event = {label: 'Atendimento registrado'};
  } else {
    return current;
  }
  return {...next, events: [...queue.events, {...event, at: now}]};
}
