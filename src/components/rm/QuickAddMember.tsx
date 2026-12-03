import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { db, type Member } from "@/lib/rm/data";
import { normalizeTzPhone } from "@/lib/rm/format";

export function QuickAddMember({ open, onClose, onAdded, member = null }: {
  open: boolean;
  onClose: () => void;
  onAdded: (member: Member) => void;
  member?: Member | null;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [zone, setZone] = useState("");
  const [registered, setRegistered] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(member?.full_name ?? "");
    setPhone(member?.phone_number ?? "");
    setZone(member?.zone_or_group ?? "");
    setRegistered(member?.is_registered !== false);
  }, [open, member]);

  async function save() {
    const normalized = normalizeTzPhone(phone);
    if (!normalized) return toast.error("Invalid phone number");
    if (name.trim().length < 2) return toast.error("Enter a name");
    setBusy(true);
    const values = { full_name: name.trim(), phone_number: normalized, zone_or_group: zone.trim() || null, is_registered: registered };
    const result = member
      ? await db().from("members").update(values).eq("id", member.id).select("id, member_code, full_name, phone_number, zone_or_group, is_registered").single()
      : await db().from("members").insert(values).select("id, member_code, full_name, phone_number, zone_or_group, is_registered").single();
    setBusy(false);
    if (result.error) return toast.error(result.error.code === "23505" ? "This number is already registered" : result.error.message);
    onAdded(result.data as Member);
    onClose();
    toast.success(member ? "Member updated" : "Member added");
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent className="z-[80]">
        <DialogHeader><DialogTitle>{member ? "Edit member" : "Add member"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Full name</Label><Input value={name} onChange={(event) => setName(event.target.value)} /></div>
          <div><Label>Phone number</Label><Input value={phone} placeholder="0752..." onChange={(event) => setPhone(event.target.value)} /></div>
          <div><Label>Zone / group (optional)</Label><Input value={zone} onChange={(event) => setZone(event.target.value)} /></div>
          {member && <label className="flex items-center gap-2 rounded-md bg-muted p-3 text-sm"><input type="checkbox" checked={registered} onChange={(event) => setRegistered(event.target.checked)} />Registration completed</label>}
          <Button className="w-full" disabled={busy} onClick={save}>{busy ? "Saving..." : member ? "Save changes" : "Save member"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
