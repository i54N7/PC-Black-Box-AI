import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [schemaPath, enginePath] = process.argv.slice(2);
if (!schemaPath || !enginePath) {
  throw new Error('Usage: node validate-schema.mjs <reference.sql> <pglite dist/index.js>');
}

const schema = await readFile(schemaPath);
const blob = createHash('sha1').update('blob ' + schema.length + '\0').update(schema).digest('hex');
assert.equal(blob, '453335fca0b538631f8d358dab2d5d4005016986', 'Unexpected schema reference');

const { PGlite } = await import(pathToFileURL(resolve(enginePath)).href);
const db = new PGlite();
const [alice, bob] = [
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
];
const incident = '00000000-0000-4000-8000-000000000003';
const invalidIncident = '00000000-0000-4000-8000-000000000004';
const sample = { recorded_at: '2026-01-01T00:00:00Z', cpu: 42, ram: null, gpu: 38 };
const rpc = async (action, data = {}) => (await db.query(
  'SELECT public.bba_memory($1, $2::jsonb) AS result', [action, JSON.stringify(data)],
)).rows[0].result;

async function as(role, uid = '') {
  await db.exec('RESET ROLE');
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [uid]);
  await db.exec('SET ROLE ' + role);
}

try {
  await db.exec(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
      AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;
  `);
  await db.query('INSERT INTO auth.users VALUES ($1), ($2)', [alice, bob]);
  await db.exec(schema.toString('utf8'));
  console.log((await db.query('SHOW server_version')).rows[0].server_version);
  const counts = (await db.query(`
    SELECT
      (SELECT count(*)::int FROM pg_class WHERE relnamespace = 'public'::regnamespace
        AND relkind = 'r' AND relrowsecurity) AS tables,
      (SELECT count(*)::int FROM pg_policies WHERE schemaname = 'public') AS policies,
      (SELECT count(*)::int FROM pg_constraint WHERE connamespace = 'public'::regnamespace
        AND contype <> 'n') AS constraints,
      (SELECT count(*)::int FROM pg_index JOIN pg_class c ON c.oid = indexrelid
        WHERE c.relnamespace = 'public'::regnamespace
          AND NOT EXISTS (SELECT FROM pg_constraint pc WHERE pc.conindid = indexrelid)) AS non_constraint_indexes,
      (SELECT count(*)::int FROM pg_proc WHERE pronamespace = 'public'::regnamespace
        AND proname IN ('bba_memory', 'bba_limit_rows') AND NOT prosecdef) AS invoker_functions,
      (SELECT count(*)::int FROM pg_trigger WHERE NOT tgisinternal
        AND tgname IN ('bba_device_limit', 'bba_incident_limit')) AS application_triggers
  `)).rows[0];
  assert.deepEqual(counts, {
    tables: 6, policies: 18, constraints: 28, non_constraint_indexes: 7,
    invoker_functions: 2, application_triggers: 2,
  });
  const acl = (await db.query(`
    SELECT
      bool_and(NOT has_table_privilege('anon', oid, 'SELECT,INSERT,UPDATE,DELETE')) AS anon_denied,
      has_column_privilege('authenticated', 'public.devices', 'device_name', 'UPDATE') AS can_edit_label,
      has_column_privilege('authenticated', 'public.devices', 'user_id', 'UPDATE') AS can_change_owner
    FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'
  `)).rows[0];
  assert.deepEqual(acl, { anon_denied: true, can_edit_label: true, can_change_owner: false });
  console.log('PASS clean snapshot, catalog counts, RLS and ACL');

  await as('anon');
  await assert.rejects(rpc('list'), { code: '42501' });
  await assert.rejects(db.query('SELECT id FROM public.incidents'), { code: '42501' });
  await as('authenticated');
  await assert.rejects(rpc('list'), { code: '42501' });
  console.log('PASS denied anonymous/table/RPC access and missing user identity');

  await as('authenticated', alice);
  await rpc('settings', { name: 'Fixture A', alerts: true, language: 'en' });
  const device = (await rpc('device_add', { name: 'Fixture desktop', type: 'desktop' })).id;
  assert.equal((await rpc('device_update', { id: device, name: 'Fixture device', type: 'other' })).ok, true);
  const data = { id: incident, device_id: device, scenario: 'normal', language: 'en', samples: [sample] };
  assert.deepEqual(await rpc('save', data), { id: incident, already_saved: false });
  assert.deepEqual(await rpc('save', data), { id: incident, already_saved: true });
  const saved = await rpc('read', { id: incident });
  assert.equal(saved.samples.length, 1);
  assert.equal(saved.samples[0].ram, null);
  assert.equal(saved.report.incident_id, incident);
  assert.equal((await db.query('SELECT count(*)::int n FROM public.reports')).rows[0].n, 1);
  console.log('PASS owner settings, device edit, atomic archive and retry');

  await as('authenticated', bob);
  await rpc('settings', { name: 'Fixture B', alerts: false, language: 'ar' });
  const listing = await rpc('list');
  assert.equal(listing.profile.display_name, 'Fixture B');
  assert.deepEqual(listing.incidents, []);
  assert.deepEqual(listing.devices, []);
  await assert.rejects(rpc('read', { id: incident }), { code: '42501' });
  assert.equal((await rpc('delete', { id: incident })).ok, false);
  assert.equal((await db.query('SELECT id FROM public.incidents')).rows.length, 0);
  assert.equal((await db.query('SELECT id FROM public.reports')).rows.length, 0);
  assert.equal((await db.query('SELECT incident_id FROM public.telemetry')).rows.length, 0);
  const invisibleDeletion = await db.query(
    'DELETE FROM public.reports WHERE incident_id = $1 RETURNING id', [incident],
  );
  assert.deepEqual(invisibleDeletion.rows, []);
  await assert.rejects(db.query(
    'INSERT INTO public.incidents (id, user_id, scenario, source) VALUES ($1, $2, $3, $4)',
    [invalidIncident, alice, 'normal', 'simulation'],
  ), { code: '42501' });
  console.log('PASS cross-account isolation on RPC and table reads');
  console.log('PASS RLS rejects another owner’s direct insert and filters direct delete');

  await as('authenticated', alice);
  assert.equal((await rpc('read', { id: incident })).report.incident_id, incident);
  await assert.rejects(rpc('save', {
    ...data, id: invalidIncident, samples: [sample, { ...sample, cpu: 101 }],
  }), { code: '23514' });
  assert.equal((await rpc('list')).incidents.length, 1);
  assert.equal((await db.query('SELECT count(*)::int n FROM public.telemetry')).rows[0].n, 1);
  assert.equal((await db.query('SELECT count(*)::int n FROM public.reports')).rows[0].n, 1);
  await assert.rejects(rpc('device_delete', { id: device }), { code: '23503' });
  assert.equal((await rpc('delete', { id: incident })).ok, true);
  assert.equal((await rpc('list')).incidents.length, 0);
  assert.equal((await db.query('SELECT incident_id FROM public.telemetry')).rows.length, 0);
  assert.equal((await db.query('SELECT id FROM public.reports')).rows.length, 0);
  assert.equal((await rpc('device_delete', { id: device })).ok, true);
  console.log('PASS invalid sample rollback, linked device protection and cascade delete');

  const archiveGrants = (await db.query(`
    SELECT
      has_table_privilege('authenticated', 'public.incidents', 'INSERT') AS incident_insert,
      has_table_privilege('authenticated', 'public.telemetry', 'INSERT') AS sample_insert,
      has_table_privilege('authenticated', 'public.reports', 'DELETE') AS report_delete
  `)).rows[0];
  assert.deepEqual(archiveGrants, { incident_insert: true, sample_insert: true, report_delete: true });
  console.log('OPEN archive integrity: owner table privileges exist outside RPC; inspect in staging');

  for (let index = 0; index < 20; index++) {
    await rpc('device_add', { name: 'Device fixture ' + index, type: 'desktop' });
  }
  await assert.rejects(rpc('device_add', { name: 'Additional fixture', type: 'desktop' }), { code: '23514' });
  for (let index = 0; index < 10; index++) {
    const id = '00000000-0000-4000-8100-' + String(index).padStart(12, '0');
    await rpc('save', { ...data, id, device_id: null, samples: Array(60).fill(sample) });
  }
  await assert.rejects(rpc('save', { ...data, device_id: null }), { code: '23514' });
  await assert.rejects(rpc('save', { ...data, device_id: null, samples: Array(61).fill(sample) }), { code: '22023' });
  console.log('PASS sequential device, incident and sample quotas');
} finally {
  await db.close();
}
