import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { db, useTransactions, useCategories, rangeFor, useStaffRoles, perms, accessToken, type TxRow } from "@/lib/rm/data";
import { tzs, PAYMENT_METHODS } from "@/lib/rm/format";
import { ReceiptDialog, toReceipt } from "@/components/rm/Receipt";
import { sendReceiptSms } from "@/lib/rm/offerings.functions";

export const Route = createFileRoute("/rm/reports")({ head: () => ({ meta: [
  { title: "Treasurer Reports | Chu Kikuu SDA Church" },
  { name: "description", content: "Review church offerings and receipts by period, member or receipt number." },
  { property: "og:title", content: "Treasurer Reports | Chu Kikuu SDA Church" },
  { property: "og:description", content: "Review church offerings and receipts by period, member or receipt number." },
  { property: "og:type", content: "website" },
  { name: "twitter:card", content: "summary" },
] }), component: Reports });

const selectClass = "h-10 rounded-md border border-input bg-background px-2 text-sm";
const periods = [{ key: "today", label: "Today" }, { key: "7d", label: "7 days" }, { key: "month", label: "Month" }, { key: "year", label: "Year" }] as const;

function summary(txs: TxRow[]) {
  const totals: Record<string, { name: string; total: number; local: number; conf: number }> = {};
  txs.filter((tx) => tx.status !== "voided").forEach((tx) => tx.transaction_items.forEach((item) => {
    const name = item.offering_categories?.name ?? "?";
    const row = (totals[name] ??= { name, total: 0, local: 0, conf: 0 });
    row.total += Number(item.amount); row.local += Number(item.local_church_amount); row.conf += Number(item.conference_amount);
  }));
  return Object.values(totals);
}

function pdfReport(title: string, period: string, txs: TxRow[]) {
  const doc = new jsPDF(); const totals = summary(txs);
  doc.setFontSize(14); doc.text("Seventh-day Adventist Church - Chuo Kikuu", 105, 15, { align: "center" });
  doc.setFontSize(11); doc.text(title, 105, 22, { align: "center" }); doc.text(`Period: ${period}`, 105, 28, { align: "center" });
  autoTable(doc, { startY: 34, head: [["Category", "Total", "Church", "Conference"]],
    body: [...totals.map((row) => [row.name, tzs(row.total), tzs(row.local), tzs(row.conf)]),
      ["TOTAL", tzs(totals.reduce((sum, row) => sum + row.total, 0)), tzs(totals.reduce((sum, row) => sum + row.local, 0)), tzs(totals.reduce((sum, row) => sum + row.conf, 0))]] });
  autoTable(doc, { head: [["Receipt", "Date", "Member", "Method", "Status", "Amount"]],
    body: txs.map((tx) => [tx.receipt_number, tx.transaction_date, tx.members?.full_name ?? "", tx.payment_method, tx.status, tzs(Number(tx.total_amount))]) });
  let y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 25;
  if (y > 260) { doc.addPage(); y = 30; }
  ["Head Treasurer", "Head Elder", "Pastor"].forEach((role, index) => { const x = 15 + index * 65; doc.line(x, y, x + 55, y); doc.setFontSize(9); doc.text(role, x, y + 5); });
  doc.save(`${title.replace(/\s+/g, "_")}.pdf`);
}

