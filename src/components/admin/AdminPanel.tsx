import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "@tanstack/react-router";
import { X, Wallet, ArrowRight, Settings, Users, BarChart3, FileSpreadsheet, FileText, Loader2, FolderKanban, ArrowLeft, HandHeart } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getSupabaseClient } from "@/lib/supabase/database";
import RoleSettings from "@/components/admin/RoleSettings";
import ProjectsView from "@/components/dashboard/ProjectsView";
import { useStaffRoles } from "@/lib/rm/data";
import { moduleAccess } from "@/lib/module-access";
import ChurchSettingsForm from "@/components/dashboard/ChurchSettingsForm";
import { Button } from "@/components/ui/button";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

type Tab = "settings" | "users" | "analytics" | "projects";
type Range = "week" | "month" | "quarter";
type Category = "Members" | "Students" | "Regulars" | "Visitors";

interface UserRow {
  full_name: string;
  phone: string;
  pledge: number;
  contribution: number;
}

interface AdminExportData {
  sections: Record<Category, UserRow[]>;
  guestTotal: number;
  guestCount: number;
}

const CATEGORY_ORDER: Category[] = ["Members", "Students", "Regulars", "Visitors"];

const roleToCategory = (role: string | null | undefined): Category => {
  const r = (role || "").toLowerCase();
  if (r === "student") return "Students";
  if (r === "regular") return "Regulars";
  if (r === "visitor") return "Visitors";
  // member, church_member, admin, super_admin, user, etc.
  return "Members";
};

const useAdminUserData = (enabled: boolean) => {
  return useQuery({
    queryKey: ["admin-user-export"],
    enabled,
    queryFn: async (): Promise<AdminExportData> => {
      const client = getSupabaseClient();
      const year = new Date().getFullYear();
      const [profilesRes, pledgesRes, contribsRes] = await Promise.all([
        client.from("profiles").select("id, full_name, phone, member_status"),
        client.from("pledges").select("user_id, pledge_amount, year").eq("year", year),
        client.from("contributions").select("user_id, amount, status").eq("status", "completed"),
      ]);
      for (const result of [profilesRes, pledgesRes, contribsRes]) { if (result.error) throw result.error; }
      const profiles = profilesRes.data ?? [];
      const pledges = pledgesRes.data ?? [];
      const contribs = contribsRes.data ?? [];
      const pledgeMap = new Map<string, number>();
      pledges.forEach((p: any) => {
        pledgeMap.set(p.user_id, Number(p.pledge_amount || 0));
      });
      const contribMap = new Map<string, number>();
      let guestTotal = 0;
      let guestCount = 0;
      contribs.forEach((c: any) => {
        if (!c.user_id) {
          guestTotal += Number(c.amount || 0);
          guestCount += 1;
        } else {
          contribMap.set(c.user_id, (contribMap.get(c.user_id) || 0) + Number(c.amount || 0));
        }
      });
      const sections: Record<Category, UserRow[]> = {
        Members: [], Students: [], Regulars: [], Visitors: [],
      };
      profiles.forEach((p: any) => {
        sections[roleToCategory(p.member_status)].push({
          full_name: p.full_name || "—",
          phone: p.phone || "—",
          pledge: pledgeMap.get(p.id) || 0,
          contribution: contribMap.get(p.id) || 0,
        });
      });
      return { sections, guestTotal, guestCount };
    },
    staleTime: 30_000,
  });
};

const useAdminContributionSeries = (enabled: boolean) => {
  return useQuery({
    queryKey: ["admin-contributions-series"],
    enabled,
    queryFn: async () => {
      const client = getSupabaseClient();
      const { data, error } = await client
        .from("contributions")
        .select("amount, created_at, status")
        .eq("status", "completed");
      if (error) throw error;
      return (data ?? []).map((c: any) => ({
        amount: Number(c.amount || 0),
        date: new Date(c.created_at),
      }));
    },
    staleTime: 30_000,
  });
};

