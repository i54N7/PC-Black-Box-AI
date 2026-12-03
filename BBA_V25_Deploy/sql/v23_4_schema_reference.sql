-- BBA V23.4: catalog-derived schema-only reference, 2026-12-03.
-- Read from the live PostgreSQL catalogs; no user records or credentials.
-- Current final schema, NOT the historical pre-V22 migration.
-- For a disposable, clean Supabase database with auth.users/auth.uid() and standard roles.
-- Do not apply to production. Do not automatically replay v22_cloud_memory.sql after this snapshot.
-- Codex: derive migration history and test clean install, upgrade, ACLs, RLS and quotas in isolation.
-- Supabase-managed auth/storage schema and platform event triggers are intentionally excluded.
-- The observed service_role ACL is preserved; application never uses that role.
-- Not yet executed against a fresh staging database. Review the generated DDL first.

BEGIN;
SET LOCAL search_path = public, pg_catalog;

CREATE TABLE public."profiles" (
  "id" uuid NOT NULL,
  "display_name" text DEFAULT ''::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public."preferences" (
  "user_id" uuid NOT NULL,
  "language" text DEFAULT 'ar'::text NOT NULL,
  "alerts_enabled" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public."devices" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid DEFAULT auth.uid() NOT NULL,
  "device_name" text NOT NULL,
  "device_type" text DEFAULT 'desktop'::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public."incidents" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid DEFAULT auth.uid() NOT NULL,
  "scenario" text NOT NULL,
  "source" text DEFAULT 'simulation'::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "device_id" uuid
);

CREATE TABLE public."telemetry" (
  "incident_id" uuid NOT NULL,
  "user_id" uuid DEFAULT auth.uid() NOT NULL,
  "sample_index" integer NOT NULL,
  "recorded_at" timestamp with time zone NOT NULL,
  "cpu" real,
  "ram" real,
  "gpu" real
);

CREATE TABLE public."reports" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid DEFAULT auth.uid() NOT NULL,
  "incident_id" uuid NOT NULL,
  "language" text DEFAULT 'ar'::text NOT NULL,
  "title" text NOT NULL,
  "content" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE public."devices" ADD CONSTRAINT "devices_device_name_check" CHECK (((char_length(device_name) >= 1) AND (char_length(device_name) <= 80)));
ALTER TABLE public."devices" ADD CONSTRAINT "devices_device_type_check" CHECK ((device_type = ANY (ARRAY['desktop'::text, 'laptop'::text, 'other'::text])));
ALTER TABLE public."devices" ADD CONSTRAINT "devices_id_user_id_key" UNIQUE (id, user_id);
ALTER TABLE public."devices" ADD CONSTRAINT "devices_pkey" PRIMARY KEY (id);
ALTER TABLE public."incidents" ADD CONSTRAINT "incidents_id_user_id_key" UNIQUE (id, user_id);
ALTER TABLE public."incidents" ADD CONSTRAINT "incidents_pkey" PRIMARY KEY (id);
ALTER TABLE public."incidents" ADD CONSTRAINT "incidents_scenario_check" CHECK ((scenario = ANY (ARRAY['normal'::text, 'cpu'::text, 'ram'::text, 'unknown'::text, 'recorded'::text])));
ALTER TABLE public."incidents" ADD CONSTRAINT "incidents_source_check" CHECK ((source = 'simulation'::text));
ALTER TABLE public."preferences" ADD CONSTRAINT "preferences_language_check" CHECK ((language = ANY (ARRAY['ar'::text, 'en'::text])));
ALTER TABLE public."preferences" ADD CONSTRAINT "preferences_pkey" PRIMARY KEY (user_id);
ALTER TABLE public."profiles" ADD CONSTRAINT "profiles_display_name_check" CHECK ((char_length(display_name) <= 80));
ALTER TABLE public."profiles" ADD CONSTRAINT "profiles_pkey" PRIMARY KEY (id);
ALTER TABLE public."reports" ADD CONSTRAINT "reports_content_check" CHECK (((char_length(content) >= 1) AND (char_length(content) <= 12000)));
ALTER TABLE public."reports" ADD CONSTRAINT "reports_language_check" CHECK ((language = ANY (ARRAY['ar'::text, 'en'::text])));
ALTER TABLE public."reports" ADD CONSTRAINT "reports_pkey" PRIMARY KEY (id);
ALTER TABLE public."reports" ADD CONSTRAINT "reports_title_check" CHECK (((char_length(title) >= 1) AND (char_length(title) <= 150)));
ALTER TABLE public."telemetry" ADD CONSTRAINT "telemetry_cpu_check" CHECK (((cpu >= (0)::double precision) AND (cpu <= (100)::double precision)));
ALTER TABLE public."telemetry" ADD CONSTRAINT "telemetry_gpu_check" CHECK (((gpu >= (0)::double precision) AND (gpu <= (100)::double precision)));
ALTER TABLE public."telemetry" ADD CONSTRAINT "telemetry_pkey" PRIMARY KEY (incident_id, sample_index);
ALTER TABLE public."telemetry" ADD CONSTRAINT "telemetry_ram_check" CHECK (((ram >= (0)::double precision) AND (ram <= (100)::double precision)));
ALTER TABLE public."telemetry" ADD CONSTRAINT "telemetry_sample_index_check" CHECK (((sample_index >= 0) AND (sample_index <= 59)));
ALTER TABLE public."devices" ADD CONSTRAINT "devices_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."incidents" ADD CONSTRAINT "incidents_device_owner_fk" FOREIGN KEY (device_id, user_id) REFERENCES devices(id, user_id);
ALTER TABLE public."incidents" ADD CONSTRAINT "incidents_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."preferences" ADD CONSTRAINT "preferences_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."profiles" ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public."reports" ADD CONSTRAINT "reports_incident_id_user_id_fkey" FOREIGN KEY (incident_id, user_id) REFERENCES incidents(id, user_id) ON DELETE CASCADE;
ALTER TABLE public."telemetry" ADD CONSTRAINT "telemetry_incident_id_user_id_fkey" FOREIGN KEY (incident_id, user_id) REFERENCES incidents(id, user_id) ON DELETE CASCADE;

CREATE INDEX devices_user_idx ON public.devices USING btree (user_id);
CREATE INDEX incidents_user_idx ON public.incidents USING btree (user_id, created_at DESC);
CREATE INDEX incidents_device_idx ON public.incidents USING btree (device_id, user_id);
CREATE INDEX telemetry_user_idx ON public.telemetry USING btree (user_id);
CREATE INDEX reports_user_idx ON public.reports USING btree (user_id, created_at DESC);
CREATE INDEX reports_incident_idx ON public.reports USING btree (incident_id, user_id);
CREATE UNIQUE INDEX bba_one_report_per_incident ON public.reports USING btree (incident_id);

ALTER TABLE public."profiles" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."profiles" FROM PUBLIC, anon, authenticated, service_role;
GRANT INSERT, SELECT, UPDATE ON TABLE public."profiles" TO authenticated;
GRANT REFERENCES, TRIGGER, TRUNCATE ON TABLE public."profiles" TO service_role;

ALTER TABLE public."preferences" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."preferences" FROM PUBLIC, anon, authenticated, service_role;
GRANT INSERT, SELECT, UPDATE ON TABLE public."preferences" TO authenticated;
GRANT REFERENCES, TRIGGER, TRUNCATE ON TABLE public."preferences" TO service_role;

ALTER TABLE public."devices" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."devices" FROM PUBLIC, anon, authenticated, service_role;
GRANT DELETE, INSERT, SELECT ON TABLE public."devices" TO authenticated;
GRANT REFERENCES, TRIGGER, TRUNCATE ON TABLE public."devices" TO service_role;

ALTER TABLE public."incidents" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."incidents" FROM PUBLIC, anon, authenticated, service_role;
GRANT DELETE, INSERT, SELECT ON TABLE public."incidents" TO authenticated;
GRANT REFERENCES, TRIGGER, TRUNCATE ON TABLE public."incidents" TO service_role;

ALTER TABLE public."telemetry" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."telemetry" FROM PUBLIC, anon, authenticated, service_role;
GRANT INSERT, SELECT ON TABLE public."telemetry" TO authenticated;
GRANT REFERENCES, TRIGGER, TRUNCATE ON TABLE public."telemetry" TO service_role;

ALTER TABLE public."reports" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public."reports" FROM PUBLIC, anon, authenticated, service_role;
GRANT DELETE, INSERT, SELECT ON TABLE public."reports" TO authenticated;
GRANT REFERENCES, TRIGGER, TRUNCATE ON TABLE public."reports" TO service_role;
GRANT UPDATE (device_name, device_type) ON TABLE public.devices TO authenticated;
CREATE POLICY "bba_delete_own" ON public."devices" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "bba_insert_own" ON public."devices" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "bba_select_own" ON public."devices" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "bba_update_own" ON public."devices" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((( SELECT auth.uid() AS uid) = user_id)) WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "bba_delete_own" ON public."incidents" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "bba_insert_own" ON public."incidents" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "bba_select_own" ON public."incidents" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "preferences_insert_own" ON public."preferences" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "preferences_select_own" ON public."preferences" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "preferences_update_own" ON public."preferences" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((( SELECT auth.uid() AS uid) = user_id)) WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "profiles_insert_own" ON public."profiles" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((( SELECT auth.uid() AS uid) = id));
CREATE POLICY "profiles_select_own" ON public."profiles" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT auth.uid() AS uid) = id));
CREATE POLICY "profiles_update_own" ON public."profiles" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((( SELECT auth.uid() AS uid) = id)) WITH CHECK ((( SELECT auth.uid() AS uid) = id));
CREATE POLICY "bba_delete_own" ON public."reports" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "bba_insert_own" ON public."reports" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "bba_select_own" ON public."reports" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "bba_insert_own" ON public."telemetry" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY "bba_select_own" ON public."telemetry" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT auth.uid() AS uid) = user_id));

