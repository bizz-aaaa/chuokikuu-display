import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, UsersRound } from "lucide-react";
import { db, useStaffRoles, perms, type Member } from "@/lib/rm/data";
import { tzs } from "@/lib/rm/format";
import { QuickAddMember } from "@/components/rm/QuickAddMember";

export const Route = createFileRoute("/rm/members")({ head: () => ({ meta: [
  { title: "Members | Chu Kikuu SDA Church" },
  { name: "description", content: "Manage church members and review their offering totals." },
  { property: "og:title", content: "Members | Chu Kikuu SDA Church" },
  { property: "og:description", content: "Manage church members and review their offering totals." },
  { property: "og:type", content: "website" },
  { name: "twitter:card", content: "summary" },
] }), component: MembersPage });

type MemberRow = Member & { transactions: { total_amount: number; status: string }[] | null };

function MembersPage() {
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<MemberRow | null>(null);
  const queryClient = useQueryClient();
  const canWrite = perms(useStaffRoles().data?.roles ?? []).write;
  const members = useQuery({
    queryKey: ["rm-members"],
    queryFn: async () => {
      const { data, error } = await db().from("members").select("id, member_code, full_name, phone_number, zone_or_group, is_registered, created_at, transactions(total_amount,status)").order("full_name").limit(2000);
      if (error) throw error;
      return (data ?? []) as unknown as MemberRow[];
    },
  });
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase().replace(/^0/, "");
    if (!needle) return members.data ?? [];
    return (members.data ?? []).filter((member) => `${member.full_name} ${member.phone_number} ${member.member_code ?? ""}`.toLowerCase().includes(needle));
  }, [members.data, search]);
  const total = (member: MemberRow) => (member.transactions ?? []).filter((tx) => tx.status !== "voided").reduce((sum, tx) => sum + Number(tx.total_amount), 0);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["rm-members"] });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <Card className="treasury-panel"><CardContent className="p-3"><p className="text-xs text-muted-foreground">Total</p><p className="text-xl font-bold">{members.data?.length ?? 0}</p></CardContent></Card>
        <Card className="treasury-panel"><CardContent className="p-3"><p className="text-xs text-muted-foreground">Registered</p><p className="text-xl font-bold">{(members.data ?? []).filter((m) => m.is_registered !== false).length}</p></CardContent></Card>
        <Card className="treasury-panel"><CardContent className="p-3"><p className="text-xs text-muted-foreground">Unregistered</p><p className="text-xl font-bold">{(members.data ?? []).filter((m) => m.is_registered === false).length}</p></CardContent></Card>
      </div>
      <div className="flex gap-2">
        <div className="relative flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search name, phone or member code" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        {canWrite && <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /><span className="hidden sm:inline">Add member</span></Button>}
      </div>
      {members.isLoading && <p className="py-8 text-center text-sm text-muted-foreground">Loading members...</p>}
      {members.error && <p className="text-sm text-destructive">{members.error.message}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {filtered.map((member) => (
          <Card key={member.id} className="treasury-panel">
            <CardContent className="flex items-start gap-3 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><UsersRound className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{member.full_name}</p>{member.is_registered === false && <Badge variant="outline">Unregistered</Badge>}</div>
                <p className="text-sm text-muted-foreground">{member.phone_number} · {member.member_code}</p>
                {member.zone_or_group && <p className="text-xs text-muted-foreground">{member.zone_or_group}</p>}
                <p className="mt-2 text-sm font-semibold tabular-nums">{tzs(total(member))}</p>
              </div>
              {canWrite && <Button size="sm" variant="ghost" onClick={() => setEditing(member)}>Edit</Button>}
            </CardContent>
          </Card>
        ))}
      </div>
      {!members.isLoading && !filtered.length && <p className="py-8 text-center text-sm text-muted-foreground">No members found.</p>}
      <QuickAddMember open={addOpen} onClose={() => setAddOpen(false)} onAdded={refresh} />
      <QuickAddMember open={!!editing} member={editing} onClose={() => setEditing(null)} onAdded={refresh} />
    </div>
  );
}
