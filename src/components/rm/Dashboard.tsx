import type React from "react";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, Pie, PieChart, Cell, Area, AreaChart, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { ArrowUpRight, Banknote, Building2, Church, MessageSquare, Receipt as ReceiptIcon, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { tzs } from "@/lib/rm/format";
import { useTransactions, rangeFor, accessToken, useStaffRoles, perms } from "@/lib/rm/data";
import { sendReceiptSms } from "@/lib/rm/offerings.functions";
import { ReceiptDialog, toReceipt, type ReceiptData } from "@/components/rm/Receipt";

const COLORS = ["hsl(var(--gold))", "hsl(var(--emerald))", "hsl(var(--church-blue-light))", "hsl(var(--silver))", "hsl(var(--bronze))"];

export function RmDashboard() {
  const [preset, setPreset] = useState("month");
  const [custom, setCustom] = useState<[string, string]>(rangeFor("month"));
  const [from, to] = preset === "custom" ? custom : rangeFor(preset);
  const { data: txs = [], isLoading } = useTransactions(from, to);
  const roles = useStaffRoles();
  const canWrite = perms(roles.data?.roles ?? []).write;
  const resend = useServerFn(sendReceiptSms);
  const qc = useQueryClient();
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const live = txs.filter((t) => t.status !== "voided");
  const items = live.flatMap((t) => t.transaction_items);
  const total = live.reduce((s, t) => s + Number(t.total_amount), 0);
  const local = items.reduce((s, i) => s + Number(i.local_church_amount), 0);
  const conf = items.reduce((s, i) => s + Number(i.conference_amount), 0);
  const sent = live.filter((t) => t.sms_status === "sent").length;
  const failed = live.filter((t) => t.sms_status === "failed").length;

  const byCat = Object.values(items.reduce<Record<string, { name: string; value: number }>>((a, i) => {
    const n = i.offering_categories?.name ?? "?"; (a[n] ??= { name: n, value: 0 }).value += Number(i.amount); return a; }, {}));
  const byMethod = Object.values(live.reduce<Record<string, { name: string; value: number }>>((a, t) => {
    (a[t.payment_method] ??= { name: t.payment_method, value: 0 }).value += Number(t.total_amount); return a; }, {}));
  const trend = Object.values(live.reduce<Record<string, { date: string; value: number }>>((a, t) => {
    (a[t.transaction_date] ??= { date: t.transaction_date, value: 0 }).value += Number(t.total_amount); return a; }, {})).sort((a, b) => a.date.localeCompare(b.date));

  async function doResend(id: string) {
    const r = await resend({ data: { token: await accessToken(), txId: id } });
    r.ok ? toast.success("SMS sent") : toast.error(r.error ?? "Failed");
    qc.invalidateQueries({ queryKey: ["rm-tx"] });
  }

  const tip = { contentStyle: { background: "hsl(var(--popover))", color: "hsl(var(--popover-foreground))", borderColor: "hsl(var(--border))", borderRadius: 12 }, formatter: (v: number) => tzs(v) };
  return (
    <div className="space-y-5">
      <div className="rise-in flex flex-wrap items-center gap-2" style={{ animationDelay: "0ms" }}>
        <div className="grid w-full grid-cols-5 gap-1 rounded-full sm:flex sm:w-auto border border-border/60 bg-card/60 p-1 backdrop-blur">
          {[["today", "Today"], ["7d", "7 days"], ["month", "Month"], ["year", "Year"], ["custom", "Custom"]].map(([k, l]) => (
            <button key={k} onClick={() => setPreset(k!)} className={`rounded-full px-1 py-1.5 text-xs font-medium sm:px-3.5 sm:text-sm transition-all ${preset === k ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground"}`}>{l}</button>
          ))}
        </div>
        {preset === "custom" && <div className="grid w-full grid-cols-2 gap-1 sm:flex sm:w-auto">
          <Input type="date" className="h-9 rounded-full" value={custom[0]} onChange={(e) => setCustom([e.target.value, custom[1]])} />
          <Input type="date" className="h-9 rounded-full" value={custom[1]} onChange={(e) => setCustom([custom[0], e.target.value])} />
        </div>}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi i={1} icon={Banknote} title="Total collected" value={tzs(total)} tone="gold" />
        <Kpi i={2} icon={Church} title="Stays at church" value={tzs(local)} tone="emerald" />
        <Kpi i={3} icon={Building2} title="Owed to conference" value={tzs(conf)} tone="silver" />
        <Kpi i={4} icon={MessageSquare} title="Receipts" value={`${live.length}`} sub={`${sent} SMS sent · ${failed} failed`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <section className="glass-card rise-in p-4 lg:col-span-3" style={{ animationDelay: "250ms" }}>
          <Tabs defaultValue="trend">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Insights</h2>
              <TabsList className="rounded-full"><TabsTrigger className="rounded-full" value="trend">Trend</TabsTrigger><TabsTrigger className="rounded-full" value="cat">Categories</TabsTrigger><TabsTrigger className="rounded-full" value="method">Methods</TabsTrigger></TabsList>
            </div>
            {isLoading ? <div className="h-64 animate-pulse rounded-xl bg-muted/50" /> : <>
              <TabsContent value="trend" className="h-64"><ResponsiveContainer><AreaChart data={trend}><defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={COLORS[0]} stopOpacity={0.5} /><stop offset="100%" stopColor={COLORS[0]} stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} /><XAxis dataKey="date" fontSize={11} stroke="hsl(var(--muted-foreground))" /><YAxis fontSize={11} stroke="hsl(var(--muted-foreground))" /><Tooltip {...tip} /><Area type="monotone" dataKey="value" stroke={COLORS[0]} strokeWidth={2.5} fill="url(#g1)" /></AreaChart></ResponsiveContainer></TabsContent>
              <TabsContent value="cat" className="grid h-[32rem] grid-cols-1 gap-2 sm:h-64 sm:grid-cols-2">
                <ResponsiveContainer><BarChart data={byCat}><XAxis dataKey="name" fontSize={10} stroke="hsl(var(--muted-foreground))" /><Tooltip {...tip} /><Bar dataKey="value" radius={[8, 8, 0, 0]}>{byCat.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Bar></BarChart></ResponsiveContainer>
                <ResponsiveContainer><PieChart><Pie data={byCat} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80} paddingAngle={3}>{byCat.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip {...tip} /></PieChart></ResponsiveContainer>
              </TabsContent>
              <TabsContent value="method" className="h-64"><ResponsiveContainer><PieChart><Pie data={byMethod} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={3} label>{byMethod.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip {...tip} /></PieChart></ResponsiveContainer></TabsContent>
            </>}
          </Tabs>
        </section>
        <section className="glass-card rise-in p-4 lg:col-span-2" style={{ animationDelay: "350ms" }}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Recent receipts</h2>
            <Link to="/rm/reports" className="flex items-center gap-1 text-sm text-primary hover:underline">View all <ArrowUpRight className="h-3.5 w-3.5" /></Link>
          </div>
          <div className="space-y-1.5">
            {live.slice(0, 6).map((t) => (
              <div key={t.id} className="group flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-muted/60">
                <button onClick={() => setReceipt(toReceipt(t))} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><ReceiptIcon className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{t.members?.full_name}</span><span className="block font-mono text-xs text-muted-foreground">{t.receipt_number}</span></span>
                  <span className="text-right"><span className="block text-sm font-semibold tabular-nums">{tzs(Number(t.total_amount))}</span><Badge variant={t.sms_status === "failed" ? "destructive" : "secondary"} className="h-4 px-1.5 text-[10px]">SMS {t.sms_status}</Badge></span>
                </button>
                {canWrite && <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-label="Resend SMS" onClick={() => doResend(t.id)}><Send className="h-3.5 w-3.5" /></Button>}
              </div>
            ))}
            {!live.length && <p className="py-8 text-center text-sm text-muted-foreground">No transactions in this period.</p>}
          </div>
        </section>
      </div>
      <ReceiptDialog r={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}

function Kpi({ title, value, sub, tone = "gold", icon: Icon, i }: { title: string; value: string; sub?: string; tone?: "gold" | "emerald" | "silver"; icon: React.ElementType; i: number }) {
  const accents = { gold: "text-gold bg-gold/15", emerald: "text-emerald-light bg-emerald/15", silver: "text-silver bg-silver/15" };
  return (
    <div className="glass-card rise-in p-4 transition-transform hover:-translate-y-0.5" style={{ animationDelay: `${i * 60}ms` }}>
      <span className={`mb-3 flex h-9 w-9 items-center justify-center rounded-xl ${accents[tone]}`}><Icon className="h-4 w-4" /></span>
      <p className="text-xs text-muted-foreground">{title}</p>
      <p className="break-words text-lg font-bold tabular-nums sm:text-xl">{value}</p>
      {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  );
}
