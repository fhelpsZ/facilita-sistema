import assert from 'node:assert/strict';
import test from 'node:test';
import { dueForReview, sortQueue, updateQueue } from '../src/lib/triage-queue.mjs';

const start = '2026-11-28T20:00:00.000Z';
const then = '2026-11-28T20:10:00.000Z';
const classify = {action:'classify', priority:'yellow', role:'Enfermeiro(a)', professional:'Equipe fictícia', protocol:'Protocolo da unidade', reason:'Achado documentado', reviewMinutes:10};

test('awaiting cases sort by professional priority and arrival, except immediate emergencies', () => {
  const record = (id, arrival, input) => ({id, arrival, queue:updateQueue(undefined,input,arrival)});
  const rows = [
    record('green',start,{...classify,priority:'green'}),
    record('new-orange',then,{...classify,priority:'orange'}),
    record('old-orange',start,{...classify,priority:'orange'}),
    record('red',then,{action:'emergency'}),
    record('pending',start,{action:'arrival'}),
  ];
  assert.deepEqual(sortQueue(rows).map(row=>row.id),['red','old-orange','new-orange','green','pending']);
  assert.equal(rows[3].queue.status,'emergency');
});

test('review clocks and changes belong to the professional classification and care transitions', () => {
  const arrival=updateQueue(undefined,{action:'arrival'},start);
  assert.equal(updateQueue(arrival,{...classify,reason:''},start),arrival);
  const yellow=updateQueue(arrival,classify,start);
  assert.equal(dueForReview({queue:yellow},Date.parse(then)),true);
  const orange=updateQueue(yellow,{...classify,priority:'orange',reviewMinutes:5},then);
  assert.equal(orange.events.at(-1).previousPriority,'yellow');
  assert.equal(orange.events.at(-1).priority,'orange');
  assert.equal(dueForReview({queue:orange},Date.parse(then)),false);
  const attending=updateQueue(orange,{action:'start'},then);
  assert.equal(attending.reviewDueAt,null);
  const completed=updateQueue(attending,{action:'complete'},then);
  assert.equal(completed.status,'completed');
  assert.equal(updateQueue(completed,classify,then),completed);
  assert.equal(updateQueue(completed,{action:'start'},then),completed);
});
