import { cn } from "@/lib/utils";

export const OFFERING_TYPES = ["Tithes", "Offering", "RM"] as const;
export type SplitState = Record<string, string>;

/** Build a readable reference like "Tithes 5,000; RM 2,000" from the split. */
export const splitToReference = (split: SplitState, otherLabel: string) =>
  Object.entries(split)
    .filter(([, v]) => Number(v) > 0)
    .map(([k, v]) => `${k === "Other" ? otherLabel.trim() || "Other" : k} ${Number(v).toLocaleString("en-TZ")}`)
    .join("; ");

export const splitTotal = (split: SplitState) =>
  Object.values(split).reduce((s, v) => s + (Number(v) || 0), 0);

interface Props {
  split: SplitState;
  onChange: (s: SplitState) => void;
  otherLabel: string;
  onOtherLabel: (v: string) => void;
  disabled?: boolean;
}

const inputCls =
  "w-full h-10 px-3 rounded-xl border-2 bg-white/95 text-slate-900 placeholder:text-slate-500 text-sm font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-white/20 border-border/50 focus:border-gold disabled:opacity-60";

/** One payment, split across several offering types. */
const OfferingSplit = ({ split, onChange, otherLabel, onOtherLabel, disabled }: Props) => {
  const set = (k: string, v: string) => onChange({ ...split, [k]: v.replace(/\D/g, "") });
  const total = splitTotal(split);
  return (
    <div>
      <label className="text-xs sm:text-sm font-semibold text-white">Split your contribution</label>
      <p className="text-[11px] text-white/50 mb-1.5">One payment — fill any of the amounts below.</p>
      <div className="space-y-2">
        {[...OFFERING_TYPES, "Other"].map((k) => (
          <div key={k} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-center gap-2">
            {k === "Other" ? (
              <input value={otherLabel} onChange={(e) => onOtherLabel(e.target.value)} placeholder="Other (e.g. Building)" maxLength={40} disabled={disabled} className={cn(inputCls, "text-xs")} />
            ) : (
              <span className="text-sm font-medium text-white">{k}</span>
            )}
            <input inputMode="numeric" placeholder="0" value={split[k] ? Number(split[k]).toLocaleString("en-TZ") : ""} onChange={(e) => set(k, e.target.value)} disabled={disabled} className={inputCls} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between rounded-xl bg-white/10 px-3 py-2 text-sm">
        <span className="text-white/70">Total</span>
        <span className="font-semibold text-gold-light tabular-nums">TZS {total.toLocaleString("en-TZ")}</span>
      </div>
    </div>
  );
};

export default OfferingSplit;
