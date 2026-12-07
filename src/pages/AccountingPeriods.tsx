import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAccountingAccess } from "@/hooks/useAccountingAccess";
import { PAYROLL_STATUS_LABELS } from "@/lib/accountingAccess";
import { MONTH_NAMES, fiscalYearStart } from "@/lib/fiscalYear";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { CalendarRange, Loader2 } from "lucide-react";
import { format } from "date-fns";

const stamp = (iso: string) => format(new Date(iso), "dd/MM/yyyy HH:mm:ss");
const periodLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
};
const statusVariant = (s: string) => (s === "ouverte" ? "default" : s === "cloturee" ? "secondary" : "outline");
const EVENT_LABELS: Record<string, string> = { ouverture: "Ouverture", cloture: "Clôture", reouverture: "Réouverture" };

const AccountingPeriods = () => {
  const qc = useQueryClient();
  const access = useAccountingAccess();
  const orgId = access.data?.organizationId ?? null;
  const canManage = !!access.data?.canManage;
  const isDA = !!access.data?.isDA;
  const allowed = !!access.data?.moduleEnabled && !!access.data?.canView;
  const [params, setParams] = useSearchParams();
  const [newYear, setNewYear] = useState("");
  const [reopen, setReopen] = useState<{ id: string; scope: "paie" | "distribution"; label: string } | null>(null);
  const [reason, setReason] = useState("");

  const yearsQuery = useQuery({
    queryKey: ["fiscal-years", orgId],
    enabled: !!orgId && allowed,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fiscal_years")
        .select("id, label, start_date, end_date")
        .eq("organization_id", orgId!)
        .order("start_date", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });
  const years = yearsQuery.data || [];
  const selectedYear = params.get("exercice") || years[0]?.id || "";

  const periodsQuery = useQuery({
    queryKey: ["payroll-periods", orgId, selectedYear],
    enabled: !!orgId && allowed && !!selectedYear,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payroll_periods")
        .select("id, period_key, period_month, payroll_status, distribution_status, responsible_name, payroll_opened_at, payroll_closed_at, distribution_closed_at")
        .eq("fiscal_year_id", selectedYear)
        .order("period_month");
      if (error) throw error;
      return data || [];
    },
  });

  const eventsQuery = useQuery({
    queryKey: ["payroll-period-events", orgId],
    enabled: !!orgId && allowed,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payroll_period_events")
        .select("id, created_at, period_key, scope, action, actor_name, reason")
        .eq("organization_id", orgId!)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data || [];
    },
  });

  const onError = (e: Error) => toast({ title: "Action refusée", description: e.message, variant: "destructive" });

  const createYear = useMutation({
    mutationFn: async (startYear: number) => {
      const { data, error } = await supabase.rpc("payroll_create_fiscal_year", { _organization_id: orgId!, _start_year: startYear });
      if (error) throw error;
      return data as string;
    },
    onSuccess: (id) => {
      toast({ title: "Exercice fiscal créé", description: "Ses 12 périodes mensuelles sont prêtes à être ouvertes." });
      setNewYear("");
      setParams((p) => { p.set("exercice", id); return p; });
      qc.invalidateQueries({ queryKey: ["fiscal-years", orgId] });
    },
    onError,
  });

  const transition = useMutation({
    mutationFn: async (v: { id: string; scope: string; action: string; reason?: string }) => {
      const { error } = await supabase.rpc("payroll_period_transition", {
        _period_id: v.id, _scope: v.scope, _action: v.action, _reason: v.reason ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Période mise à jour" });
      setReopen(null);
      setReason("");
      qc.invalidateQueries({ queryKey: ["payroll-periods", orgId] });
      qc.invalidateQueries({ queryKey: ["payroll-period-events", orgId] });
    },
    onError,
  });

  if (access.isLoading) {
    return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  if (access.isError || !allowed) {
    return (
      <main className="container mx-auto px-4 py-8">
        <Card><CardContent className="py-10 text-center text-muted-foreground">
          {access.isError ? "Impossible de vérifier vos droits. Rechargez la page." : "Cette section n'est pas disponible pour votre compte."}
        </CardContent></Card>
      </main>
    );
  }

  const existing = new Set(years.map((y) => Number(y.start_date.slice(0, 4))));
  const current = fiscalYearStart();
  const yearOptions = Array.from({ length: 8 }, (_, i) => current + 1 - i).filter((y) => !existing.has(y));
  const periods = periodsQuery.data || [];

  return (
    <main className="container mx-auto px-4 py-8 space-y-6">
      <div>
        <div className="flex items-center gap-3 mb-2">
          <CalendarRange className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold">Exercices et périodes</h1>
        </div>
        <p className="text-muted-foreground">
          L'exercice fiscal court du 1<sup>er</sup> octobre au 30 septembre. La clôture de la paie d'un mois ne ferme pas
          sa distribution : le suivi des paiements reste possible tant que la distribution est ouverte.
        </p>
      </div>

      {!canManage && (
        <p className="text-sm text-muted-foreground border rounded-md px-3 py-2">
          Consultation seule : l'ouverture et la clôture sont réservées au Directeur administratif et aux agents de la Comptabilité.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Exercice fiscal</CardTitle>
          <CardDescription>
            Une fois l'exercice créé, les lignes de paie d'un mois ne peuvent être modifiées que si la période est ouverte.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row gap-4 sm:items-end">
          <div className="space-y-1 sm:w-64">
            <Label>Exercice affiché</Label>
            {yearsQuery.isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            ) : yearsQuery.isError ? (
              <p className="text-sm text-destructive">Impossible de charger les exercices.</p>
            ) : !years.length ? (
              <p className="text-sm text-muted-foreground">Aucun exercice créé.</p>
            ) : (
              <Select value={selectedYear} onValueChange={(v) => setParams((p) => { p.set("exercice", v); return p; })}>
                <SelectTrigger aria-label="Exercice affiché"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {years.map((y) => <SelectItem key={y.id} value={y.id}>Exercice {y.label}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>
          {canManage && (
            <div className="flex gap-2 items-end">
              <div className="space-y-1 w-56">
                <Label>Nouvel exercice</Label>
                <Select value={newYear} onValueChange={setNewYear}>
                  <SelectTrigger aria-label="Nouvel exercice"><SelectValue placeholder="Choisir" /></SelectTrigger>
                  <SelectContent>
                    {yearOptions.map((y) => <SelectItem key={y} value={String(y)}>Exercice {y}-{y + 1}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Button disabled={!newYear || createYear.isPending} onClick={() => createYear.mutate(Number(newYear))}>
                {createYear.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}Créer l'exercice
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {!!selectedYear && (
        <Card>
          <CardHeader><CardTitle>Périodes mensuelles</CardTitle></CardHeader>
          <CardContent>
            {periodsQuery.isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            ) : periodsQuery.isError ? (
              <p className="text-sm text-destructive">Impossible de charger les périodes.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mois</TableHead>
                      <TableHead>Paie</TableHead>
                      <TableHead>Distribution</TableHead>
                      <TableHead>Responsable</TableHead>
                      {canManage && <TableHead className="text-right">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {periods.map((p) => {
                      const label = periodLabel(p.period_key);
                      return (
                        <TableRow key={p.id}>
                          <TableCell className="font-medium whitespace-nowrap">{label}</TableCell>
                          <TableCell>
                            <Badge variant={statusVariant(p.payroll_status)}>{PAYROLL_STATUS_LABELS[p.payroll_status]}</Badge>
                            {p.payroll_closed_at && <div className="text-xs text-muted-foreground mt-1">{stamp(p.payroll_closed_at)}</div>}
                          </TableCell>
                          <TableCell>
                            <Badge variant={statusVariant(p.distribution_status)}>{PAYROLL_STATUS_LABELS[p.distribution_status]}</Badge>
                            {p.distribution_closed_at && <div className="text-xs text-muted-foreground mt-1">{stamp(p.distribution_closed_at)}</div>}
                          </TableCell>
                          <TableCell className="text-sm">{p.responsible_name || "—"}</TableCell>
                          {canManage && (
                            <TableCell className="text-right">
                              <div className="flex flex-wrap justify-end gap-2">
                                {p.payroll_status === "non_ouverte" && (
                                  <Button size="sm" disabled={transition.isPending} onClick={() => transition.mutate({ id: p.id, scope: "paie", action: "ouverture" })}>
                                    Ouvrir la paie
                                  </Button>
                                )}
                                {p.payroll_status === "ouverte" && (
                                  <Button size="sm" variant="outline" disabled={transition.isPending} onClick={() => transition.mutate({ id: p.id, scope: "paie", action: "cloture" })}>
                                    Clôturer la paie
                                  </Button>
                                )}
                                {p.payroll_status === "cloturee" && p.distribution_status === "ouverte" && (
                                  <Button size="sm" variant="outline" disabled={transition.isPending} onClick={() => transition.mutate({ id: p.id, scope: "distribution", action: "cloture" })}>
                                    Clôturer la distribution
                                  </Button>
                                )}
                                {isDA && p.payroll_status === "cloturee" && (
                                  <Button size="sm" variant="ghost" onClick={() => setReopen({ id: p.id, scope: "paie", label })}>
                                    Rouvrir la paie
                                  </Button>
                                )}
                                {isDA && p.distribution_status === "cloturee" && (
                                  <Button size="sm" variant="ghost" onClick={() => setReopen({ id: p.id, scope: "distribution", label })}>
                                    Rouvrir la distribution
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Journal des périodes</CardTitle>
          <CardDescription>Ouvertures, clôtures et réouvertures, avec l'heure du serveur.</CardDescription>
        </CardHeader>
        <CardContent>
          {eventsQuery.isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          ) : eventsQuery.isError ? (
            <p className="text-sm text-destructive">Impossible de charger le journal.</p>
          ) : !(eventsQuery.data || []).length ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Aucune opération enregistrée.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date et heure</TableHead>
                    <TableHead>Période</TableHead>
                    <TableHead>Objet</TableHead>
                    <TableHead>Opération</TableHead>
                    <TableHead>Auteur</TableHead>
                    <TableHead>Motif</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(eventsQuery.data || []).map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="text-sm tabular-nums whitespace-nowrap">{stamp(e.created_at)}</TableCell>
                      <TableCell className="whitespace-nowrap">{periodLabel(e.period_key)}</TableCell>
                      <TableCell>{e.scope === "paie" ? "Paie" : "Distribution"}</TableCell>
                      <TableCell>{EVENT_LABELS[e.action] || e.action}</TableCell>
                      <TableCell>{e.actor_name || "—"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{e.reason || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!reopen} onOpenChange={(o) => { if (!o) { setReopen(null); setReason(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rouvrir {reopen?.scope === "paie" ? "la paie" : "la distribution"} — {reopen?.label}</DialogTitle>
            <DialogDescription>La réouverture est réservée au Directeur administratif et doit être motivée.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            <Label htmlFor="reopen-reason">Motif</Label>
            <Textarea id="reopen-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setReopen(null); setReason(""); }}>Annuler</Button>
            <Button
              disabled={!reason.trim() || transition.isPending}
              onClick={() => reopen && transition.mutate({ id: reopen.id, scope: reopen.scope, action: "reouverture", reason: reason.trim() })}
            >
              {transition.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}Rouvrir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
};

export default AccountingPeriods;
