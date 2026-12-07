-- ============ 1. Périmètre du module ============
CREATE TABLE public.accounting_module_settings (
  organization_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  enabled_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.accounting_module_settings TO authenticated;
GRANT ALL ON public.accounting_module_settings TO service_role;
ALTER TABLE public.accounting_module_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read accounting module setting" ON public.accounting_module_settings
  FOR SELECT TO authenticated USING (public.user_in_organization(auth.uid(), organization_id));

INSERT INTO public.accounting_module_settings (organization_id, enabled)
VALUES ('9883dcad-2f7b-4fcb-9644-0f35c0fe1141', true);

-- ============ 2. Agents de la Comptabilité ============
CREATE TABLE public.accounting_staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_active boolean NOT NULL DEFAULT true,
  can_register_cheques boolean NOT NULL DEFAULT false,
  can_deliver_cheques boolean NOT NULL DEFAULT false,
  designated_by uuid,
  designated_at timestamptz NOT NULL DEFAULT now(),
  revoked_by uuid,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, profile_id)
);
CREATE INDEX accounting_staff_profile_idx ON public.accounting_staff (profile_id);
GRANT SELECT ON public.accounting_staff TO authenticated;
GRANT ALL ON public.accounting_staff TO service_role;
ALTER TABLE public.accounting_staff ENABLE ROW LEVEL SECURITY;