const aggregate = (
  items: { amount: number; date: Date }[],
  range: Range
) => {
  const now = new Date();
  const buckets = new Map<string, number>();
  const order: string[] = [];

  const pushBucket = (key: string) => {
    if (!buckets.has(key)) {
      buckets.set(key, 0);
      order.push(key);
    }
  };

  if (range === "week") {
    // last 7 days
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toLocaleDateString("en-US", { weekday: "short" });
      pushBucket(key);
    }
    items.forEach(({ amount, date }) => {
      const diff = (now.getTime() - date.getTime()) / 86400000;
      if (diff <= 7 && diff >= 0) {
        const key = date.toLocaleDateString("en-US", { weekday: "short" });
        if (buckets.has(key)) buckets.set(key, (buckets.get(key) || 0) + amount);
      }
    });
  } else if (range === "month") {
    // last 4 weeks
    for (let i = 3; i >= 0; i--) pushBucket(`Wk ${4 - i}`);
    items.forEach(({ amount, date }) => {
      const diffDays = Math.floor((now.getTime() - date.getTime()) / 86400000);
      if (diffDays < 28 && diffDays >= 0) {
        const wk = 4 - Math.floor(diffDays / 7);
        const key = `Wk ${wk}`;
        if (buckets.has(key)) buckets.set(key, (buckets.get(key) || 0) + amount);
      }
    });
  } else {
    // quarter: last 3 months
    for (let i = 2; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleDateString("en-US", { month: "short" });
      pushBucket(key);
    }
    items.forEach(({ amount, date }) => {
      const monthsDiff =
        (now.getFullYear() - date.getFullYear()) * 12 + (now.getMonth() - date.getMonth());
      if (monthsDiff >= 0 && monthsDiff < 3) {
        const key = date.toLocaleDateString("en-US", { month: "short" });
        if (buckets.has(key)) buckets.set(key, (buckets.get(key) || 0) + amount);
      }
    });
  }

  return order.map((k) => ({ label: k, amount: buckets.get(k) || 0 }));
};

const buildSummary = (data: AdminExportData) => {
  return CATEGORY_ORDER.map((cat) => {
    const rows = data.sections[cat];
    const pledge = rows.reduce((s, r) => s + r.pledge, 0);
    const contribution = rows.reduce((s, r) => s + r.contribution, 0);
    return { cat, count: rows.length, pledge, contribution };
  });
};

