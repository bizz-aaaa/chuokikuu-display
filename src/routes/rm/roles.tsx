import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { db, useStaffRoles } from "@/lib/rm/data";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";

export const Route = createFileRoute("/rm/roles")({
  head: () => ({ meta: [
    { title: "Majukumu ya Watumiaji | RM Mhazini" },
    { name: "description", content: "Mpe au mwondolee mtumiaji jukumu la mhazini, mkaguzi au admin." },
    { property: "og:title", content: "Majukumu ya Watumiaji | RM Mhazini" },
    { property: "og:description", content: "Simamia majukumu ya watumiaji wa mfumo." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: RolesPage,
});

const ROLES = [
  { key: "head_treasurer", label: "Mhazini Mkuu" },
  { key: "assistant_treasurer", label: "Msaidizi wa Mhazini" },
  { key: "auditor", label: "Mkaguzi" },
  { key: "admin", label: "Admin" },
  { key: "super_admin", label: "Super Admin" },
];

type UserRow = { id: string; full_name: string; phone: string | null; roles: string[] };

function RolesPage() {
  const qc = useQueryClient();
  const { data: me } = useStaffRoles();
  const isAdmin = (me?.roles ?? []).some((r) => r === "admin" || r === "super_admin");
  const isSuper = (me?.roles ?? []).includes("super_admin");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const { data: users = [], isLoading } = useQuery({
    queryKey: ["admin-users"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await db().rpc("admin_list_users");
      if (error) throw error;
      return (data ?? []) as UserRow[];
    },
  });
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? users.filter((u) => u.full_name.toLowerCase().includes(s) || (u.phone ?? "").includes(s.replace(/^0/, ""))) : users;
  }, [users, q]);

  if (!isAdmin) return <p className="text-muted-foreground">Ukurasa huu ni wa Admin tu.</p>;

  const toggle = async (u: UserRow, role: string, grant: boolean) => {
    setBusy(u.id + role);
    const { error } = await db().rpc("admin_set_role", { _user: u.id, _role: role, _grant: grant });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success(grant ? "Jukumu limetolewa" : "Jukumu limeondolewa");
    qc.invalidateQueries({ queryKey: ["admin-users"] });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Majukumu ya Watumiaji</h1>
        <p className="text-sm text-muted-foreground">Tafuta mtu kwa jina au namba ya simu, kisha weka alama kwenye jukumu. Mtu lazima awe amejisajili kwanza.</p>
      </div>
      <Input placeholder="Tafuta jina au namba (mf. 0712...)" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm" />
      {isLoading ? <p className="text-muted-foreground">Inapakia...</p> : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr><th className="p-3">Mtumiaji</th>{ROLES.map((r) => <th key={r.key} className="p-3 text-center">{r.label}</th>)}</tr>
            </thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id} className="border-t">
                  <td className="p-3">
                    <div className="font-medium">{u.full_name || "—"}</div>
                    <div className="text-xs text-muted-foreground">{u.phone ? `0${u.phone.slice(3)}` : "—"}</div>
                    {u.roles.length === 0 && <Badge variant="secondary" className="mt-1">Mshiriki</Badge>}
                  </td>
                  {ROLES.map((r) => {
                    const has = u.roles.includes(r.key);
                    const locked = (r.key === "super_admin" && !isSuper) || (u.id === me?.userId && (r.key === "admin" || r.key === "super_admin"));
                    return (
                      <td key={r.key} className="p-3 text-center">
                        <Checkbox aria-label={`${r.label} kwa ${u.full_name}`} checked={has} disabled={locked || busy === u.id + r.key}
                          onCheckedChange={(v) => toggle(u, r.key, v === true)} />
                      </td>
                    );
                  })}
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={ROLES.length + 1} className="p-6 text-center text-muted-foreground">Hakuna mtumiaji aliyepatikana.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
