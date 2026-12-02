export const MODULE_ROLES = {
  treasury: [
    { key: "head_treasurer", label: "Head Treasurer" },
    { key: "assistant_treasurer", label: "Assistant Treasurer" },
    { key: "auditor", label: "Auditor" },
  ],
  resource: [{ key: "rm_manager", label: "Resource Mobilization Manager" }],
  system: [
    { key: "admin", label: "Admin (legacy)" },
    { key: "super_admin", label: "Super Admin" },
  ],
} as const;

export function moduleAccess(roles: readonly string[]) {
  const superadmin = roles.includes("super_admin");
  const treasury = superadmin || MODULE_ROLES.treasury.some((role) => roles.includes(role.key));
  const resource = superadmin || roles.includes("rm_manager");
  return { superadmin, treasury, resource, panel: superadmin || treasury || resource };
}

export function canAssignModuleRoles(roles: readonly string[]) {
  return roles.includes("super_admin");
}