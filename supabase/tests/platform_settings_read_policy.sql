-- Read-only regression test: evaluate the live read-policy predicate
-- against public legal information and a hypothetical private setting.
WITH policy AS (
  SELECT qual, roles
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'platform_settings'
    AND policyname = 'Authenticated users can view platform settings'
    AND cmd = 'SELECT'
), evaluated AS (
  SELECT roles, query_to_xml(
    format(
      'SELECT setting_key FROM (VALUES (''ownership_info''), (''private_configuration'')) AS platform_settings(setting_key) WHERE %s',
      qual
    ), false, false, ''
  ) AS result
  FROM policy
)
SELECT
  (SELECT count(*) = 1 FROM policy) AS policy_exists,
  COALESCE((SELECT roles = ARRAY['authenticated']::name[] FROM evaluated), false) AS authenticated_only,
  COALESCE((SELECT cardinality(xpath('/table/row[setting_key="ownership_info"]', result)) = 1 FROM evaluated), false) AS legal_information_readable,
  COALESCE((SELECT cardinality(xpath('/table/row[setting_key="private_configuration"]', result)) = 0 FROM evaluated), false) AS private_settings_excluded;