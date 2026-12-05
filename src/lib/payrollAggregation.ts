/**
 * Règles communes de la masse salariale :
 * - le salaire d'un agent = salaire du poste + salaire de professeur (cumul ou professeur seul) ;
 * - une catégorie est identifiée par son libellé, quelle que soit sa source (poste ou fiche).
 */
export interface PayrollProfileLike {
  position_id?: string | null;
  professor_salary?: number | string | null;
  professor_grade?: string | null;
}

export const getEmployeeSalary = (
  profile: PayrollProfileLike,
  positionSalaries: Map<string, number>,
  gradeSalaries: Map<string, number>,
): number => {
  let salary = 0;
  if (profile.position_id && positionSalaries.has(profile.position_id)) {
    salary += Number(positionSalaries.get(profile.position_id)) || 0;
  }
  const professorSalary =
    Number(profile.professor_salary) ||
    (profile.professor_grade ? Number(gradeSalaries.get(profile.professor_grade)) || 0 : 0);
  return salary + professorSalary;
};

/** Clé de regroupement d'une catégorie : insensible à la casse, aux accents et aux espaces. */
export const categoryKey = (name: string | null | undefined): string =>
  (name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
