import { describe, expect, it } from "vitest";
import { canAssignModuleRoles, moduleAccess } from "./module-access";
import { STAFF_ROLES, WRITE_ROLES } from "./rm/format";

describe("module access", () => {
  it("only superadmin can assign module roles", () => {
    expect(canAssignModuleRoles(["super_admin"])).toBe(true);
    for (const role of ["admin", "rm_manager", "head_treasurer", "assistant_treasurer", "auditor"]) {
      expect(canAssignModuleRoles([role])).toBe(false);
    }
  });
  it("treasurers have Treasury access without Resource Mobilization access", () => {
    for (const role of ["head_treasurer", "assistant_treasurer", "auditor"]) {
      expect(moduleAccess([role])).toEqual({ treasury: true, resource: false, superadmin: false, panel: true });
    }
  });
  it("RM managers have Resource Mobilization access without Treasury access", () => {
    expect(moduleAccess(["rm_manager"])).toEqual({ treasury: false, resource: true, superadmin: false, panel: true });
  });
  it("superadmin can access both modules and Settings", () => {
    expect(moduleAccess(["super_admin"])).toEqual({ treasury: true, resource: true, superadmin: true, panel: true });
  });
  it("ordinary members and legacy admins require an explicit module assignment", () => {
    expect(moduleAccess([]).panel).toBe(false);
    expect(moduleAccess(["admin"]).panel).toBe(false);
  });
  it("Treasury receipt access excludes RM managers and legacy admins", () => {
    expect(STAFF_ROLES).toEqual(["head_treasurer", "assistant_treasurer", "auditor", "super_admin"]);
    expect(WRITE_ROLES).toEqual(["head_treasurer", "assistant_treasurer", "super_admin"]);
  });
});