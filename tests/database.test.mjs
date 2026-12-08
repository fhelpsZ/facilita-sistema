import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const orgA = "10000000-0000-4000-8000-000000000001",
  orgB = "10000000-0000-4000-8000-000000000002";
const doctorA = "20000000-0000-4000-8000-000000000001",
  doctorB = "20000000-0000-4000-8000-000000000002",
  reception = "20000000-0000-4000-8000-000000000003",
  admin = "20000000-0000-4000-8000-000000000004";
const patientA = "30000000-0000-4000-8000-000000000001",
  patientB = "30000000-0000-4000-8000-000000000002";
test("Migrations execute; RLS enforces tenant and role separation and immutable finalized records", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`,
    );
    for (const file of [
      "202611040001_core.sql",
      "202611040002_agent.sql",
      "20261104211401_clinical_decision_workspace.sql",
    ])
      await db.exec(
        await readFile(
          new URL("../supabase/migrations/" + file, import.meta.url),
          "utf8",
        ),
      );
    await db.exec(
      `insert into auth.users values('${doctorA}'),('${doctorB}'),('${reception}'),('${admin}');insert into organizations(id,name) values('${orgA}','A demo'),('${orgB}','B demo');insert into memberships values('${orgA}','${doctorA}','physician',true),('${orgB}','${doctorB}','physician',true),('${orgA}','${reception}','reception',true),('${orgA}','${admin}','admin',true);insert into patients(id,organization_id,full_name,birth_date,created_by) values('${patientA}','${orgA}','Paciente A','1990-01-01','${doctorA}'),('${patientB}','${orgB}','Paciente B','1990-01-01','${doctorB}');insert into patient_history(organization_id,patient_id,kind,description,created_by) values('${orgA}','${patientA}','allergy','Fictícia','${doctorA}');`,
    );
    const as = async (user) => {
      await db.exec(
        `reset role;set role authenticated;select set_config('request.jwt.claim.sub','${user}',false);`,
      );
    };
    await as(doctorA);
    assert.equal((await db.query("select * from patients")).rows.length, 1);
    assert.equal(
      (await db.query("select * from patient_history")).rows.length,
      1,
    );
    assert.equal(
      (
        await db.query(
          `update patients set full_name='Invasão' where id='${patientB}' returning id`,
        )
      ).rows.length,
      0,
    );
    await assert.rejects(
      () =>
        db.exec(
          `insert into patient_history(organization_id,patient_id,kind,description) values('${orgB}','${patientB}','condition','Não permitido')`,
        ),
      /row-level security/,
    );
    await assert.rejects(
      () =>
        db.exec(
          `insert into patient_history(organization_id,patient_id,kind,description) values('${orgA}','${patientB}','condition','Vínculo cruzado')`,
        ),
      /foreign key/,
    );
    await db.exec(
      `insert into encounters(organization_id,patient_id,subjective,objective,assessment,plan,status,finalized_at) values('${orgA}','${patientA}','S','O','A','P','final',now());`,
    );
    await assert.rejects(
      () => db.exec(`update encounters set plan='Alterado'`),
      /immutable/,
    );
    await assert.rejects(
      () =>
        db.exec(
          `insert into encounters(organization_id,patient_id,status,finalized_at) values('${orgA}','${patientA}','final',now())`,
        ),
      /check constraint/,
    );
    await assert.rejects(
      () =>
        db.exec(
          `insert into memberships values('${orgB}','${doctorA}','admin',true)`,
        ),
      /permission denied/,
    );
    await assert.rejects(
      () => db.exec(`update audit_events set action='Ocultar'`),
      /permission denied/,
    );
    await assert.rejects(
      () =>
        db.exec(
          `insert into agent_runs(organization_id,patient_id,encounter_id,context_version) values('${orgA}','${patientA}','${patientA}','1')`,
        ),
      /permission denied/,
    );
    await db.exec(
      `insert into clinical_decisions(organization_id,patient_id,complaint) values('${orgA}','${patientA}','Caso fictício');`,
    );
    await assert.rejects(
      () => db.exec(`update clinical_decisions set status='reviewed'`),
      /check constraint|requires|limitations/,
    );
    await db.exec(
      `update clinical_decisions set history='História',exam='Exame',hypotheses='[{"title":"Hipótese do profissional","support":"Achado","missing":"Dado a obter"}]',decision='Decisão',follow_up='Reavaliar',safety_net='Orientação',limitations='Itens ainda não avaliados',review_acknowledged=true,status='reviewed';`,
    );
    await assert.rejects(
      () => db.exec(`update clinical_decisions set decision='Alterar'`),
      /immutable/,
    );
    await assert.rejects(
      () =>
        db.exec(
          `insert into clinical_decisions(organization_id,patient_id) values('${orgA}','${patientB}')`,
        ),
      /foreign key/,
    );
    await as(reception);
    assert.equal(
      (await db.query("select * from clinical_decisions")).rows.length,
      0,
    );
    assert.equal((await db.query("select * from patients")).rows.length, 1);
    assert.equal(
      (await db.query("select * from patient_history")).rows.length,
      0,
    );
    assert.equal((await db.query("select * from encounters")).rows.length, 0);
    assert.equal(
      (await db.query("select * from clinical_orders")).rows.length,
      0,
    );
    await as(admin);
    assert.equal((await db.query("select * from encounters")).rows.length, 0);
    assert.ok((await db.query("select * from audit_events")).rows.length >= 3);
    await as(doctorB);
    assert.equal(
      (await db.query("select * from clinical_decisions")).rows.length,
      0,
    );
    assert.equal(
      (await db.query("select * from patients")).rows[0].id,
      patientB,
    );
    assert.equal((await db.query("select * from encounters")).rows.length, 0);
    await db.exec("reset role;set role anon;");
    await assert.rejects(
      () => db.query("select * from patients"),
      /permission denied/,
    );
    await db.exec("reset role;");
    const tables = await db.query(
      "select relname,relrowsecurity from pg_class join pg_namespace n on n.oid=relnamespace where n.nspname='public' and relkind='r'",
    );
    assert.equal(tables.rows.length, 14);
    assert.ok(tables.rows.every((t) => t.relrowsecurity));
  } finally {
    await db.close();
  }
});
