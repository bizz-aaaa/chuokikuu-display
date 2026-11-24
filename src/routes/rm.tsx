import { createFileRoute, Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useStaffRoles, perms } from "@/lib/rm/data";
import { ArrowLeft, ChartNoAxesCombined, FileSpreadsheet, List, PlusCircle, ShieldCheck, UserCog, Wallet, X } from "lucide-react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { RmDashboard } from "@/components/rm/Dashboard";

export const Route = createFileRoute("/rm")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Treasury | SDA Chuo Kikuu" },
    { name: "description", content: "Treasurer workspace: record offerings, SMS receipts, reports and conference splits." },
    { property: "og:title", content: "Treasury | SDA Chuo Kikuu" },
    { property: "og:description", content: "Record offerings, SMS receipts, reports and conference splits." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: RmLayout,
});

const SHEETS: Record<string, { title: string; desc: string }> = {
  "/rm/offerings/new": { title: "Record offering", desc: "Pick a member, enter amounts and send an SMS receipt." },
  "/rm/offerings/bulk-upload": { title: "Excel upload", desc: "Upload many offerings at once and review before saving." },
  "/rm/reports": { title: "Reports & transactions", desc: "Filter, export and manage every transaction." },
  "/rm/categories": { title: "Offering categories", desc: "Church and conference split for each category." },
  "/rm/roles": { title: "User roles", desc: "Give or remove treasury and admin access." },
};

function RmLayout() {
  const { data, isLoading } = useStaffRoles();
  const path = useLocation({ select: (l) => l.pathname.replace(/\/$/, "") });
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  if (isLoading) return <div className="flex min-h-screen items-center justify-center"><div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  const roles = data?.roles ?? [];
  const p = perms(roles);
  if (!data?.userId || !p.staff) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <ShieldCheck className="h-10 w-10 text-muted-foreground" />
      <h1 className="text-2xl font-bold">Access required</h1>
      <p className="text-muted-foreground">This area is for the Head Treasurer, Assistant Treasurer and Auditor only.</p>
      <Link to="/" className="underline">Sign in or go home</Link>
    </div>
  );
  const isAdmin = roles.some((r) => r === "admin" || r === "super_admin");
  const actions = [
    { to: "/rm/offerings/new", label: "Record offering", hint: "Single receipt + SMS", icon: PlusCircle, show: p.write, accent: "bg-gold/15 text-gold" },
    { to: "/rm/offerings/bulk-upload", label: "Excel upload", hint: "Many at once", icon: FileSpreadsheet, show: p.write, accent: "bg-emerald/15 text-emerald-light" },
    { to: "/rm/reports", label: "Reports", hint: "Export & audit", icon: ChartNoAxesCombined, show: true, accent: "bg-primary/15 text-primary" },
    { to: "/rm/categories", label: "Categories", hint: "Splits & totals", icon: List, show: p.head, accent: "bg-silver/20 text-silver" },
    { to: "/rm/roles", label: "Roles", hint: "Who can do what", icon: UserCog, show: isAdmin, accent: "bg-bronze/15 text-bronze" },
  ] as const;
  const sheet = SHEETS[path];

  return (
    <div className="treasury-shell min-h-screen bg-background" data-vaul-drawer-wrapper="">
      <header className={`sticky top-0 z-40 transition-all duration-300 ${scrolled ? "border-b border-border/60 bg-background/70 shadow-sm backdrop-blur-xl" : "bg-transparent"}`}>
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl gradient-gold text-church-blue-dark shadow"><Wallet className="h-5 w-5" /></span>
          <div className="mr-auto leading-tight">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Chu Kikuu SDA Church</p>
            <p className={`font-bold transition-all ${scrolled ? "text-base" : "text-lg"}`}>Treasury</p>
          </div>
          <Link to="/dashboard" className="flex items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-3 py-1.5 text-sm backdrop-blur hover:bg-muted"><ArrowLeft className="h-4 w-4" /><span className="hidden sm:inline">My dashboard</span></Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-5 px-4 pb-28 pt-2">
        <div className="rise-in">
          <h1 className="text-2xl font-bold sm:text-3xl">Good to see you 👋</h1>
          <p className="text-sm text-muted-foreground">Everything you need, one tap away.</p>
        </div>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {actions.filter((a) => a.show).map((a, i) => (
            <Link key={a.to} to={a.to} className="glass-card rise-in group flex min-w-0 flex-col items-center justify-center gap-2 p-3 text-center shadow-lg transition-all hover:-translate-y-1 hover:shadow-xl active:scale-95 sm:items-start sm:p-4 sm:text-left" style={{ animationDelay: `${i * 50}ms` }}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl transition-transform group-hover:scale-110 ${a.accent}`}><a.icon className="h-5 w-5" /></span>
              <p className="text-xs font-semibold leading-snug sm:text-base">{a.label}</p>
              <p className="hidden text-xs text-muted-foreground sm:block">{a.hint}</p>
            </Link>
          ))}
        </div>
        <RmDashboard />
      </main>
      {p.write && (
        <Link to="/rm/offerings/new" className="fixed bottom-6 right-6 z-30 flex items-center gap-2 rounded-full bg-primary px-5 py-3.5 font-semibold text-primary-foreground shadow-xl transition-transform hover:scale-105 sm:hidden">
          <PlusCircle className="h-5 w-5" />Record
        </Link>
      )}
      <Drawer open={!!sheet} onOpenChange={(o) => !o && navigate({ to: "/rm" })}>
        <DrawerContent className="treasury-sheet mx-auto h-[92vh] max-w-5xl rounded-t-3xl border-border/60 bg-background/95 backdrop-blur-xl">
          <div className="flex items-start gap-3 px-5 pb-3 pt-3 sm:px-8">
            <div className="mr-auto">
              <DrawerTitle className="text-xl font-bold">{sheet?.title}</DrawerTitle>
              <DrawerDescription>{sheet?.desc}</DrawerDescription>
            </div>
            <button aria-label="Close" onClick={() => navigate({ to: "/rm" })} className="rounded-full bg-muted p-2 hover:bg-muted/70"><X className="h-4 w-4" /></button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 pb-10 sm:px-8" data-vaul-no-drag="">{sheet && <Outlet />}</div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
