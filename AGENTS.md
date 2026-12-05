# AGENTS

- Payroll totals (masse salariale) use `getEmployeeSalary` and `categoryKey` from `src/lib/payrollAggregation.ts` — why: position salary + professor salary must be counted the same way everywhere, and categories are grouped by label, not by id.
- Tests run with `bunx vitest run --maxWorkers=2 --minWorkers=1`; keep vitest on a major compatible with the installed Vite — why: newer vitest majors fail to start on Vite 5.
