-- BBA V22: atomic cloud memory, execute after the six-table migration.
BEGIN;
CREATE OR REPLACE FUNCTION public.bba_limit_rows()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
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
END $$;
REVOKE ALL ON FUNCTION public.bba_limit_rows() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS bba_incident_limit ON public.incidents;
CREATE TRIGGER bba_incident_limit BEFORE INSERT ON public.incidents
FOR EACH ROW EXECUTE FUNCTION public.bba_limit_rows();
DROP TRIGGER IF EXISTS bba_device_limit ON public.devices;
CREATE TRIGGER bba_device_limit BEFORE INSERT ON public.devices
FOR EACH ROW EXECUTE FUNCTION public.bba_limit_rows();
CREATE UNIQUE INDEX IF NOT EXISTS bba_one_report_per_incident ON public.reports(incident_id);

CREATE OR REPLACE FUNCTION public.bba_memory(p_action text, p_data jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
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
END $$;
REVOKE ALL ON FUNCTION public.bba_memory(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bba_memory(text,jsonb) TO authenticated;
COMMIT;
NOTIFY pgrst, 'reload schema';
SELECT p.proname AS function_name, p.prosecdef AS security_definer,
  has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute,
  has_function_privilege('authenticated',p.oid,'EXECUTE') AS user_execute
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.proname='bba_memory';
