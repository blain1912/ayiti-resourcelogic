import { describe, expect, it } from "vitest";
import { resolvePayrollAccess } from "./accountingAccess";

const staff = (reg = false, del = false, active = true) => ({
  is_active: active,
  can_register_cheques: reg,
  can_deliver_cheques: del,
});

describe("habilitations paie ENARTS (module activé)", () => {
  it.each(["directeur_general", "directeur_rh", "admin"])("%s consulte sans modifier", (role) => {
    const a = resolvePayrollAccess({ moduleEnabled: true, roles: [role] });
    expect(a.canView).toBe(true);
    expect(a.canManage).toBe(false);
    expect(a.canAssignPermissions).toBe(false);
  });

  it("le Directeur administratif gère et attribue, sans droit de chèque automatique", () => {
    const a = resolvePayrollAccess({ moduleEnabled: true, roles: ["directeur_administratif"] });
    expect(a.canManage).toBe(true);
    expect(a.canAssignPermissions).toBe(true);
    expect(a.canRegisterCheques).toBe(false);
    expect(a.canDeliverCheques).toBe(false);
  });

  it("un agent désigné n'a aucun droit de chèque automatique", () => {
    const a = resolvePayrollAccess({ moduleEnabled: true, roles: ["employe"], staff: staff() });
    expect(a.canManage).toBe(true);
    expect(a.canRegisterCheques).toBe(false);
    expect(a.canDeliverCheques).toBe(false);
  });

  it("les deux droits sont indépendants", () => {
    const reg = resolvePayrollAccess({ moduleEnabled: true, roles: ["employe"], staff: staff(true, false) });
    expect([reg.canRegisterCheques, reg.canDeliverCheques]).toEqual([true, false]);
    const del = resolvePayrollAccess({ moduleEnabled: true, roles: ["secretaire"], staff: staff(false, true) });
    expect([del.canRegisterCheques, del.canDeliverCheques]).toEqual([false, true]);
  });

  it("un agent révoqué perd tout", () => {
    const a = resolvePayrollAccess({ moduleEnabled: true, roles: ["employe"], staff: staff(true, true, false) });
    expect(a.canView).toBe(false);
    expect(a.canManage).toBe(false);
    expect(a.canDeliverCheques).toBe(false);
  });

  it("un employé non désigné n'a aucun accès", () => {
    const a = resolvePayrollAccess({ moduleEnabled: true, roles: ["employe"] });
    expect(a.canView).toBe(false);
    expect(a.canManage).toBe(false);
  });
});

describe("autres institutions (module non activé)", () => {
  it.each(["directeur_general", "directeur_rh", "admin", "directeur_administratif"])(
    "%s garde la gestion actuelle",
    (role) => {
      const a = resolvePayrollAccess({ moduleEnabled: false, roles: [role] });
      expect(a.canManage).toBe(true);
      expect(a.canAssignPermissions).toBe(false);
    },
  );

  it("une désignation n'y donne aucun droit", () => {
    const a = resolvePayrollAccess({ moduleEnabled: false, roles: ["employe"], staff: staff(true, true) });
    expect(a.canManage).toBe(false);
    expect(a.canDeliverCheques).toBe(false);
  });
});
