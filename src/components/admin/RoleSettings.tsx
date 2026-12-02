import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { db, useStaffRoles } from "@/lib/rm/data";
import { canAssignModuleRoles, MODULE_ROLES } from "@/lib/module-access";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";

type UserRow = { id: string; full_name: string; phone: string | null; roles: string[] };
type Module = keyof typeof MODULE_ROLES;
const MODULES: { key: Module; label: string }[] = [
  { key: "treasury", label: "Treasury" },
  { key: "resource", label: "Resource Mobilization" },
  { key: "system", label: "System" },
];

export default function RoleSettings() {
  const qc = useQueryClient();
  const { data: me } = useStaffRoles();
  const allowed = canAssignModuleRoles(me?.roles ?? []);
  const [search, setSearch] = useState("");
  const [module, setModule] = useState<Module>("treasury");
  const [busy, setBusy] = useState<string | null>(null);
  const usersQuery = useQuery({
    queryKey: ["admin-users"],
    enabled: allowed,
    queryFn: async () => {
      const { data, error } = await db().rpc("admin_list_users");
      if (error) throw error;
      return (data ?? []) as UserRow[];
    },
  });
  const users = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (usersQuery.data ?? []).filter((user) => !q || user.full_name.toLowerCase().includes(q) || (user.phone ?? "").includes(q.replace(/^0/, "")));
  }, [usersQuery.data, search]);

  if (!allowed) return <p className="text-muted-foreground">Superadmin access required.</p>;

  const toggle = async (user: UserRow, role: string, grant: boolean) => {
    setBusy(`${user.id}:${role}`);
    try {
      const { error } = await db().rpc("admin_set_role", { _user: user.id, _role: role, _grant: grant });
      if (error) throw error;
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin-users"] }),
        qc.invalidateQueries({ queryKey: ["rm-roles"] }),
        qc.invalidateQueries({ queryKey: ["is-admin"] }),
      ]);
      toast.success(grant ? "Role granted" : "Role removed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update role");
    } finally { setBusy(null); }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2" aria-label="Role modules">
        {MODULES.map((item) => <Button key={item.key} variant={module === item.key ? "default" : "outline"} className="h-auto min-h-11 whitespace-normal px-2 text-xs" onClick={() => setModule(item.key)}>{item.label}</Button>)}
      </div>
      <Input aria-label="Search users" placeholder="Search name or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
      {usersQuery.isLoading && <p className="text-muted-foreground">Loading users...</p>}
      {usersQuery.error && <p role="alert" className="text-destructive">Unable to load users. <Button variant="link" onClick={() => usersQuery.refetch()}>Retry</Button></p>}
      <div className="space-y-3">
        {users.map((user) => (
          <div key={user.id} className="rounded-lg border border-border bg-foreground/5 p-3">
            <p className="break-words font-semibold">{user.full_name || "Church member"}</p>
            <p className="mb-3 text-xs text-muted-foreground">{user.phone ? (user.phone.startsWith("255") ? `0${user.phone.slice(3)}` : user.phone) : "No phone number"}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {MODULE_ROLES[module].map((role) => (
                <label key={role.key} className="flex min-h-9 items-center gap-3 text-sm">
                  <Checkbox aria-label={`${role.label} for ${user.full_name}`} checked={user.roles.includes(role.key)} disabled={busy !== null || (user.id === me?.userId && role.key === "super_admin")} onCheckedChange={(value) => toggle(user, role.key, value === true)} />
                  {role.label}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
      {!usersQuery.isLoading && !usersQuery.error && users.length === 0 && <p className="text-center text-muted-foreground">No users found.</p>}
    </div>
  );
}