function Reports() {
  const [period, setPeriod] = useState("month");
  const [[from, to], setRange] = useState(rangeFor("month"));
  const [category, setCategory] = useState(""); const [method, setMethod] = useState(""); const [status, setStatus] = useState(""); const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<TxRow | null>(null);
  const [sending, setSending] = useState(false);
  const { data: txs = [] } = useTransactions(from, to);
  const categories = useCategories();
  const permissions = perms(useStaffRoles().data?.roles ?? []);
  const queryClient = useQueryClient();
  const send = useServerFn(sendReceiptSms);
  const logs = useQuery({ queryKey: ["audit"], enabled: permissions.head || !permissions.write, queryFn: async () =>
    (await db().from("audit_logs").select("*").order("created_at", { ascending: false }).limit(50)).data ?? [] });

  const rows = txs.filter((tx) => (!category || tx.transaction_items.some((item) => item.category_id === category)) && (!method || tx.payment_method === method)
    && (!status || tx.status === status) && (!query || `${tx.members?.full_name} ${tx.members?.phone_number} ${tx.receipt_number}`.toLowerCase().includes(query.toLowerCase())));

  function choosePeriod(key: string) { setPeriod(key); setRange(rangeFor(key)); }
  function excel() {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows.flatMap((tx) => tx.transaction_items.map((item) => ({
      Receipt: tx.receipt_number, Date: tx.transaction_date, Member: tx.members?.full_name, Phone: tx.members?.phone_number, Method: tx.payment_method,
      Status: tx.status, Category: item.offering_categories?.name, Amount: Number(item.amount), Church: Number(item.local_church_amount), Conference: Number(item.conference_amount) })))), "Itemized Transactions");
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(summary(rows).map((row) => ({ Category: row.name, Total: row.total, Church: row.local, Conference: row.conf }))), "Category Split Summary");
    XLSX.writeFile(workbook, `report_${from}_${to}.xlsx`);
  }
  async function voidRequest(tx: TxRow) {
    const reason = window.prompt("Reason for voiding this transaction (required):");
    if (!reason?.trim()) return;
    const { error } = await db().rpc("request_void", { _tx: tx.id, _reason: reason });
    if (error) toast.error(error.message); else { toast.success("Request sent to the Head Treasurer"); queryClient.invalidateQueries({ queryKey: ["rm-tx"] }); }
  }
  async function decide(tx: TxRow, approve: boolean) {
    const { error } = await db().rpc("decide_void", { _tx: tx.id, _approve: approve });
    if (error) toast.error(error.message); else queryClient.invalidateQueries({ queryKey: ["rm-tx"] });
  }
  async function statement() {
    const search = window.prompt("Member phone number or name:"); if (!search) return;
    const mine = txs.filter((tx) => `${tx.members?.full_name} ${tx.members?.phone_number}`.toLowerCase().includes(search.toLowerCase().replace(/^0/, "")));
    if (!mine.length) return toast.error("No contributions from that member in this period");
    pdfReport(`Contribution Statement - ${mine[0]!.members?.full_name}`, `${from} to ${to}`, mine);
  }
  async function resend() {
    if (!selected) return;
    setSending(true);
    try {
      const result = await send({ data: { token: await accessToken(), txId: selected.id } });
      if (result.ok) { toast.success("Receipt SMS sent"); setSelected({ ...selected, sms_status: "sent" }); }
      else toast.error(result.error);
      queryClient.invalidateQueries({ queryKey: ["rm-tx"] });
    } catch (error) { toast.error(error instanceof Error ? error.message : "SMS failed"); }
    finally { setSending(false); }
  }

  return (
    <div className="space-y-4">
      <Card className="treasury-panel"><CardContent className="space-y-3 pt-6">
        <div className="grid grid-cols-4 gap-1 rounded-lg bg-muted p-1 sm:inline-flex">
          {periods.map((item) => <Button key={item.key} size="sm" variant={period === item.key ? "default" : "ghost"} onClick={() => choosePeriod(item.key)}>{item.label}</Button>)}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input aria-label="From date" type="date" className="w-40" value={from} onChange={(event) => { setPeriod("custom"); setRange([event.target.value, to]); }} />
          <span className="text-xs text-muted-foreground">to</span>
          <Input aria-label="To date" type="date" className="w-40" value={to} onChange={(event) => { setPeriod("custom"); setRange([from, event.target.value]); }} />
        </div>
        <div className="flex flex-wrap gap-2">
          <select className={selectClass} value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All categories</option>{(categories.data ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          <select className={selectClass} value={method} onChange={(event) => setMethod(event.target.value)}><option value="">All methods</option>{PAYMENT_METHODS.map((item) => <option key={item}>{item}</option>)}</select>
          <select className={selectClass} value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="completed">completed</option><option value="void_requested">void_requested</option><option value="voided">voided</option></select>
          <Input className="w-56" placeholder="Search member / phone / receipt" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={excel}>Excel</Button><Button variant="outline" onClick={() => pdfReport("Church Financial Report", `${from} to ${to}`, rows)}>PDF</Button><Button variant="outline" onClick={statement}>Member statement</Button></div>
      </CardContent></Card>
      <p className="text-sm text-muted-foreground">{rows.length} receipts · {from} to {to}</p>
      <Card className="treasury-panel"><CardContent className="overflow-x-auto pt-6">
        <table className="w-full text-sm"><thead><tr className="text-left text-muted-foreground"><th>Receipt</th><th>Date</th><th>Member</th><th>Method</th><th>Amount</th><th>Status</th><th>SMS</th><th /></tr></thead>
          <tbody>{rows.map((tx) => <tr key={tx.id} className="border-t">
            <td className="py-2 font-mono">{tx.receipt_number}</td><td>{tx.transaction_date}</td><td>{tx.members?.full_name}</td><td>{tx.payment_method}</td>
            <td className="tabular-nums font-semibold">{tzs(Number(tx.total_amount))}</td>
            <td><Badge variant={tx.status === "voided" ? "destructive" : tx.status === "void_requested" ? "outline" : "secondary"} title={tx.void_reason ?? ""}>{tx.status}</Badge></td>
            <td>{tx.sms_status}</td>
            <td className="flex gap-1 py-1"><Button size="sm" variant="ghost" onClick={() => setSelected(tx)}>Receipt</Button>
              {permissions.write && tx.status === "completed" && <Button size="sm" variant="ghost" onClick={() => voidRequest(tx)}>Request void</Button>}
              {permissions.head && tx.status === "void_requested" && <><Button size="sm" onClick={() => decide(tx, true)}>Approve</Button><Button size="sm" variant="outline" onClick={() => decide(tx, false)}>Reject</Button></>}
            </td></tr>)}</tbody></table>
        {!rows.length && <p className="text-sm text-muted-foreground">No transactions in this period.</p>}
      </CardContent></Card>
      {logs.data && logs.data.length > 0 && <Card className="treasury-panel"><CardHeader><CardTitle className="text-base">Audit log</CardTitle></CardHeader><CardContent className="space-y-1 text-xs">
        {logs.data.map((log) => <div key={log.id} className="flex gap-3 border-b py-1"><span className="text-muted-foreground">{new Date(log.created_at).toLocaleString()}</span><span>{log.action}</span><span className="truncate">{JSON.stringify(log.details)}</span></div>)}
      </CardContent></Card>}
      <ReceiptDialog r={selected ? toReceipt(selected) : null} onClose={() => setSelected(null)} onResend={resend} sending={sending} smsStatus={selected?.sms_status} />
    </div>
  );
}