CREATE OR REPLACE FUNCTION public.bba_limit_rows()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE n bigint;
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(NEW.user_id::text || TG_TABLE_NAME, 0));
  IF TG_TABLE_NAME = 'incidents' THEN
    SELECT count(*) INTO n FROM public.incidents WHERE user_id = NEW.user_id;
    IF n >= 10 THEN RAISE EXCEPTION 'Incident limit (10)' USING ERRCODE='23514'; END IF;
  ELSIF TG_TABLE_NAME = 'devices' THEN
    SELECT count(*) INTO n FROM public.devices WHERE user_id = NEW.user_id;
    IF n >= 20 THEN RAISE EXCEPTION 'Device limit (20)' USING ERRCODE='23514'; END IF;
  END IF;
  RETURN NEW;
END $function$;
REVOKE ALL PRIVILEGES ON FUNCTION public.bba_limit_rows() FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.bba_memory(p_action text, p_data jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  uid uuid := auth.uid();
  iid uuid;
  did uuid;
  sc text;
  lang text;
  rows jsonb;
  n integer;
  result jsonb;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  IF p_data IS NULL OR jsonb_typeof(p_data) <> 'object' OR octet_length(p_data::text)>24000 THEN
    RAISE EXCEPTION 'Invalid data' USING ERRCODE='22023';
  END IF;
  CASE p_action
    WHEN 'list' THEN
      RETURN jsonb_build_object(
        'profile', (SELECT to_jsonb(p) FROM public.profiles p WHERE p.id=uid),
        'preferences', (SELECT to_jsonb(p) FROM public.preferences p WHERE p.user_id=uid),
        'devices', COALESCE((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.created_at DESC) FROM public.devices d WHERE d.user_id=uid),'[]'::jsonb),
        'incidents', COALESCE((SELECT jsonb_agg(to_jsonb(i) ORDER BY i.created_at DESC) FROM public.incidents i WHERE i.user_id=uid),'[]'::jsonb)
      );
    WHEN 'settings' THEN
      lang := p_data->>'language';
      IF lang IS NULL OR lang NOT IN ('ar','en') OR jsonb_typeof(p_data->'alerts') IS DISTINCT FROM 'boolean' OR
         p_data->>'name' IS NULL OR char_length(p_data->>'name')>80 THEN
        RAISE EXCEPTION 'Invalid settings' USING ERRCODE='22023';
      END IF;
      INSERT INTO public.profiles(id,display_name) VALUES(uid,p_data->>'name')
        ON CONFLICT(id) DO UPDATE SET display_name=EXCLUDED.display_name;
      INSERT INTO public.preferences(user_id,language,alerts_enabled) VALUES(uid,lang,(p_data->>'alerts')::boolean)
        ON CONFLICT(user_id) DO UPDATE SET language=EXCLUDED.language,alerts_enabled=EXCLUDED.alerts_enabled;
      RETURN jsonb_build_object('ok',true);
    WHEN 'device_add' THEN
      INSERT INTO public.devices(user_id,device_name,device_type)
        VALUES(uid,p_data->>'name',p_data->>'type') RETURNING id INTO did;
      RETURN jsonb_build_object('id',did);
    WHEN 'device_delete' THEN
      DELETE FROM public.devices WHERE id=(p_data->>'id')::uuid AND user_id=uid;
      RETURN jsonb_build_object('ok',FOUND);
    WHEN 'device_update' THEN
      UPDATE public.devices SET device_name=p_data->>'name',device_type=p_data->>'type'
       WHERE id=(p_data->>'id')::uuid AND user_id=uid;
      RETURN jsonb_build_object('ok',FOUND);
    WHEN 'save' THEN
      iid := (p_data->>'id')::uuid;
      did := NULLIF(p_data->>'device_id','')::uuid;
      sc := p_data->>'scenario';
      lang := p_data->>'language';
      rows := p_data->'samples';
      IF iid IS NULL OR sc IS NULL OR sc NOT IN ('normal','cpu','ram','unknown','recorded') OR lang IS NULL OR lang NOT IN ('ar','en') OR
         jsonb_typeof(rows) IS DISTINCT FROM 'array' THEN
         RAISE EXCEPTION 'Invalid incident' USING ERRCODE='22023';
      END IF;
      n := jsonb_array_length(rows);
      IF n NOT BETWEEN 1 AND 60 THEN RAISE EXCEPTION 'Invalid sample count' USING ERRCODE='22023'; END IF;
      PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text || 'incidents',0));
      IF EXISTS(SELECT 1 FROM public.incidents WHERE id=iid AND user_id=uid) THEN
        RETURN jsonb_build_object('id',iid,'already_saved',true);
      END IF;
      IF did IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.devices WHERE id=did AND user_id=uid) THEN
        RAISE EXCEPTION 'Invalid device' USING ERRCODE='42501';
      END IF;
      INSERT INTO public.incidents(id,user_id,scenario,source,device_id) VALUES(iid,uid,sc,'simulation',did);
      INSERT INTO public.telemetry(incident_id,user_id,sample_index,recorded_at,cpu,ram,gpu)
        SELECT iid,uid,(ord-1)::integer,(s->>'recorded_at')::timestamptz,(s->>'cpu')::real,(s->>'ram')::real,(s->>'gpu')::real
        FROM jsonb_array_elements(rows) WITH ORDINALITY AS x(s,ord);
      INSERT INTO public.reports(user_id,incident_id,language,title,content)
        SELECT uid,iid,lang,
          CASE WHEN lang='ar' THEN 'تقرير الصندوق الأسود — محاكاة' ELSE 'Black Box Report — Simulation' END,
          (CASE WHEN lang='ar' THEN 'قراءات محاكاة فقط، لا تثبت سبب العطل.' ELSE 'Simulated readings only; not proof of a root cause.' END)
          || E'\nScenario: '||sc||E'\nSamples: '||count(*)::text
          || E'\nPeak CPU / RAM / GPU (%): '||coalesce(max(cpu)::text,'N/A')||' / '||coalesce(max(ram)::text,'N/A')||' / '||coalesce(max(gpu)::text,'N/A')
        FROM public.telemetry WHERE incident_id=iid AND user_id=uid;
      RETURN jsonb_build_object('id',iid,'already_saved',false);
    WHEN 'read' THEN
      iid := (p_data->>'id')::uuid;
      SELECT jsonb_build_object('incident',to_jsonb(i),
        'samples',COALESCE((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.sample_index) FROM public.telemetry t WHERE t.incident_id=iid AND t.user_id=uid),'[]'::jsonb),
        'report',(SELECT to_jsonb(r) FROM public.reports r WHERE r.incident_id=iid AND r.user_id=uid))
      INTO result FROM public.incidents i WHERE i.id=iid AND i.user_id=uid;
      IF result IS NULL THEN RAISE EXCEPTION 'Incident unavailable' USING ERRCODE='42501'; END IF;
      RETURN result;
    WHEN 'delete' THEN
      DELETE FROM public.incidents WHERE id=(p_data->>'id')::uuid AND user_id=uid;
      RETURN jsonb_build_object('ok',FOUND);
    ELSE RAISE EXCEPTION 'Invalid action' USING ERRCODE='22023';
  END CASE;
END $function$;
REVOKE ALL PRIVILEGES ON FUNCTION public.bba_memory(text, jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.bba_memory(text, jsonb) TO authenticated;

CREATE TRIGGER bba_device_limit BEFORE INSERT ON public.devices FOR EACH ROW EXECUTE FUNCTION public.bba_limit_rows();
CREATE TRIGGER bba_incident_limit BEFORE INSERT ON public.incidents FOR EACH ROW EXECUTE FUNCTION public.bba_limit_rows();
COMMIT;
