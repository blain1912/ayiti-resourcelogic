import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAccountingAccess } from "@/hooks/useAccountingAccess";
import { PERMISSION_LABELS } from "@/lib/accountingAccess";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { Loader2, ShieldCheck, UserPlus, UserMinus } from "lucide-react";
import { format } from "date-fns";

const stamp = (iso: string) => format(new Date(iso), "dd/MM/yyyy HH:mm:ss");

const AccountingStaff = () => {
  const qc = useQueryClient();
  const access = useAccountingAccess();
  const orgId = access.data?.organizationId ?? null;
  const canAssign = !!access.data?.canAssignPermissions;
  const allowed = !!access.data?.moduleEnabled && !!access.data?.canView;
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState("");

  const staffQuery = useQuery({
    queryKey: ["accounting-staff", orgId],
    enabled: !!orgId && allowed,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("accounting_staff")
        .select("id, profile_id, is_active, can_register_cheques, can_deliver_cheques, designated_at, profile:profiles(full_name)")
        .eq("organization_id", orgId!)
        .eq("is_active", true)
        .order("designated_at");
      if (error) throw error;
      return data || [];
    },
  });

  const logQuery = useQuery({
    queryKey: ["accounting-permission-log", orgId],
    enabled: !!orgId && allowed,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("accounting_permission_log")
        .select("id, created_at, actor_name, beneficiary_name, permission, action")
        .eq("organization_id", orgId!)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data || [];
    },
  });

  const employeesQuery = useQuery({
    queryKey: ["accounting-designable", orgId],
    enabled: !!orgId && canAssign && open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name")
        .eq("organization_id", orgId!)
        .eq("approval_status", "approved")
        .order("full_name");
      if (error) throw error;
      return data || [];
    },
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["accounting-staff", orgId] });
    qc.invalidateQueries({ queryKey: ["accounting-permission-log", orgId] });
    qc.invalidateQueries({ queryKey: ["accounting-access"] });
  };
  const onError = (e: Error) => toast({ title: "Action refusée", description: e.message, variant: "destructive" });

  const designate = useMutation({
    mutationFn: async (profileId: string) => {
      const { error } = await supabase.rpc("accounting_designate_staff", { _organization_id: orgId!, _profile_id: profileId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Agent désigné à la Comptabilité" });
      setOpen(false);
      setSelected("");
      refresh();
    },
    onError,
  });

  const setPermission = useMutation({
    mutationFn: async (v: { profileId: string; permission: string; granted: boolean }) => {
      const { error } = await supabase.rpc("accounting_set_permission", {
        _organization_id: orgId!, _profile_id: v.profileId, _permission: v.permission, _granted: v.granted,
      });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast({ title: v.granted ? "Droit accordé" : "Droit révoqué", description: PERMISSION_LABELS[v.permission] });
      refresh();
    },
    onError,
  });

  const revoke = useMutation({
    mutationFn: async (profileId: string) => {
      const { error } = await supabase.rpc("accounting_revoke_staff", { _organization_id: orgId!, _profile_id: profileId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Agent retiré de la Comptabilité" });
      refresh();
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

  const staff = staffQuery.data || [];
  const designatedIds = new Set(staff.map((s) => s.profile_id));
  const busy = setPermission.isPending || revoke.isPending;

  return (
    <main className="container mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <ShieldCheck className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold">Habilitations Comptabilité</h1>
          </div>
          <p className="text-muted-foreground">
            Agents désignés nommément par le Directeur administratif. Les droits d'enregistrement et de remise des
            chèques sont accordés séparément ; aucun droit n'est automatique.
          </p>
        </div>
        {canAssign && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2"><UserPlus className="h-4 w-4" />Désigner un agent</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Désigner un agent de la Comptabilité</DialogTitle>
                <DialogDescription>
                  L'agent pourra gérer les états de paie. Les droits sur les chèques restent à accorder séparément.
                </DialogDescription>
              </DialogHeader>
              <Select value={selected} onValueChange={setSelected}>
                <SelectTrigger aria-label="Agent"><SelectValue placeholder={employeesQuery.isLoading ? "Chargement…" : "Choisir un agent"} /></SelectTrigger>
                <SelectContent className="max-h-72">
                  {(employeesQuery.data || []).filter((e) => !designatedIds.has(e.id)).map((e) => (
                    <SelectItem key={e.id} value={e.id}>{e.full_name || "Sans nom"}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {employeesQuery.isError && <p className="text-sm text-destructive">Impossible de charger la liste des agents.</p>}
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
                <Button disabled={!selected || designate.isPending} onClick={() => designate.mutate(selected)}>
                  {designate.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}Désigner
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {!canAssign && (
        <p className="text-sm text-muted-foreground border rounded-md px-3 py-2">
          Consultation seule : seul le Directeur administratif peut désigner un agent, accorder ou révoquer un droit.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Agents de la Comptabilité</CardTitle>
          <CardDescription>{staff.length} agent(s) désigné(s)</CardDescription>
        </CardHeader>
        <CardContent>
          {staffQuery.isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          ) : staffQuery.isError ? (
            <p className="text-sm text-destructive">Impossible de charger les agents désignés.</p>
          ) : !staff.length ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Aucun agent désigné pour le moment.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Agent</TableHead>
                    <TableHead>Désigné le</TableHead>
                    <TableHead>Enregistrement des chèques</TableHead>
                    <TableHead>Remise des chèques</TableHead>
                    {canAssign && <TableHead className="text-right">Action</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staff.map((s) => {
                    const name = (s.profile as { full_name: string | null } | null)?.full_name || "Sans nom";
                    return (
                      <TableRow key={s.id}>
                        <TableCell className="font-medium">{name}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{stamp(s.designated_at)}</TableCell>
                        <TableCell>
                          <Switch
                            aria-label={`Enregistrement des chèques — ${name}`}
                            checked={s.can_register_cheques}
                            disabled={!canAssign || busy}
                            onCheckedChange={(v) => setPermission.mutate({ profileId: s.profile_id, permission: "enregistrement_cheques", granted: v })}
                          />
                        </TableCell>
                        <TableCell>
                          <Switch
                            aria-label={`Remise des chèques — ${name}`}
                            checked={s.can_deliver_cheques}
                            disabled={!canAssign || busy}
                            onCheckedChange={(v) => setPermission.mutate({ profileId: s.profile_id, permission: "remise_cheques", granted: v })}
                          />
                        </TableCell>
                        {canAssign && (
                          <TableCell className="text-right">
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive gap-1" disabled={busy}>
                                  <UserMinus className="h-4 w-4" />Retirer
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Retirer {name} de la Comptabilité ?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Tous ses droits sur la paie et les chèques seront révoqués immédiatement. L'opération est consignée au journal.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Annuler</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => revoke.mutate(s.profile_id)}>Retirer</AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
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

      <Card>
        <CardHeader>
          <CardTitle>Journal des attributions et révocations</CardTitle>
          <CardDescription>Horodatage du serveur. Ce journal ne peut être ni modifié ni supprimé.</CardDescription>
        </CardHeader>
        <CardContent>
          {logQuery.isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          ) : logQuery.isError ? (
            <p className="text-sm text-destructive">Impossible de charger le journal.</p>
          ) : !(logQuery.data || []).length ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Aucune opération enregistrée.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date et heure</TableHead>
                    <TableHead>Acteur</TableHead>
                    <TableHead>Bénéficiaire</TableHead>
                    <TableHead>Droit</TableHead>
                    <TableHead>Opération</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(logQuery.data || []).map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="text-sm tabular-nums whitespace-nowrap">{stamp(l.created_at)}</TableCell>
                      <TableCell>{l.actor_name || "—"}</TableCell>
                      <TableCell>{l.beneficiary_name || "—"}</TableCell>
                      <TableCell>{PERMISSION_LABELS[l.permission] || l.permission}</TableCell>
                      <TableCell>
                        <Badge variant={l.action === "accorde" ? "default" : "destructive"}>
                          {l.action === "accorde" ? "Accordé" : "Révoqué"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
};

export default AccountingStaff;
