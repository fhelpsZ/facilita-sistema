-- Facilita: schema prepared for a future Supabase project.
-- No real patient data or automatic tenant signup. Bootstrap via trusted SQL admin.
begin;
create schema if not exists private;
revoke all on schema private from public;
create type public.member_role as enum ('admin','physician','nurse','reception','auditor');
create table public.organizations (
 id uuid primary key default gen_random_uuid(), name text not null check(length(name) between 2 and 150),
 created_at timestamptz not null default now()
);
create table public.memberships (
 organization_id uuid not null references public.organizations(id), user_id uuid not null references auth.users(id),
 role public.member_role not null, active boolean not null default true,
 primary key(organization_id,user_id)
);
-- Internal helper prevents membership-policy recursion. No user-controlled claims.
create function private.has_role(org uuid, roles public.member_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
 select auth.uid() is not null and exists(select 1 from public.memberships m
 where m.organization_id=org and m.user_id=auth.uid() and m.active and m.role=any(roles));
$$;
revoke all on function private.has_role(uuid, public.member_role[]) from public;
grant usage on schema private to authenticated;
grant execute on function private.has_role(uuid, public.member_role[]) to authenticated;
create table public.patients (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 full_name text not null check(length(full_name) between 3 and 120), birth_date date not null,
 sex text not null default 'Não informado', phone text,
 status text not null default 'active' check(status in ('active','inactive','follow_up')),
 created_at timestamptz not null default now(), created_by uuid not null default auth.uid() references auth.users(id),
 unique(organization_id,id), check(birth_date >= date '1900-01-01' and birth_date<=current_date)
);
create table public.patient_history (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null,
 patient_id uuid not null, kind text not null check(kind in ('condition','allergy','medication')),
 description text not null check(length(description) between 1 and 3000), verified boolean not null default false,
 created_by uuid not null default auth.uid() references auth.users(id), created_at timestamptz not null default now(),
 foreign key(organization_id,patient_id) references public.patients(organization_id,id)
);
create table public.appointments (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, patient_id uuid not null,
 professional_id uuid not null references auth.users(id), starts_at timestamptz not null, ends_at timestamptz not null,
 kind text not null, status text not null default 'scheduled' check(status in ('scheduled','waiting','in_progress','completed','cancelled')),
 created_by uuid not null default auth.uid() references auth.users(id), created_at timestamptz not null default now(),
 foreign key(organization_id,patient_id) references public.patients(organization_id,id),
 foreign key(organization_id,professional_id) references public.memberships(organization_id,user_id),
 check(ends_at>starts_at), unique(organization_id,id), unique(organization_id,patient_id,id)
);
create unique index appointments_slot_unique on public.appointments(organization_id,professional_id,starts_at) where status<>'cancelled';
-- Overlap exclusion is validated at transactional booking service before activation;
-- the unique index only prevents identical start times, not overlapping durations.
create table public.encounters (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, patient_id uuid not null,
 appointment_id uuid, author_id uuid not null default auth.uid() references auth.users(id),
 subjective text not null default '', objective text not null default '', assessment text not null default '', plan text not null default '',
 status text not null default 'draft' check(status in ('draft','final')),
 finalized_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(organization_id,patient_id) references public.patients(organization_id,id),
 foreign key(organization_id,patient_id,appointment_id) references public.appointments(organization_id,patient_id,id),
 unique(organization_id,id), unique(organization_id,patient_id,id),
 check(status='draft' or (finalized_at is not null and length(trim(subjective))>0 and length(trim(objective))>0 and length(trim(assessment))>0 and length(trim(plan))>0))
);
create table public.triages (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, patient_id uuid not null,
 recorded_by uuid not null default auth.uid() references auth.users(id), complaint text not null,
 systolic numeric not null check(systolic between 40 and 300),diastolic numeric not null check(diastolic between 20 and 200),
 heart_rate numeric not null check(heart_rate between 20 and 250), respiratory_rate numeric not null check(respiratory_rate between 3 and 80),
 spo2 numeric not null check(spo2 between 40 and 100),temperature numeric not null check(temperature between 30 and 45),
 weight_kg numeric check(weight_kg between 1 and 400),height_cm numeric check(height_cm between 30 and 250),
 manual_priority text not null check(manual_priority in ('unclassified','routine','high','urgent')),
 created_at timestamptz not null default now(),check(systolic>diastolic),
 foreign key(organization_id,patient_id) references public.patients(organization_id,id)
);
create table public.clinical_orders (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, patient_id uuid not null, encounter_id uuid,
 kind text not null check(kind in ('exam','referral','medication_draft')), name text not null, detail text not null,
 status text not null default 'requested' check(status in ('draft','requested','result_available','reviewed','cancelled')),
 result text, author_id uuid not null default auth.uid() references auth.users(id), reviewed_by uuid references auth.users(id), reviewed_at timestamptz,
 created_at timestamptz not null default now(), unique(organization_id,id),
 foreign key(organization_id,patient_id) references public.patients(organization_id,id),
 foreign key(organization_id,patient_id,encounter_id) references public.encounters(organization_id,patient_id,id),
 check(status<>'reviewed' or (reviewed_by is not null and reviewed_at is not null)),
 check(kind<>'medication_draft' or status in ('draft','cancelled'))
);
create table public.consent_records (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,patient_id uuid not null,
 purpose text not null,legal_basis text not null,document_version text not null,consented_at timestamptz,revoked_at timestamptz,
 recorded_by uuid not null default auth.uid() references auth.users(id),created_at timestamptz not null default now(),
 foreign key(organization_id,patient_id) references public.patients(organization_id,id)
);
create table public.knowledge_sources (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id),
 title text not null,url text not null check(url ~ '^https://'),version text not null,
 reviewed_by uuid references auth.users(id),reviewed_at timestamptz,approval_status text not null default 'draft' check(approval_status in ('draft','approved','retired')),
 created_at timestamptz not null default now()
);
create table public.audit_events (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id),
 actor_id uuid references auth.users(id),action text not null,resource_type text not null,resource_id uuid,
 created_at timestamptz not null default now()
);
create function private.record_audit() returns trigger language plpgsql security definer set search_path='' as $$
 begin
 insert into public.audit_events(organization_id,actor_id,action,resource_type,resource_id)
 values(new.organization_id,auth.uid(),TG_OP,TG_TABLE_NAME,new.id);
 return new;
 end;
