# AGENTS

- Payroll totals (masse salariale) use `getEmployeeSalary` and `categoryKey` from `src/lib/payrollAggregation.ts` — why: position salary + professor salary must be counted the same way everywhere, and categories are grouped by label, not by id.
- Tests run with `bunx vitest run --maxWorkers=2 --minWorkers=1`; keep vitest on a major compatible with the installed Vite — why: newer vitest majors fail to start on Vite 5.
- Payroll access is decided by the database functions `can_view_payroll` / `can_manage_payroll` (and `has_accounting_permission` for cheque rights); the UI mirrors them through `resolvePayrollAccess` in `src/lib/accountingAccess.ts` and `useAccountingAccess` — why: the accounting module is enabled per institution in `accounting_module_settings`, and other institutions must keep their previous rule.
- Accounting tables (`accounting_staff`, logs, `fiscal_years`, `payroll_periods`) are written only through their security-definer RPCs, never by direct insert/update — why: grants and period changes must be checked and journaled server-side.
- Test access rules with a migration whose DO block switches to role `authenticated`, sets `request.jwt.claims`, and always ends with RAISE EXCEPTION carrying the results — why: it exercises RLS as real users and rolls everything back.
