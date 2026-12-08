-- Clinical decision workspace: structured professional reasoning, no automated diagnosis.
begin;
create table public.clinical_decisions (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,patient_id uuid not null,encounter_id uuid,
 author_id uuid not null default auth.uid() references auth.users(id),
 pathway_id text not null default 'general' check(pathway_id in ('general','chest','breath','headache')),
 complaint text not null default '',history text not null default '',exam text not null default '',
 signals jsonb not null default '{}'::jsonb check(jsonb_typeof(signals)='object'),
 hypotheses jsonb not null default '[]'::jsonb check(jsonb_typeof(hypotheses)='array'),
 investigations jsonb not null default '[]'::jsonb check(jsonb_typeof(investigations)='array'),
 sources jsonb not null default '[]'::jsonb check(jsonb_typeof(sources)='array'),
 decision text not null default '',follow_up text not null default '',safety_net text not null default '',limitations text not null default '',
 status text not null default 'draft' check(status in ('draft','reviewed')),
 review_acknowledged boolean not null default false,reviewed_at timestamptz,
 revision integer not null default 1 check(revision>=1),supersedes_id uuid,
 context_version text not null default 'decision-workspace-v1',created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(organization_id,patient_id,id),
 foreign key(organization_id,patient_id) references public.patients(organization_id,id),
 foreign key(organization_id,patient_id,encounter_id) references public.encounters(organization_id,patient_id,id),
 foreign key(organization_id,patient_id,supersedes_id) references public.clinical_decisions(organization_id,patient_id,id),
 check(status='draft' or (review_acknowledged and reviewed_at is not null and length(trim(complaint))>0 and length(trim(history))>0 and length(trim(exam))>0 and jsonb_array_length(hypotheses)>0 and length(trim(decision))>0 and length(trim(follow_up))>0 and length(trim(safety_net))>0))
);
create function private.guard_clinical_decision() returns trigger language plpgsql set search_path='' as $$
declare h jsonb; item jsonb; required_flags text[]; flag text; has_unknown boolean:=false;
begin
 if TG_OP='INSERT' and new.status<>'draft' then raise exception 'Create a draft before professional review';end if;
 if TG_OP='UPDATE' then
  if old.status='reviewed' then raise exception 'Reviewed clinical decisions are immutable; create a new revision';end if;
  if new.organization_id<>old.organization_id or new.patient_id<>old.patient_id or new.author_id<>old.author_id or new.revision<>old.revision or new.supersedes_id is distinct from old.supersedes_id then raise exception 'Decision context and lineage are immutable';end if;
 end if;
 if new.status='reviewed' then
  for h in select value from jsonb_array_elements(new.hypotheses) loop
   if coalesce(length(trim(h->>'title')),0)=0 or coalesce(length(trim(h->>'support')),0)=0 or coalesce(length(trim(h->>'missing')),0)=0 then raise exception 'Every hypothesis requires a title, supporting findings and uncertainties';end if;
  end loop;
  for item in select value from jsonb_array_elements(new.investigations) loop
   if coalesce(length(trim(item->>'question')),0)=0 or coalesce(length(trim(item->>'action')),0)=0 then raise exception 'Investigation requires a clinical question and action';end if;
   if item->>'status'='Concluída' and coalesce(length(trim(item->>'result')),0)=0 then raise exception 'Completed investigation requires a result';end if;
  end loop;
  required_flags=case new.pathway_id when 'chest' then array['prolonged','associated','instability','worsening'] when 'breath' then array['severe','cyanosis','confusion','chest'] when 'headache' then array['sudden','neuro','fever','trauma'] else array['deterioration','instability'] end;
  foreach flag in array required_flags loop
   if coalesce(new.signals->>flag,'unknown') not in ('yes','no') then has_unknown=true;end if;
  end loop;
  if has_unknown and length(trim(new.limitations))=0 then raise exception 'Unassessed signals require documented limitations';end if;
  new.reviewed_at=now();
 end if;
 new.updated_at=now();return new;
end;
$$;
revoke all on function private.guard_clinical_decision() from public;
create trigger clinical_decision_guard before insert or update on public.clinical_decisions for each row execute function private.guard_clinical_decision();
alter table public.clinical_decisions enable row level security;
revoke all on public.clinical_decisions from anon,authenticated;
grant select,insert,update on public.clinical_decisions to authenticated;
create policy decision_read on public.clinical_decisions for select to authenticated using(private.has_role(organization_id,array['physician','nurse']::public.member_role[]));
create policy decision_insert on public.clinical_decisions for insert to authenticated with check(author_id=auth.uid() and private.has_role(organization_id,array['physician','nurse']::public.member_role[]));
create policy decision_update on public.clinical_decisions for update to authenticated using(author_id=auth.uid() and private.has_role(organization_id,array['physician','nurse']::public.member_role[])) with check(author_id=auth.uid() and private.has_role(organization_id,array['physician','nurse']::public.member_role[]));
create trigger decision_audit after insert or update on public.clinical_decisions for each row execute function private.record_audit();
create index decisions_patient_idx on public.clinical_decisions(organization_id,patient_id,created_at desc);
create index decisions_author_status_idx on public.clinical_decisions(organization_id,author_id,status);
commit;