$$;
revoke all on function private.record_audit() from public;
create function private.guard_encounter() returns trigger language plpgsql set search_path='' as $$
 begin
 if old.status='final' then raise exception 'Finalized encounters are immutable; use a new addendum encounter'; end if;
 if new.organization_id<>old.organization_id or new.patient_id<>old.patient_id or new.author_id<>old.author_id then raise exception 'Encounter context is immutable';end if;
 new.updated_at=now(); return new;
 end;
$$;
revoke all on function private.guard_encounter() from public;
create trigger encounter_guard before update on public.encounters for each row execute function private.guard_encounter();
-- Every exposed table has RLS. There are no policies for anon and no client deletes.
do $$declare t text;begin
 foreach t in array array['organizations','memberships','patients','patient_history','appointments','encounters','triages','clinical_orders','consent_records','knowledge_sources','audit_events'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 end loop;
end$$;
grant select on public.organizations,public.memberships to authenticated;
create policy org_read on public.organizations for select to authenticated using(private.has_role(id,array['admin','physician','nurse','reception','auditor']::public.member_role[]));
create policy own_membership on public.memberships for select to authenticated using(user_id=auth.uid());
grant select,insert,update on public.patients,public.appointments to authenticated;
create policy patients_read on public.patients for select to authenticated using(private.has_role(organization_id,array['admin','physician','nurse','reception']::public.member_role[]));
create policy patients_insert on public.patients for insert to authenticated with check(created_by=auth.uid() and private.has_role(organization_id,array['admin','physician','nurse','reception']::public.member_role[]));
create policy patients_update on public.patients for update to authenticated using(private.has_role(organization_id,array['admin','physician','nurse','reception']::public.member_role[])) with check(private.has_role(organization_id,array['admin','physician','nurse','reception']::public.member_role[]));
create policy appointments_read on public.appointments for select to authenticated using(private.has_role(organization_id,array['admin','physician','nurse','reception']::public.member_role[]));
create policy appointments_insert on public.appointments for insert to authenticated with check(created_by=auth.uid() and private.has_role(organization_id,array['admin','physician','nurse','reception']::public.member_role[]));
create policy appointments_update on public.appointments for update to authenticated using(private.has_role(organization_id,array['admin','physician','nurse','reception']::public.member_role[])) with check(private.has_role(organization_id,array['admin','physician','nurse','reception']::public.member_role[]));
-- Clinical content is not granted to administrative or reception roles.
grant select,insert,update on public.patient_history,public.encounters,public.triages,public.clinical_orders to authenticated;
do $$declare t text;actor text;begin
 foreach t in array array['patient_history','encounters','triages','clinical_orders'] loop
 actor=case t when 'patient_history' then 'created_by' when 'triages' then 'recorded_by' else 'author_id' end;
 execute format('create policy clinical_read on public.%I for select to authenticated using(private.has_role(organization_id,array[''physician'',''nurse'']::public.member_role[]))',t);
 execute format('create policy clinical_insert on public.%I for insert to authenticated with check(%I=auth.uid() and private.has_role(organization_id,array[''physician'',''nurse'']::public.member_role[]))',t,actor);
 execute format('create policy clinical_update on public.%I for update to authenticated using(%I=auth.uid() and private.has_role(organization_id,array[''physician'',''nurse'']::public.member_role[])) with check(%I=auth.uid() and private.has_role(organization_id,array[''physician'',''nurse'']::public.member_role[]))',t,actor,actor);
 end loop;
end$$;
grant select,insert,update on public.consent_records to authenticated;
create policy consent_read on public.consent_records for select to authenticated using(private.has_role(organization_id,array['physician','nurse','admin']::public.member_role[]));
create policy consent_insert on public.consent_records for insert to authenticated with check(recorded_by=auth.uid() and private.has_role(organization_id,array['physician','nurse','admin']::public.member_role[]));
create policy consent_update on public.consent_records for update to authenticated using(recorded_by=auth.uid() and private.has_role(organization_id,array['physician','nurse','admin']::public.member_role[])) with check(recorded_by=auth.uid() and private.has_role(organization_id,array['physician','nurse','admin']::public.member_role[]));
grant select on public.knowledge_sources to authenticated;
create policy knowledge_read on public.knowledge_sources for select to authenticated using(private.has_role(organization_id,array['admin','physician','nurse','auditor']::public.member_role[]));
create function private.guard_order_review() returns trigger language plpgsql set search_path='' as $$
 begin
 if new.status='reviewed' and (TG_OP='INSERT' or old.status is distinct from new.status) then
   if new.reviewed_by is distinct from auth.uid() then raise exception 'Reviewer must match authenticated professional';end if;
   new.reviewed_at=now();
 end if;
 return new;
 end;
$$;
revoke all on function private.guard_order_review() from public;
create trigger guard_review before insert or update on public.clinical_orders for each row execute function private.guard_order_review();
-- Publishing sources, managing memberships and approving knowledge require a trusted backend.
grant select on public.audit_events to authenticated;
create policy audit_read on public.audit_events for select to authenticated using(private.has_role(organization_id,array['admin','auditor']::public.member_role[]));
do $$declare t text;begin
 foreach t in array array['patients','patient_history','appointments','encounters','triages','clinical_orders','consent_records','knowledge_sources'] loop
 execute format('create trigger audit_mutation after insert or update on public.%I for each row execute function private.record_audit()',t);
 end loop;
end$$;
create index memberships_user_idx on public.memberships(user_id,organization_id) where active;
create index patients_org_name_idx on public.patients(organization_id,full_name);
create index history_patient_idx on public.patient_history(organization_id,patient_id);
create index appointments_org_date_idx on public.appointments(organization_id,starts_at);
create index encounters_patient_idx on public.encounters(organization_id,patient_id,created_at desc);
create index triages_patient_idx on public.triages(organization_id,patient_id,created_at desc);
create index orders_patient_idx on public.clinical_orders(organization_id,patient_id,status);
create index consent_patient_idx on public.consent_records(organization_id,patient_id);
create index knowledge_org_idx on public.knowledge_sources(organization_id,approval_status);
create index audit_org_date_idx on public.audit_events(organization_id,created_at desc);
commit;
