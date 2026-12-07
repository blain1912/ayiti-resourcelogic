// Habilitations du module Comptabilité / paie (Phase 1).
// Le serveur applique les mêmes règles (fonctions can_view_payroll, can_manage_payroll,
// has_accounting_permission) ; ce module ne sert qu'à l'affichage.

export const DIRECTION_ROLES = ["admin", "directeur_general", "directeur_administratif", "directeur_rh"];

export interface AccountingStaffState {
  is_active: boolean;
  can_register_cheques: boolean;
  can_deliver_cheques: boolean;
}

export interface PayrollAccess {
  moduleEnabled: boolean;
  isDA: boolean;
  isStaff: boolean;
  canView: boolean;
  canManage: boolean;
  canAssignPermissions: boolean;
  canRegisterCheques: boolean;
  canDeliverCheques: boolean;
}

export const resolvePayrollAccess = (input: {
  moduleEnabled: boolean;
  roles: string[];
  staff?: AccountingStaffState | null;
}): PayrollAccess => {
  const { moduleEnabled, roles } = input;
  const isDirection = roles.some((r) => DIRECTION_ROLES.includes(r));
  const isDA = roles.includes("directeur_administratif");
  const isStaff = moduleEnabled && !!input.staff?.is_active;
  return {
    moduleEnabled,
    isDA,
    isStaff,
    canView: isDirection || isStaff,
    // Institution sans le nouveau module : règle historique inchangée.
    canManage: moduleEnabled ? isDA || isStaff : isDirection,
    canAssignPermissions: moduleEnabled && isDA,
    canRegisterCheques: isStaff && !!input.staff?.can_register_cheques,
    canDeliverCheques: isStaff && !!input.staff?.can_deliver_cheques,
  };
};

export const PERMISSION_LABELS: Record<string, string> = {
  membre_comptabilite: "Agent de la Comptabilité",
  enregistrement_cheques: "Enregistrement des chèques",
  remise_cheques: "Remise des chèques",
};

export const PAYROLL_STATUS_LABELS: Record<string, string> = {
  non_ouverte: "Non ouverte",
  ouverte: "Ouverte",
  cloturee: "Clôturée",
};
