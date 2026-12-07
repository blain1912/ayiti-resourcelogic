REVOKE ALL ON public.accounting_module_settings, public.accounting_staff, public.accounting_permission_log,
  public.fiscal_years, public.payroll_periods, public.payroll_period_events FROM anon, PUBLIC;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.accounting_module_settings, public.accounting_staff,
  public.accounting_permission_log, public.fiscal_years, public.payroll_periods, public.payroll_period_events FROM authenticated;