const loadLogoDataUrl = async (): Promise<string | null> => {
  try {
    const res = await fetch("/sdaLogo.png");
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

const exportPDF = async (data: AdminExportData) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;

  // Hero section — dark navy band with gold accent line
  const heroHeight = 70;
  doc.setFillColor(22, 56, 74); // #16384a
  doc.rect(0, 0, pageWidth, heroHeight, "F");
  doc.setFillColor(217, 163, 0); // #d9a300
  doc.rect(0, heroHeight, pageWidth, 2.5, "F");

  const logoDataUrl = await loadLogoDataUrl();
  let heroY = 12;
  if (logoDataUrl) {
    const logoSize = 22;
    doc.addImage(logoDataUrl, "PNG", centerX - logoSize / 2, heroY, logoSize, logoSize);
    heroY += logoSize + 6;
  } else {
    heroY += 10;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text("Seventh Day Adventist Church", centerX, heroY, { align: "center" });
  heroY += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(230, 230, 230);
  doc.text("Chuo Kikuu", centerX, heroY, { align: "center" });
  heroY += 8;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text("Resource Mobilization Contribution Report", centerX, heroY, { align: "center" });

  // Meta line below hero
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(120, 120, 120);
  doc.text(`Generated: ${new Date().toLocaleString()}`, centerX, heroHeight + 10, { align: "center" });
  doc.setTextColor(0, 0, 0);

  let cursorY = heroHeight + 18;


  CATEGORY_ORDER.forEach((cat) => {
    const rows = data.sections[cat];
    doc.setFontSize(12);
    doc.setTextColor(30, 58, 95);
    doc.text(`${cat} (${rows.length})`, 14, cursorY);
    cursorY += 4;

    autoTable(doc, {
      startY: cursorY,
      head: [["Full Name", "Phone", "Pledge (TZS)", "Contribution (TZS)"]],
      body: rows.length
        ? rows.map((r) => [
            r.full_name,
            r.phone,
            r.pledge.toLocaleString(),
            r.contribution.toLocaleString(),
          ])
        : [["—", "—", "—", "—"]],
      foot: [[
        "Subtotal",
        "",
        rows.reduce((s, r) => s + r.pledge, 0).toLocaleString(),
        rows.reduce((s, r) => s + r.contribution, 0).toLocaleString(),
      ]],
      headStyles: { fillColor: [30, 58, 95] },
      footStyles: { fillColor: [212, 160, 23], textColor: 20, fontStyle: "bold" },
      styles: { fontSize: 9 },
      margin: { left: 14, right: 14 },
    });
    cursorY = (doc as any).lastAutoTable.finalY + 8;
    if (cursorY > 260) {
      doc.addPage();
      cursorY = 20;
    }
  });

  // Guest anonymous contributions (visitors/regulars who didn't sign up)
  if (data.guestCount > 0) {
    doc.setFontSize(12);
    doc.setTextColor(30, 58, 95);
    doc.text(`Guest Contributions — Anonymous (${data.guestCount})`, 14, cursorY);
    cursorY += 4;
    autoTable(doc, {
      startY: cursorY,
      head: [["Description", "Count", "Total (TZS)"]],
      body: [["Visitors & Regulars (unregistered)", String(data.guestCount), data.guestTotal.toLocaleString()]],
      headStyles: { fillColor: [30, 58, 95] },
      styles: { fontSize: 9 },
      margin: { left: 14, right: 14 },
    });
    cursorY = (doc as any).lastAutoTable.finalY + 8;
  }

  // Grand total
  const allRows = CATEGORY_ORDER.flatMap((c) => data.sections[c]);
  const grandPledge = allRows.reduce((s, r) => s + r.pledge, 0);
  const grandContrib = allRows.reduce((s, r) => s + r.contribution, 0) + data.guestTotal;
  if (cursorY > 260) { doc.addPage(); cursorY = 20; }
  autoTable(doc, {
    startY: cursorY,
    head: [["Grand Total", "Pledge (TZS)", "Contribution (TZS)"]],
    body: [["All categories", grandPledge.toLocaleString(), grandContrib.toLocaleString()]],
    headStyles: { fillColor: [212, 160, 23], textColor: 20 },
    styles: { fontSize: 10, fontStyle: "bold" },
    margin: { left: 14, right: 14 },
  });

  doc.save(`resource-mobilization-contribution-report-${new Date().toISOString().slice(0, 10)}.pdf`);
};

const exportExcel = (data: AdminExportData) => {
  const wb = XLSX.utils.book_new();

  // Summary sheet
  const summary = buildSummary(data);
  const summaryAoa: (string | number)[][] = [
    ["Category", "People", "Pledge (TZS)", "Contribution (TZS)"],
    ...summary.map((s) => [s.cat, s.count, s.pledge, s.contribution]),
    ["Guest (Anonymous)", data.guestCount, 0, data.guestTotal],
    [
      "Grand Total",
      summary.reduce((s, x) => s + x.count, 0) + data.guestCount,
      summary.reduce((s, x) => s + x.pledge, 0),
      summary.reduce((s, x) => s + x.contribution, 0) + data.guestTotal,
    ],
  ];
  const summaryWs = XLSX.utils.aoa_to_sheet(summaryAoa);
  summaryWs["!cols"] = [{ wch: 22 }, { wch: 10 }, { wch: 18 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, summaryWs, "Summary");

  // One sheet per category
  CATEGORY_ORDER.forEach((cat) => {
    const rows = data.sections[cat];
    const aoa: (string | number)[][] = [
      ["Full Name", "Phone", "Pledge (TZS)", "Contribution (TZS)"],
      ...rows.map((r) => [r.full_name, r.phone, r.pledge, r.contribution]),
      [
        "Subtotal",
        "",
        rows.reduce((s, r) => s + r.pledge, 0),
        rows.reduce((s, r) => s + r.contribution, 0),
      ],
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [{ wch: 28 }, { wch: 16 }, { wch: 18 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, ws, cat);
  });

  XLSX.writeFile(wb, `resource-mobilization-contribution-report-${new Date().toISOString().slice(0, 10)}.xlsx`);
};

interface Props {
  open: boolean;
  onClose: () => void;
}

const AdminPanel = ({ open, onClose }: Props) => {
  const { data: me } = useStaffRoles();
  const access = moduleAccess(me?.roles ?? []);
  const [view, setView] = useState<"modules" | "resource" | "roles">("modules");
  const [tab, setTab] = useState<Tab>("settings");
  const [range, setRange] = useState<Range>("week");
  const usersQuery = useAdminUserData(open && access.resource && view === "resource" && tab === "users");
  const seriesQuery = useAdminContributionSeries(open && access.resource && view === "resource" && tab === "analytics");

  const chartData = useMemo(
    () => (seriesQuery.data ? aggregate(seriesQuery.data, range) : []),
    [seriesQuery.data, range]
  );

  const totalForRange = chartData.reduce((s, d) => s + d.amount, 0);

  const tabs: { id: Tab; label: string; icon: any }[] = [
    { id: "settings", label: "Church Settings", icon: Settings },
    { id: "users", label: "Export Users", icon: Users },
    { id: "analytics", label: "Contribution Trends", icon: BarChart3 },
    { id: "projects", label: "Church Projects", icon: FolderKanban },
  ];

  return (
    <AnimatePresence>
      {open && access.panel && (
        <motion.div
          className="fixed inset-0 z-[100] grid min-h-dvh overflow-y-auto bg-church-blue-dark/70 p-3 backdrop-blur-sm sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="treasury-panel relative m-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl shadow-2xl sm:max-h-[calc(100dvh-3rem)] sm:rounded-3xl"
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between p-4 sm:p-5 border-b border-foreground/10">
              <div className="flex items-center gap-2 text-foreground">
                <Settings className="w-5 h-5" />
                <h2 className="font-semibold text-lg">{view === "resource" ? "Resource Mobilization" : view === "roles" ? "Settings" : "Admin Panel"}</h2>
              </div>
              <Button variant="ghost" size="icon"
                onClick={onClose}
                aria-label="Close"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-foreground/20 bg-background/30 text-foreground hover:bg-foreground/10"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            {view !== "modules" && (
              <div className="px-4 pt-3 sm:px-5"><Button variant="ghost" size="sm" onClick={() => setView("modules")}><ArrowLeft className="size-4" />Admin Panel</Button></div>
            )}
            {view === "modules" && (
              <div className="space-y-3 overflow-y-auto p-4 sm:p-5">
                {access.treasury && <Button asChild variant="outline" className="h-auto w-full justify-start gap-3 whitespace-normal p-4 text-left">
                  <Link to="/rm" onClick={onClose}>
                    <Wallet className="size-6 shrink-0 text-gold" />
                    <span className="min-w-0 flex-1"><span className="block font-semibold">Treasury</span><span className="block text-xs font-normal text-muted-foreground">Offerings &amp; Financial Reports</span></span>
                    <ArrowRight className="size-4 shrink-0" />
                  </Link>
                </Button>}
                {access.resource && <Button variant="outline" className="h-auto w-full justify-start gap-3 whitespace-normal p-4 text-left" onClick={() => setView("resource")}>
                  <HandHeart className="size-6 shrink-0 text-emerald-light" />
                  <span className="min-w-0 flex-1"><span className="block font-semibold">Resource Mobilization</span><span className="block text-xs font-normal text-muted-foreground">Church Settings, Exports, Trends &amp; Projects</span></span>
                  <ArrowRight className="size-4 shrink-0" />
                </Button>}
                {access.superadmin && <Button variant="outline" className="h-auto w-full justify-start gap-3 whitespace-normal p-4 text-left" onClick={() => setView("roles")}>
                  <Settings className="size-6 shrink-0 text-silver" />
                  <span className="min-w-0 flex-1"><span className="block font-semibold">Settings</span><span className="block text-xs font-normal text-muted-foreground">Module Roles</span></span>
                  <ArrowRight className="size-4 shrink-0" />
                </Button>}
              </div>
            )}
            {view === "resource" && access.resource && <div className="grid shrink-0 grid-cols-2 gap-2 px-4 pt-3 sm:px-5">
              {tabs.map((t) => {
                const Icon = t.icon;
                return <Button key={t.id} variant={tab === t.id ? "default" : "outline"} onClick={() => setTab(t.id)} className="h-auto min-h-11 whitespace-normal px-2 text-xs"><Icon className="size-4 shrink-0" />{t.label}</Button>;
              })}
            </div>}

            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
              {view === "roles" && access.superadmin && <RoleSettings />}
              {view === "resource" && access.resource && <>
              {tab === "settings" && <ChurchSettingsForm />}
              {tab === "projects" && <ProjectsView userId={me?.userId ?? ""} isAdmin={access.resource} />}

              {tab === "users" && (
                <div className="space-y-4">
                  <div className="text-foreground">
                    <p className="font-semibold">Export Resource Mobilization Contribution Report</p>
                    <p className="text-xs text-foreground/60">
                      Documents are grouped into Members, Students, Regulars & Visitors with name, phone, pledge and contribution.
                    </p>
                  </div>

                  {usersQuery.error ? <p role="alert" className="text-destructive">Unable to load contribution report.</p> : usersQuery.isLoading ? (
                    <div className="p-8 flex justify-center">
                      <Loader2 className="w-6 h-6 animate-spin text-foreground" />
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {CATEGORY_ORDER.map((cat) => {
                          const count = usersQuery.data?.sections[cat].length ?? 0;
                          return (
                            <div key={cat} className="rounded-xl border border-foreground/10 bg-foreground/5 p-3 text-foreground">
                              <p className="text-xs text-foreground/60">{cat}</p>
                              <p className="text-xl font-bold">{count}</p>
                            </div>
                          );
                        })}
                      </div>

                      {(usersQuery.data?.guestCount ?? 0) > 0 && (
                        <div className="rounded-xl border border-foreground/10 bg-foreground/5 p-3 text-foreground text-sm">
                          <span className="text-foreground/60">Guest contributions (anonymous): </span>
                          <span className="font-semibold">
                            {usersQuery.data?.guestCount} · TZS{" "}
                            {usersQuery.data?.guestTotal.toLocaleString()}
                          </span>
                        </div>
                      )}

                      <div className="flex gap-2">
                        <Button
                          onClick={() => usersQuery.data && exportPDF(usersQuery.data)}
                          disabled={!usersQuery.data}
                          className="flex-1 bg-destructive/20 hover:bg-destructive/30 text-foreground border border-destructive/40"
                        >
                          <FileText className="w-4 h-4 mr-2" />
                          Download PDF
                        </Button>
                        <Button
                          onClick={() => usersQuery.data && exportExcel(usersQuery.data)}
                          disabled={!usersQuery.data}
                          className="flex-1 bg-emerald/20 hover:bg-emerald/30 text-foreground border border-emerald-light/40"
                        >
                          <FileSpreadsheet className="w-4 h-4 mr-2" />
                          Download Excel
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )}


              {tab === "analytics" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="text-foreground">
                      <p className="font-semibold">Church Contribution Trends</p>
                      <p className="text-xs text-foreground/60">
                        Aggregate totals only — no individual data shown
                      </p>
                    </div>
                    <div className="flex gap-1 bg-foreground/5 rounded-lg p-1">
                      {(["week", "month", "quarter"] as Range[]).map((r) => (
                        <button
                          key={r}
                          onClick={() => setRange(r)}
                          className={`px-3 py-1.5 text-xs rounded-md capitalize transition-colors ${
                            range === r
                              ? "bg-gold text-primary-foreground font-semibold"
                              : "text-foreground/70 hover:text-foreground"
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-foreground/10 bg-foreground/5 p-4">
                    <p className="text-xs text-foreground/60 mb-1">Total for selected range</p>
                    <p className="text-2xl font-bold text-gold-light">
                      TZS {totalForRange.toLocaleString()}
                    </p>
                  </div>

                  <div className="rounded-xl border border-foreground/10 bg-foreground/5 p-4 h-72">
                    {seriesQuery.error ? <p role="alert" className="text-destructive">Unable to load contribution trends.</p> : seriesQuery.isLoading ? (
                      <div className="h-full flex items-center justify-center">
                        <Loader2 className="w-6 h-6 animate-spin text-foreground" />
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                          <XAxis dataKey="label" stroke="var(--color-muted-foreground)" fontSize={12} />
                          <YAxis stroke="var(--color-muted-foreground)" fontSize={12} />
                          <Tooltip
                            contentStyle={{
                              background: "var(--color-background)",
                              border: "1px solid var(--color-border)",
                              borderRadius: 8,
                              color: "var(--color-foreground)",
                            }}
                            formatter={(v: any) => [`TZS ${Number(v).toLocaleString()}`, "Amount"]}
                          />
                          <Bar dataKey="amount" fill="var(--color-gold)" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>
              )}
              </>}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default AdminPanel;
