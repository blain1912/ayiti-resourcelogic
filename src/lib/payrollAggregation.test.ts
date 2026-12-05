import { describe, expect, it } from "vitest";
import { categoryKey, getEmployeeSalary } from "./payrollAggregation";

const positions = new Map([["dir", 86400]]);
const grades = new Map([["titulaire", 45700]]);

describe("masse salariale", () => {
  it("compte le salaire de professeur d'un agent sans poste", () => {
    expect(getEmployeeSalary({ professor_salary: 55000 }, positions, grades)).toBe(55000);
  });

  it("additionne poste et salaire de professeur en cas de double emploi", () => {
    expect(getEmployeeSalary({ position_id: "dir", professor_salary: 45700 }, positions, grades)).toBe(132100);
  });

  it("regroupe une même catégorie quelle que soit son écriture", () => {
    expect(categoryKey("Personnel enseignant ")).toBe(categoryKey("PERSONNEL ENSEIGNANT"));
    expect(categoryKey("PERSONNEL ENSEIGNANT")).not.toBe(categoryKey("PERSONNEL DE SOUTIEN"));
  });
});
