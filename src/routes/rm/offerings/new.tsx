import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { db, useCategories, today, accessToken, TX_SELECT, type TxRow, type Member } from "@/lib/rm/data";
import { tzs, PAYMENT_METHODS } from "@/lib/rm/format";
import { sendReceiptSms } from "@/lib/rm/offerings.functions";
import { QuickAddMember } from "@/components/rm/QuickAddMember";
import { MemberPicker } from "@/components/rm/MemberPicker";
import { ReceiptDialog, toReceipt, type ReceiptData } from "@/components/rm/Receipt";

export const Route = createFileRoute("/rm/offerings/new")({ head: () => ({ meta: [
  { title: "Record Offering | Chu Kikuu SDA Church" },
  { name: "description", content: "Record church offerings and issue member receipts." },
  { property: "og:title", content: "Record Offering | Chu Kikuu SDA Church" },
  { property: "og:description", content: "Record church offerings and issue member receipts." },
  { property: "og:type", content: "website" },
  { name: "twitter:card", content: "summary" },
] }), component: NewOffering });

function NewOffering() {
  const cats = useCategories(true);
  const qc = useQueryClient();
  const send = useServerFn(sendReceiptSms);
  const [member, setMember] = useState<Member | null>(null);
  const [date, setDate] = useState(today());
  const [method, setMethod] = useState("Cash");
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const total = Object.values(amounts).reduce((sum, value) => sum + (Number(value) || 0), 0);

  async function save() {
    if (!member) return toast.error("Choose a member");
    if (total <= 0) return toast.error("Enter an amount");
    setBusy(true);
    try {
      const items = (cats.data ?? []).map((category) => ({ category_id: category.id, amount: Math.round(Number(amounts[category.id]) || 0) }));
      const { data: txId, error } = await db().rpc("record_offering", { _member_id: member.id, _date: date, _method: method, _items: items, _notes: notes || null });
      if (error) return toast.error(error.message);
      const sms = await send({ data: { token: await accessToken(), txId: txId as string } });
      if (sms.ok) toast.success("Saved and SMS sent"); else toast.warning(`Saved, but SMS failed: ${sms.error}`);
      const { data: tx } = await db().from("transactions").select(TX_SELECT).eq("id", txId as string).single();
      if (tx) setReceipt(toReceipt(tx as unknown as TxRow));
      setMember(null); setAmounts({}); setNotes("");
      qc.invalidateQueries({ queryKey: ["rm-tx"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save the offering");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card className="treasury-panel"><CardHeader><CardTitle className="text-base">Member</CardTitle></CardHeader><CardContent>
        <MemberPicker value={member} onChange={setMember} onAdd={() => setAddOpen(true)} />
      </CardContent></Card>
      <Card className="treasury-panel"><CardContent className="grid gap-3 pt-6 sm:grid-cols-2">
        <div><Label>Date</Label><Input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></div>
        <div><Label>Payment method</Label>
          <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={method} onChange={(event) => setMethod(event.target.value)}>
            {PAYMENT_METHODS.filter((item) => item !== "Online Portal").map((item) => <option key={item}>{item}</option>)}
          </select></div>
      </CardContent></Card>
      <Card className="treasury-panel"><CardHeader><CardTitle className="text-base">Offering categories</CardTitle></CardHeader><CardContent className="space-y-2">
        {(cats.data ?? []).map((category) => <div key={category.id} className="flex items-center gap-3">
          <Label className="w-44" htmlFor={category.id}>{category.name}</Label>
          <Input id={category.id} inputMode="numeric" className="tabular-nums" placeholder="0" value={amounts[category.id] ?? ""} onChange={(event) => setAmounts({ ...amounts, [category.id]: event.target.value.replace(/\D/g, "") })} />
        </div>)}
        <Textarea placeholder="Notes (optional)" value={notes} onChange={(event) => setNotes(event.target.value)} />
        <div className="flex justify-between rounded-md bg-muted p-3 text-lg font-bold"><span>Total</span><span className="tabular-nums text-primary">{tzs(total)}</span></div>
        <Button className="w-full" disabled={busy} onClick={save}>{busy ? "Saving..." : "Save & send SMS receipt"}</Button>
      </CardContent></Card>
      <QuickAddMember open={addOpen} onClose={() => setAddOpen(false)} onAdded={setMember} />
      <ReceiptDialog r={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