-- ============ 3. Journal des habilitations (immuable) ============
CREATE TABLE public.accounting_permission_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  actor_user_id uuid NOT NULL,
  actor_profile_id uuid,
  actor_name text,
  beneficiary_profile_id uuid NOT NULL,
  beneficiary_name text,
  permission text NOT NULL CHECK (permission IN ('membre_comptabilite','enregistrement_cheques','remise_cheques')),
  action text NOT NULL CHECK (action IN ('accorde','revoque')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX accounting_permission_log_org_idx ON public.accounting_permission_log (organization_id, created_at DESC);
CREATE INDEX accounting_permission_log_benef_idx ON public.accounting_permission_log (beneficiary_profile_id);
GRANT SELECT ON public.accounting_permission_log TO authenticated;
GRANT SELECT, INSERT ON public.accounting_permission_log TO service_role;
ALTER TABLE public.accounting_permission_log ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.prevent_log_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  RAISE EXCEPTION 'Ce journal est immuable : aucune modification ni suppression.';
END;
$$;
CREATE TRIGGER trg_accounting_permission_log_immutable
  BEFORE UPDATE OR DELETE ON public.accounting_permission_log
  FOR EACH ROW EXECUTE FUNCTION public.prevent_log_mutation();

-- ============ 4. Fonctions de contrôle ============
CREATE OR REPLACE FUNCTION public.accounting_module_enabled(_organization_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.accounting_module_settings
                 WHERE organization_id = _organization_id AND enabled)
$$;

CREATE OR REPLACE FUNCTION public.is_accounting_staff(_user_id uuid, _organization_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.accounting_module_enabled(_organization_id) AND EXISTS (
    SELECT 1 FROM public.accounting_staff s
    JOIN public.profiles p ON p.id = s.profile_id
    WHERE s.organization_id = _organization_id AND s.is_active
      AND p.user_id = _user_id AND p.organization_id = _organization_id)
$$;

CREATE OR REPLACE FUNCTION public.has_accounting_permission(_user_id uuid, _organization_id uuid, _permission text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.accounting_module_enabled(_organization_id) AND EXISTS (
    SELECT 1 FROM public.accounting_staff s
    JOIN public.profiles p ON p.id = s.profile_id
    WHERE s.organization_id = _organization_id AND s.is_active
      AND p.user_id = _user_id AND p.organization_id = _organization_id
      AND CASE _permission
            WHEN 'enregistrement_cheques' THEN s.can_register_cheques
            WHEN 'remise_cheques' THEN s.can_deliver_cheques
            ELSE false END)
$$;

CREATE OR REPLACE FUNCTION public.can_manage_payroll(_user_id uuid, _organization_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT CASE WHEN public.accounting_module_enabled(_organization_id)
    THEN public.has_role(_user_id, 'directeur_administratif'::public.app_role, _organization_id)
         OR public.is_accounting_staff(_user_id, _organization_id)
    ELSE public.has_admin_role(_user_id, _organization_id) END
$$;

CREATE OR REPLACE FUNCTION public.can_view_payroll(_user_id uuid, _organization_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.has_admin_role(_user_id, _organization_id)
      OR public.is_accounting_staff(_user_id, _organization_id)
$$;

CREATE POLICY "Direction and self read accounting staff" ON public.accounting_staff
  FOR SELECT TO authenticated
  USING (public.has_admin_role(auth.uid(), organization_id)
         OR profile_id = public.current_profile_id(auth.uid()));

CREATE POLICY "Direction and beneficiary read permission log" ON public.accounting_permission_log
  FOR SELECT TO authenticated
  USING (public.has_admin_role(auth.uid(), organization_id)
         OR beneficiary_profile_id = public.current_profile_id(auth.uid()));

-- ============ 5. Désignation, attribution, révocation (DA uniquement) ============
CREATE OR REPLACE FUNCTION public.accounting_log_permission(_organization_id uuid, _beneficiary uuid, _permission text, _action text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _actor_profile uuid; _actor_name text; _benef_name text;
BEGIN
  SELECT id, full_name INTO _actor_profile, _actor_name FROM public.profiles WHERE user_id = auth.uid() LIMIT 1;
  SELECT full_name INTO _benef_name FROM public.profiles WHERE id = _beneficiary;
  INSERT INTO public.accounting_permission_log
    (organization_id, actor_user_id, actor_profile_id, actor_name, beneficiary_profile_id, beneficiary_name, permission, action)
  VALUES (_organization_id, auth.uid(), _actor_profile, _actor_name, _beneficiary, _benef_name, _permission, _action);
END;
$$;

CREATE OR REPLACE FUNCTION public.accounting_assert_da(_organization_id uuid)
RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Non authentifié.'; END IF;
  IF NOT public.accounting_module_enabled(_organization_id) THEN
    RAISE EXCEPTION 'Le module Comptabilité n''est pas activé pour cette institution.';
  END IF;
  IF NOT public.has_role(auth.uid(), 'directeur_administratif'::public.app_role, _organization_id) THEN
    RAISE EXCEPTION 'Action réservée au Directeur administratif de cette institution.';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.accounting_designate_staff(_organization_id uuid, _profile_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _row public.accounting_staff%ROWTYPE; _id uuid;
BEGIN
  PERFORM public.accounting_assert_da(_organization_id);
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = _profile_id AND organization_id = _organization_id) THEN
    RAISE EXCEPTION 'Agent introuvable dans cette institution.';
  END IF;
  SELECT * INTO _row FROM public.accounting_staff
   WHERE organization_id = _organization_id AND profile_id = _profile_id FOR UPDATE;
  IF FOUND THEN
    IF _row.is_active THEN RAISE EXCEPTION 'Cet agent est déjà désigné à la Comptabilité.'; END IF;
    UPDATE public.accounting_staff
       SET is_active = true, can_register_cheques = false, can_deliver_cheques = false,
           designated_by = auth.uid(), designated_at = now(), revoked_by = NULL, revoked_at = NULL, updated_at = now()
     WHERE id = _row.id;
    _id := _row.id;
  ELSE
    INSERT INTO public.accounting_staff (organization_id, profile_id, designated_by)
    VALUES (_organization_id, _profile_id, auth.uid()) RETURNING id INTO _id;
  END IF;
  PERFORM public.accounting_log_permission(_organization_id, _profile_id, 'membre_comptabilite', 'accorde');
  RETURN _id;
END;
$$;

CREATE OR REPLACE FUNCTION public.accounting_set_permission(_organization_id uuid, _profile_id uuid, _permission text, _granted boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _row public.accounting_staff%ROWTYPE; _current boolean;
BEGIN
  PERFORM public.accounting_assert_da(_organization_id);
  IF _permission NOT IN ('enregistrement_cheques','remise_cheques') THEN
    RAISE EXCEPTION 'Droit inconnu.';
  END IF;
  SELECT * INTO _row FROM public.accounting_staff
   WHERE organization_id = _organization_id AND profile_id = _profile_id FOR UPDATE;
  IF NOT FOUND OR NOT _row.is_active THEN
    RAISE EXCEPTION 'Cet agent n''est pas désigné à la Comptabilité.';
  END IF;
  _current := CASE _permission WHEN 'enregistrement_cheques' THEN _row.can_register_cheques ELSE _row.can_deliver_cheques END;
  IF _current = _granted THEN RETURN; END IF;
  IF _permission = 'enregistrement_cheques' THEN
    UPDATE public.accounting_staff SET can_register_cheques = _granted, updated_at = now() WHERE id = _row.id;
  ELSE
    UPDATE public.accounting_staff SET can_deliver_cheques = _granted, updated_at = now() WHERE id = _row.id;
  END IF;
  PERFORM public.accounting_log_permission(_organization_id, _profile_id, _permission,
    CASE WHEN _granted THEN 'accorde' ELSE 'revoque' END);
END;
$$;

CREATE OR REPLACE FUNCTION public.accounting_revoke_staff(_organization_id uuid, _profile_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _row public.accounting_staff%ROWTYPE;
BEGIN
  PERFORM public.accounting_assert_da(_organization_id);
  SELECT * INTO _row FROM public.accounting_staff
   WHERE organization_id = _organization_id AND profile_id = _profile_id FOR UPDATE;
  IF NOT FOUND OR NOT _row.is_active THEN
    RAISE EXCEPTION 'Cet agent n''est pas désigné à la Comptabilité.';
  END IF;
  IF _row.can_register_cheques THEN
    PERFORM public.accounting_log_permission(_organization_id, _profile_id, 'enregistrement_cheques', 'revoque');
  END IF;
  IF _row.can_deliver_cheques THEN
    PERFORM public.accounting_log_permission(_organization_id, _profile_id, 'remise_cheques', 'revoque');
  END IF;
  UPDATE public.accounting_staff
     SET is_active = false, can_register_cheques = false, can_deliver_cheques = false,
         revoked_by = auth.uid(), revoked_at = now(), updated_at = now()
   WHERE id = _row.id;
  PERFORM public.accounting_log_permission(_organization_id, _profile_id, 'membre_comptabilite', 'revoque');
END;
$$;

-- ============ 6. Exercices fiscaux et périodes ============
CREATE TABLE public.fiscal_years (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  label text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, start_date),
  CHECK (EXTRACT(MONTH FROM start_date) = 10 AND EXTRACT(DAY FROM start_date) = 1),
  CHECK (end_date = ((start_date + interval '1 year') - interval '1 day')::date)
);
GRANT SELECT ON public.fiscal_years TO authenticated;
GRANT ALL ON public.fiscal_years TO service_role;
ALTER TABLE public.fiscal_years ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Payroll viewers read fiscal years" ON public.fiscal_years
  FOR SELECT TO authenticated USING (public.can_view_payroll(auth.uid(), organization_id));

CREATE TABLE public.payroll_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  fiscal_year_id uuid NOT NULL REFERENCES public.fiscal_years(id) ON DELETE CASCADE,
  period_month date NOT NULL CHECK (EXTRACT(DAY FROM period_month) = 1),
  period_key text NOT NULL,
  payroll_status text NOT NULL DEFAULT 'non_ouverte' CHECK (payroll_status IN ('non_ouverte','ouverte','cloturee')),
  distribution_status text NOT NULL DEFAULT 'non_ouverte' CHECK (distribution_status IN ('non_ouverte','ouverte','cloturee')),
  responsible_profile_id uuid,
  responsible_name text,
  payroll_opened_at timestamptz, payroll_opened_by uuid,
  payroll_closed_at timestamptz, payroll_closed_by uuid,
  distribution_closed_at timestamptz, distribution_closed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, period_month),
  UNIQUE (organization_id, period_key)
);
CREATE INDEX payroll_periods_fiscal_year_idx ON public.payroll_periods (fiscal_year_id);
GRANT SELECT ON public.payroll_periods TO authenticated;
GRANT ALL ON public.payroll_periods TO service_role;
ALTER TABLE public.payroll_periods ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Payroll viewers read periods" ON public.payroll_periods
  FOR SELECT TO authenticated USING (public.can_view_payroll(auth.uid(), organization_id));

CREATE TABLE public.payroll_period_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  period_id uuid NOT NULL,
  period_key text NOT NULL,
  scope text NOT NULL CHECK (scope IN ('paie','distribution')),
  action text NOT NULL CHECK (action IN ('ouverture','cloture','reouverture')),
  actor_user_id uuid NOT NULL,
  actor_name text,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payroll_period_events_org_idx ON public.payroll_period_events (organization_id, created_at DESC);
CREATE INDEX payroll_period_events_period_idx ON public.payroll_period_events (period_id);
GRANT SELECT ON public.payroll_period_events TO authenticated;
GRANT SELECT, INSERT ON public.payroll_period_events TO service_role;
ALTER TABLE public.payroll_period_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Payroll viewers read period events" ON public.payroll_period_events
  FOR SELECT TO authenticated USING (public.can_view_payroll(auth.uid(), organization_id));
CREATE TRIGGER trg_payroll_period_events_immutable
  BEFORE UPDATE OR DELETE ON public.payroll_period_events
  FOR EACH ROW EXECUTE FUNCTION public.prevent_log_mutation();

CREATE OR REPLACE FUNCTION public.payroll_create_fiscal_year(_organization_id uuid, _start_year integer)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _id uuid; _start date; _m date; _i integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Non authentifié.'; END IF;
  IF NOT public.accounting_module_enabled(_organization_id) THEN
    RAISE EXCEPTION 'Le module Comptabilité n''est pas activé pour cette institution.';
  END IF;
  IF NOT public.can_manage_payroll(auth.uid(), _organization_id) THEN
    RAISE EXCEPTION 'Action réservée au Directeur administratif et aux agents de la Comptabilité.';
  END IF;
  IF _start_year IS NULL OR _start_year < 2000 OR _start_year > 2100 THEN
    RAISE EXCEPTION 'Année de début invalide.';
  END IF;
  _start := make_date(_start_year, 10, 1);
  IF EXISTS (SELECT 1 FROM public.fiscal_years WHERE organization_id = _organization_id AND start_date = _start) THEN
    RAISE EXCEPTION 'Cet exercice fiscal existe déjà.';
  END IF;
  INSERT INTO public.fiscal_years (organization_id, label, start_date, end_date, created_by)
  VALUES (_organization_id, _start_year::text || '-' || (_start_year + 1)::text, _start,
          ((_start + interval '1 year') - interval '1 day')::date, auth.uid())
  RETURNING id INTO _id;
  FOR _i IN 0..11 LOOP
    _m := (_start + make_interval(months => _i))::date;
    INSERT INTO public.payroll_periods (organization_id, fiscal_year_id, period_month, period_key)
    VALUES (_organization_id, _id, _m, to_char(_m, 'YYYY-MM'));
  END LOOP;
  RETURN _id;
END;
$$;

CREATE OR REPLACE FUNCTION public.payroll_period_transition(_period_id uuid, _scope text, _action text, _reason text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _p public.payroll_periods%ROWTYPE; _actor_profile uuid; _actor_name text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Non authentifié.'; END IF;
  SELECT * INTO _p FROM public.payroll_periods WHERE id = _period_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Période introuvable.'; END IF;
  IF NOT public.accounting_module_enabled(_p.organization_id)
     OR NOT public.can_manage_payroll(auth.uid(), _p.organization_id) THEN
    RAISE EXCEPTION 'Action réservée au Directeur administratif et aux agents de la Comptabilité.';
  END IF;
  SELECT id, full_name INTO _actor_profile, _actor_name FROM public.profiles WHERE user_id = auth.uid() LIMIT 1;

  IF _scope = 'paie' AND _action = 'ouverture' THEN
    IF _p.payroll_status <> 'non_ouverte' THEN RAISE EXCEPTION 'Cette période de paie a déjà été ouverte.'; END IF;
    UPDATE public.payroll_periods SET payroll_status = 'ouverte', distribution_status = 'ouverte',
      payroll_opened_at = now(), payroll_opened_by = auth.uid(),
      responsible_profile_id = _actor_profile, responsible_name = _actor_name, updated_at = now()
    WHERE id = _period_id;
  ELSIF _scope = 'paie' AND _action = 'cloture' THEN
    IF _p.payroll_status <> 'ouverte' THEN RAISE EXCEPTION 'Seule une période de paie ouverte peut être clôturée.'; END IF;
    UPDATE public.payroll_periods SET payroll_status = 'cloturee',
      payroll_closed_at = now(), payroll_closed_by = auth.uid(), updated_at = now()
    WHERE id = _period_id;
  ELSIF _scope = 'distribution' AND _action = 'cloture' THEN
    IF _p.payroll_status <> 'cloturee' THEN RAISE EXCEPTION 'La paie doit être clôturée avant la distribution.'; END IF;
    IF _p.distribution_status <> 'ouverte' THEN RAISE EXCEPTION 'La distribution n''est pas ouverte.'; END IF;
    UPDATE public.payroll_periods SET distribution_status = 'cloturee',
      distribution_closed_at = now(), distribution_closed_by = auth.uid(), updated_at = now()
    WHERE id = _period_id;
  ELSIF _action = 'reouverture' AND _scope IN ('paie','distribution') THEN
    IF NOT public.has_role(auth.uid(), 'directeur_administratif'::public.app_role, _p.organization_id) THEN
      RAISE EXCEPTION 'La réouverture est réservée au Directeur administratif.';
    END IF;
    IF _reason IS NULL OR btrim(_reason) = '' THEN RAISE EXCEPTION 'Le motif de réouverture est obligatoire.'; END IF;
    IF _scope = 'paie' THEN
      IF _p.payroll_status <> 'cloturee' THEN RAISE EXCEPTION 'Cette période de paie n''est pas clôturée.'; END IF;
      UPDATE public.payroll_periods SET payroll_status = 'ouverte', distribution_status = 'ouverte',
        payroll_closed_at = NULL, payroll_closed_by = NULL,
        distribution_closed_at = NULL, distribution_closed_by = NULL, updated_at = now()
      WHERE id = _period_id;
    ELSE
      IF _p.distribution_status <> 'cloturee' THEN RAISE EXCEPTION 'La distribution n''est pas clôturée.'; END IF;
      UPDATE public.payroll_periods SET distribution_status = 'ouverte',
        distribution_closed_at = NULL, distribution_closed_by = NULL, updated_at = now()
      WHERE id = _period_id;
    END IF;
  ELSE
    RAISE EXCEPTION 'Opération inconnue.';
  END IF;

  INSERT INTO public.payroll_period_events (organization_id, period_id, period_key, scope, action, actor_user_id, actor_name, reason)
  VALUES (_p.organization_id, _period_id, _p.period_key, _scope, _action, auth.uid(), _actor_name, NULLIF(btrim(COALESCE(_reason, '')), ''));
END;
$$;

-- ============ 7. Verrou de période sur les lignes de paie ============
CREATE OR REPLACE FUNCTION public.enforce_payroll_period_lock()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _pay_cols text[] := ARRAY['status','payment_date','payment_method','payment_reference','confirmed_by','notes','updated_at'];
  _per record;
  _data_change boolean;
  _pay_change boolean;
  _org uuid; _key text;
BEGIN
  IF TG_OP = 'INSERT' THEN _org := NEW.organization_id; _key := NEW.period;
  ELSE _org := OLD.organization_id; _key := OLD.period; END IF;

  IF TG_OP = 'UPDATE' THEN
    _data_change := (to_jsonb(NEW) - _pay_cols) IS DISTINCT FROM (to_jsonb(OLD) - _pay_cols);
    _pay_change := (to_jsonb(NEW) - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'updated_at') AND NOT _data_change
                   OR (NEW.status IS DISTINCT FROM OLD.status OR NEW.payment_date IS DISTINCT FROM OLD.payment_date
                       OR NEW.payment_method IS DISTINCT FROM OLD.payment_method
                       OR NEW.payment_reference IS DISTINCT FROM OLD.payment_reference
                       OR NEW.confirmed_by IS DISTINCT FROM OLD.confirmed_by);
  ELSE
    _data_change := true; _pay_change := false;
  END IF;

  SELECT payroll_status, distribution_status INTO _per FROM public.payroll_periods
   WHERE organization_id = _org AND period_key = _key;
  IF FOUND THEN
    IF _data_change AND _per.payroll_status <> 'ouverte' THEN
      RAISE EXCEPTION 'La période de paie % n''est pas ouverte : les lignes ne peuvent pas être modifiées.', _key;
    END IF;
    IF _pay_change AND _per.distribution_status <> 'ouverte' THEN
      RAISE EXCEPTION 'La distribution de la période % n''est pas ouverte : le suivi des paiements est verrouillé.', _key;
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.period IS DISTINCT FROM OLD.period THEN
    SELECT payroll_status, distribution_status INTO _per FROM public.payroll_periods
     WHERE organization_id = NEW.organization_id AND period_key = NEW.period;
    IF FOUND AND _per.payroll_status <> 'ouverte' THEN
      RAISE EXCEPTION 'La période de paie % n''est pas ouverte : les lignes ne peuvent pas être modifiées.', NEW.period;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_payroll_payments_period_lock
  BEFORE INSERT OR UPDATE OR DELETE ON public.payroll_payments
  FOR EACH ROW EXECUTE FUNCTION public.enforce_payroll_period_lock();

-- ============ 8. Droits d'exécution ============
REVOKE EXECUTE ON FUNCTION
  public.accounting_module_enabled(uuid), public.is_accounting_staff(uuid, uuid),
  public.has_accounting_permission(uuid, uuid, text), public.can_manage_payroll(uuid, uuid),
  public.can_view_payroll(uuid, uuid), public.accounting_assert_da(uuid),
  public.accounting_designate_staff(uuid, uuid), public.accounting_set_permission(uuid, uuid, text, boolean),
  public.accounting_revoke_staff(uuid, uuid), public.payroll_create_fiscal_year(uuid, integer),
  public.payroll_period_transition(uuid, text, text, text),
  public.accounting_log_permission(uuid, uuid, text, text),
  public.enforce_payroll_period_lock(), public.prevent_log_mutation()
FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.accounting_log_permission(uuid, uuid, text, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION
  public.accounting_module_enabled(uuid), public.is_accounting_staff(uuid, uuid),
  public.has_accounting_permission(uuid, uuid, text), public.can_manage_payroll(uuid, uuid),
  public.can_view_payroll(uuid, uuid), public.accounting_assert_da(uuid),
  public.accounting_designate_staff(uuid, uuid), public.accounting_set_permission(uuid, uuid, text, boolean),
  public.accounting_revoke_staff(uuid, uuid), public.payroll_create_fiscal_year(uuid, integer),
  public.payroll_period_transition(uuid, text, text, text)
TO authenticated, service_role;

-- ============ 9. Règles d'accès de la paie ============
DROP POLICY "HR can manage payroll payments" ON public.payroll_payments;
CREATE POLICY "Payroll viewers read payroll payments" ON public.payroll_payments
  FOR SELECT TO authenticated USING (public.can_view_payroll(auth.uid(), organization_id));
CREATE POLICY "Payroll managers insert payroll payments" ON public.payroll_payments
  FOR INSERT TO authenticated WITH CHECK (public.can_manage_payroll(auth.uid(), organization_id));
CREATE POLICY "Payroll managers update payroll payments" ON public.payroll_payments
  FOR UPDATE TO authenticated USING (public.can_manage_payroll(auth.uid(), organization_id))
  WITH CHECK (public.can_manage_payroll(auth.uid(), organization_id));
CREATE POLICY "Payroll managers delete payroll payments" ON public.payroll_payments
  FOR DELETE TO authenticated USING (public.can_manage_payroll(auth.uid(), organization_id));

DROP POLICY "HR can manage emargement documents" ON public.emargement_documents;
CREATE POLICY "Payroll viewers read emargement documents" ON public.emargement_documents
  FOR SELECT TO authenticated USING (public.can_view_payroll(auth.uid(), organization_id));
CREATE POLICY "Payroll managers insert emargement documents" ON public.emargement_documents
  FOR INSERT TO authenticated WITH CHECK (public.can_manage_payroll(auth.uid(), organization_id));
CREATE POLICY "Payroll managers update emargement documents" ON public.emargement_documents
  FOR UPDATE TO authenticated USING (public.can_manage_payroll(auth.uid(), organization_id))
  WITH CHECK (public.can_manage_payroll(auth.uid(), organization_id));
CREATE POLICY "Payroll managers delete emargement documents" ON public.emargement_documents
  FOR DELETE TO authenticated USING (public.can_manage_payroll(auth.uid(), organization_id));

DROP POLICY "HR can view emargement documents in their org" ON storage.objects;
DROP POLICY "HR can upload emargement documents in their org" ON storage.objects;
DROP POLICY "HR can delete emargement documents in their org" ON storage.objects;
CREATE POLICY "Payroll viewers read emargement files" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'emargement-documents' AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
         AND public.can_view_payroll(auth.uid(), ((storage.foldername(name))[1])::uuid));
CREATE POLICY "Payroll managers upload emargement files" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'emargement-documents' AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
         AND public.can_manage_payroll(auth.uid(), ((storage.foldername(name))[1])::uuid));
CREATE POLICY "Payroll managers delete emargement files" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'emargement-documents' AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
         AND public.can_manage_payroll(auth.uid(), ((storage.foldername(name))[1])::uuid));