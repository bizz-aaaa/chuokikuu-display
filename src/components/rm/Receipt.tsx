import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { tzs } from "@/lib/rm/format";
import jsPDF from "jspdf";
import type { TxRow } from "@/lib/rm/data";

export type ReceiptData = { receipt: string; date: string; name: string; phone?: string; method: string; items: { name: string; amount: number }[]; total: number };

export function downloadReceiptPdf(r: ReceiptData) {
  const doc = new jsPDF({ unit: "mm", format: [80, 140] });
  let y = 10;
  doc.setFontSize(12); doc.text("SDA Chuo Kikuu - RM", 40, y, { align: "center" }); y += 6;
  doc.setFontSize(9); doc.text(`Receipt: ${r.receipt}`, 6, y); y += 5;
  doc.text(`Date: ${r.date}`, 6, y); y += 5;
  doc.text(`Name: ${r.name}`, 6, y); y += 5;
  doc.text(`Method: ${r.method}`, 6, y); y += 7;
  r.items.forEach((item) => { doc.text(item.name, 6, y); doc.text(tzs(item.amount), 74, y, { align: "right" }); y += 5; });
  y += 2; doc.setFontSize(11); doc.text("Total", 6, y); doc.text(tzs(r.total), 74, y, { align: "right" }); y += 10;
  doc.setFontSize(8); doc.text("God bless you.", 40, y, { align: "center" });
  doc.save(`${r.receipt}.pdf`);
}

export function ReceiptView({ r }: { r: ReceiptData }) {
  return (
    <div className="space-y-2 text-sm">
      <div className="flex justify-between"><span className="text-muted-foreground">Receipt</span><span className="font-semibold">{r.receipt}</span></div>
      <div className="flex justify-between"><span className="text-muted-foreground">Date</span><span>{r.date}</span></div>
      <div className="flex justify-between"><span className="text-muted-foreground">Name</span><span>{r.name}</span></div>
      {r.phone && <div className="flex justify-between"><span className="text-muted-foreground">Phone</span><span>{r.phone}</span></div>}
      <div className="flex justify-between"><span className="text-muted-foreground">Method</span><span>{r.method}</span></div>
      <div className="space-y-1 border-t pt-2">
        {r.items.map((item) => <div key={item.name} className="flex justify-between"><span>{item.name}</span><span className="tabular-nums">{tzs(item.amount)}</span></div>)}
      </div>
      <div className="flex justify-between border-t pt-2 text-base font-bold"><span>Total</span><span className="tabular-nums text-primary">{tzs(r.total)}</span></div>
    </div>
  );
}

export function ReceiptDialog({ r, onClose, onResend, sending = false, smsStatus }: {
  r: ReceiptData | null;
  onClose: () => void;
  onResend?: () => void;
  sending?: boolean;
  smsStatus?: string;
}) {
  return (
    <Dialog open={!!r} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="z-[80]">
        <DialogHeader><DialogTitle>Receipt</DialogTitle></DialogHeader>
        {r && <ReceiptView r={r} />}
        {smsStatus && <p className="text-xs text-muted-foreground">SMS status: {smsStatus}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {onResend && <Button variant="outline" disabled={sending} onClick={onResend}>{sending ? "Sending..." : "Resend SMS"}</Button>}
          <Button variant="outline" onClick={() => window.print()}>Print</Button>
          {r && <Button onClick={() => downloadReceiptPdf(r)}>Download PDF</Button>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function toReceipt(t: TxRow): ReceiptData {
  return { receipt: t.receipt_number, date: t.transaction_date, name: t.members?.full_name ?? "", phone: t.members?.phone_number, method: t.payment_method, total: Number(t.total_amount),
    items: t.transaction_items.map((item) => ({ name: item.offering_categories?.name ?? "", amount: Number(item.amount) })) };
}
