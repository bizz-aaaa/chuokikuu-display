import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Plus, Search, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { db, type Member } from "@/lib/rm/data";

export function MemberPicker({ value, onChange, onAdd }: {
  value: Member | null;
  onChange: (member: Member | null) => void;
  onAdd: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const results = useQuery({
    queryKey: ["member-picker", search],
    enabled: open,
    queryFn: async () => {
      const clean = search.trim().replace(/[,%()]/g, "");
      let query = db().from("members").select("id, member_code, full_name, phone_number, is_registered").order("full_name").limit(12);
      if (clean) query = query.or(`full_name.ilike.%${clean}%,phone_number.ilike.%${clean.replace(/^0/, "")}%`);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as Member[];
    },
  });

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" role="combobox" aria-expanded={open} className="h-auto w-full justify-between px-3 py-3 text-left">
            <span className="flex min-w-0 items-center gap-2">
              <UserRound className="h-4 w-4 shrink-0 text-muted-foreground" />
              {value ? <span className="min-w-0"><span className="block truncate font-medium">{value.full_name}</span><span className="block text-xs text-muted-foreground">{value.phone_number}</span></span> : <span className="text-muted-foreground">Choose a member</span>}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="z-[70] w-[var(--radix-popover-trigger-width)] p-0">
          <Command shouldFilter={false}>
            <CommandInput value={search} onValueChange={setSearch} placeholder="Search name or phone number" />
            <CommandList>
              <CommandEmpty>{results.isLoading ? "Searching..." : "No member found."}</CommandEmpty>
              {(results.data ?? []).map((member) => (
                <CommandItem key={member.id} value={member.id} onSelect={() => { onChange(member); setOpen(false); setSearch(""); }} className="cursor-pointer">
                  <Check className={`h-4 w-4 ${value?.id === member.id ? "opacity-100" : "opacity-0"}`} />
                  <span className="min-w-0 flex-1"><span className="block truncate">{member.full_name}</span><span className="block text-xs text-muted-foreground">{member.phone_number}{member.is_registered === false ? " · Unregistered" : ""}</span></span>
                </CommandItem>
              ))}
              <div className="border-t p-2">
                <Button type="button" variant="ghost" size="sm" className="w-full justify-start" onClick={() => { setOpen(false); onAdd(); }}><Plus className="mr-2 h-4 w-4" />Add new member</Button>
              </div>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {!open && <p className="flex items-center gap-1 text-xs text-muted-foreground"><Search className="h-3 w-3" />Search by name or phone number.</p>}
    </div>
  );
}
