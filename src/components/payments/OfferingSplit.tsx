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
  "w-full h-9 px-2.5 rounded-lg border-2 bg-white/95 text-slate-900 placeholder:text-slate-500 text-sm font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-white/20 border-border/50 focus:border-gold disabled:opacity-60";

/** One payment, split across several offering types. */
const OfferingSplit = ({ split, onChange, otherLabel, onOtherLabel, disabled }: Props) => {
  const set = (k: string, v: string) => onChange({ ...split, [k]: v.replace(/\D/g, "") });
  const total = splitTotal(split);
  const showOther = Number(split.Other) > 0;
  return (
    <div>
      <div className="flex items-baseline justify-between mb-1.5">
        <label className="text-xs sm:text-sm font-semibold text-white">Split your contribution</label>
        <span className="text-[11px] text-white/50">fill any amounts</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[...OFFERING_TYPES, "Other"].map((k) => (
          <div key={k} className="rounded-lg bg-white/10 border border-white/10 px-2.5 py-1.5">
            <span className="block text-[11px] font-medium text-white/70 mb-0.5">{k}</span>
            <input
              inputMode="numeric"
              placeholder="0"
              value={split[k] ? Number(split[k]).toLocaleString("en-TZ") : ""}
              onChange={(e) => set(k, e.target.value)}
              disabled={disabled}
              className={cn(inputCls, "h-8 border-0 bg-white/95 px-2")}
            />
          </div>
        ))}
      </div>
      {showOther && (
        <input
          value={otherLabel}
          onChange={(e) => onOtherLabel(e.target.value)}
          placeholder="Name the 'Other' contribution (e.g. Building)"
          maxLength={40}
          disabled={disabled}
          className={cn(inputCls, "mt-2 text-xs")}
        />
      )}
      <div className="mt-2 flex justify-between rounded-lg bg-white/10 px-3 py-1.5 text-sm">
        <span className="text-white/70">Total</span>
        <span className="font-semibold text-gold-light tabular-nums">TZS {total.toLocaleString("en-TZ")}</span>
      </div>
    </div>
  );
};

export default OfferingSplit;
