begin;
create table public.agent_runs (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,patient_id uuid not null,encounter_id uuid not null,
 requested_by uuid not null default auth.uid() references auth.users(id),
 status text not null default 'disabled' check(status in ('disabled','queued','running','review_required','failed')),
 model text,context_version text not null,request_hash text,created_at timestamptz not null default now(),
 foreign key(organization_id,patient_id,encounter_id) references public.encounters(organization_id,patient_id,id),
 unique(organization_id,id)
);
create table public.agent_suggestions (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,run_id uuid not null,
 content text not null,citations jsonb not null default '[]'::jsonb check(jsonb_typeof(citations)='array'),
 limitations jsonb not null default '[]'::jsonb check(jsonb_typeof(limitations)='array'),
 review_status text not null default 'pending' check(review_status in ('pending','accepted','rejected')),
 reviewed_by uuid references auth.users(id),reviewed_at timestamptz,review_note text,
 requires_professional_review boolean not null default true check(requires_professional_review),
 created_at timestamptz not null default now(),
 foreign key(organization_id,run_id) references public.agent_runs(organization_id,id),
 check(review_status='pending' or (reviewed_by is not null and reviewed_at is not null))
);
alter table public.agent_runs enable row level security;
alter table public.agent_suggestions enable row level security;
revoke all on public.agent_runs,public.agent_suggestions from anon,authenticated;
grant select on public.agent_runs,public.agent_suggestions to authenticated;
create policy agent_runs_read on public.agent_runs for select to authenticated using(private.has_role(organization_id,array['physician','nurse']::public.member_role[]));
create policy suggestions_read on public.agent_suggestions for select to authenticated using(private.has_role(organization_id,array['physician','nurse']::public.member_role[]));
-- Writes/reviews restricted to future trusted backend, after per-request authorization.
-- No provider or service role credentials stored in database rows or browser.
create trigger agent_run_audit after insert or update on public.agent_runs for each row execute function private.record_audit();
create trigger suggestion_audit after insert or update on public.agent_suggestions for each row execute function private.record_audit();
create index agent_runs_patient_idx on public.agent_runs(organization_id,patient_id,created_at desc);
create index agent_suggestions_run_idx on public.agent_suggestions(organization_id,run_id);
commit;
