import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Plus, AlertTriangle, Clock, CheckCircle, FileText, History, Target, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/data-table";
import { RagBadge, StatusBadge, PriorityBadge, ReadinessBadge } from "@/components/ui/rag-badge";
import { MetricCard } from "@/components/ui/stat-card";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { useRequireAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import type { Initiative, Risk, Decision, Milestone, Evaluation, DecisionGate, Assumption, ChangeLog } from "@shared/schema";

const riskSchema = z.object({
  risk: z.string().min(1, "Risk description is required"),
  likelihood: z.coerce.number().min(1).max(5).default(3),
  impact: z.coerce.number().min(1).max(5).default(3),
  mitigation: z.string().optional(),
  owner: z.string().optional(),
  rag: z.enum(["RED", "AMBER", "GREEN"]).default("AMBER"),
});

const decisionSchema = z.object({
  decisionNeeded: z.string().min(1, "Decision is required"),
  options: z.string().optional(),
  recommendation: z.string().optional(),
  decisionOwner: z.string().optional(),
  dueDate: z.string().optional(),
});

export default function InitiativeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useRequireAuth();
  const [, setLocation] = useLocation();
  const [isAddRiskOpen, setIsAddRiskOpen] = useState(false);
  const [isAddDecisionOpen, setIsAddDecisionOpen] = useState(false);
  const { toast } = useToast();

  const isAdmin = user?.role === "SUPER_ADMIN" || user?.role === "ADMIN";

  const { data: initiative, isLoading } = useQuery<Initiative>({
    queryKey: ["/api/initiatives", id],
  });

  const { data: risks } = useQuery<Risk[]>({
    queryKey: ["/api/risks", { initiativeId: id }],
    queryFn: async () => {
      const res = await fetch(`/api/risks?initiativeId=${id}`);
      return res.json();
    },
  });

  const { data: decisions } = useQuery<Decision[]>({
    queryKey: ["/api/decisions", { initiativeId: id }],
    queryFn: async () => {
      const res = await fetch(`/api/decisions?initiativeId=${id}`);
      return res.json();
    },
  });

  const { data: milestones } = useQuery<Milestone[]>({
    queryKey: ["/api/milestones", { initiativeId: id }],
    queryFn: async () => {
      const res = await fetch(`/api/milestones?initiativeId=${id}`);
      return res.json();
    },
  });

  const { data: evaluations } = useQuery<Evaluation[]>({
    queryKey: ["/api/evaluations", { initiativeId: id }],
    queryFn: async () => {
      const res = await fetch(`/api/evaluations?initiativeId=${id}`);
      return res.json();
    },
  });

  const { data: decisionGates } = useQuery<DecisionGate[]>({
    queryKey: ["/api/decision-gates", { initiativeId: id }],
    queryFn: async () => {
      const res = await fetch(`/api/decision-gates?initiativeId=${id}`);
      return res.json();
    },
  });

  const { data: assumptions } = useQuery<Assumption[]>({
    queryKey: ["/api/assumptions", { initiativeId: id }],
    queryFn: async () => {
      const res = await fetch(`/api/assumptions?initiativeId=${id}`);
      return res.json();
    },
  });

  const { data: changeLogs } = useQuery<ChangeLog[]>({
    queryKey: ["/api/change-logs", { entityType: "initiative", entityId: id }],
    queryFn: async () => {
      const res = await fetch(`/api/change-logs?entityType=initiative&entityId=${id}`);
      return res.json();
    },
  });

  const riskForm = useForm({ resolver: zodResolver(riskSchema), defaultValues: { risk: "", likelihood: 3, impact: 3, mitigation: "", owner: "", rag: "AMBER" as const } });
  const decisionForm = useForm({ resolver: zodResolver(decisionSchema), defaultValues: { decisionNeeded: "", options: "", recommendation: "", decisionOwner: "", dueDate: "" } });

  const createRiskMutation = useMutation({
    mutationFn: async (data: z.infer<typeof riskSchema>) => {
      const response = await apiRequest("POST", "/api/risks", { ...data, initiativeId: id });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/risks"] });
      setIsAddRiskOpen(false);
      riskForm.reset();
      toast({ title: "Risk added successfully" });
    },
  });

  const createDecisionMutation = useMutation({
    mutationFn: async (data: z.infer<typeof decisionSchema>) => {
      const response = await apiRequest("POST", "/api/decisions", { ...data, initiativeId: id, dueDate: data.dueDate ? new Date(data.dueDate) : null });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/decisions"] });
      setIsAddDecisionOpen(false);
      decisionForm.reset();
      toast({ title: "Decision added successfully" });
    },
  });

  if (isLoading) {
    return <div className="p-8"><Skeleton className="h-96" /></div>;
  }

  if (!initiative) {
    return (
      <div className="p-8">
        <Card><CardContent className="py-16 text-center">
          <p className="text-muted-foreground">Initiative not found</p>
          <Button variant="link" onClick={() => setLocation("/portfolios")}>Back to Portfolios</Button>
        </CardContent></Card>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      <div>
        <Button variant="ghost" size="sm" className="mb-2" onClick={() => setLocation(`/portfolios/${initiative.portfolioId}`)}>
          <ArrowLeft className="mr-1 h-4 w-4" />Back to Portfolio
        </Button>
        <div className="flex items-center gap-3 flex-wrap">
          <Badge variant="outline" className="font-mono">{initiative.code}</Badge>
          <h1 className="text-3xl font-bold tracking-tight">{initiative.title}</h1>
          <RagBadge status={initiative.rag} />
        </div>
        {initiative.problem && <p className="text-muted-foreground mt-2 max-w-3xl">{initiative.problem}</p>}
      </div>

      <div className="grid gap-4 md:grid-cols-5">
        <MetricCard label="Stage" value={initiative.stage.replace("_", " ")} />
        <MetricCard label="Priority" value={`P${initiative.priority}`} color={initiative.priority <= 2 ? "red" : "default"} />
        <MetricCard label="Readiness" value={`${initiative.readiness}/5`} color={initiative.readiness >= 4 ? "green" : "default"} />
        <MetricCard label="Risks" value={risks?.length || 0} color={(risks?.length || 0) > 3 ? "amber" : "default"} />
        <MetricCard label="Pending Decisions" value={decisions?.filter(d => d.status === "PENDING").length || 0} />
      </div>

      {(initiative.accountable || initiative.responsible || initiative.consulted || initiative.informed) && (
        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4" />RACI Assignment</CardTitle></CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-4">
              <div><span className="text-xs font-medium text-muted-foreground">ACCOUNTABLE</span><p className="mt-1">{initiative.accountable || "-"}</p></div>
              <div><span className="text-xs font-medium text-muted-foreground">RESPONSIBLE</span><p className="mt-1">{initiative.responsible || "-"}</p></div>
              <div><span className="text-xs font-medium text-muted-foreground">CONSULTED</span><p className="mt-1">{initiative.consulted || "-"}</p></div>
              <div><span className="text-xs font-medium text-muted-foreground">INFORMED</span><p className="mt-1">{initiative.informed || "-"}</p></div>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="risks" className="space-y-4">
        <TabsList>
          <TabsTrigger value="risks"><AlertTriangle className="mr-2 h-4 w-4" />Risks ({risks?.length || 0})</TabsTrigger>
          <TabsTrigger value="decisions"><Clock className="mr-2 h-4 w-4" />Decisions ({decisions?.length || 0})</TabsTrigger>
          <TabsTrigger value="milestones"><Target className="mr-2 h-4 w-4" />Milestones ({milestones?.length || 0})</TabsTrigger>
          <TabsTrigger value="gates"><CheckCircle className="mr-2 h-4 w-4" />Gates ({decisionGates?.length || 0})</TabsTrigger>
          <TabsTrigger value="assumptions"><FileText className="mr-2 h-4 w-4" />Assumptions ({assumptions?.length || 0})</TabsTrigger>
          <TabsTrigger value="history"><History className="mr-2 h-4 w-4" />History</TabsTrigger>
        </TabsList>

        <TabsContent value="risks" className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Risk Register</h2>
            {isAdmin && (
              <Dialog open={isAddRiskOpen} onOpenChange={setIsAddRiskOpen}>
                <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />Add Risk</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Add Risk</DialogTitle></DialogHeader>
                  <Form {...riskForm}>
                    <form onSubmit={riskForm.handleSubmit((data) => createRiskMutation.mutate(data))} className="space-y-4">
                      <FormField control={riskForm.control} name="risk" render={({ field }) => (
                        <FormItem><FormLabel>Risk Description</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <div className="grid grid-cols-3 gap-4">
                        <FormField control={riskForm.control} name="likelihood" render={({ field }) => (
                          <FormItem><FormLabel>Likelihood (1-5)</FormLabel><FormControl><Input type="number" min={1} max={5} {...field} /></FormControl></FormItem>
                        )} />
                        <FormField control={riskForm.control} name="impact" render={({ field }) => (
                          <FormItem><FormLabel>Impact (1-5)</FormLabel><FormControl><Input type="number" min={1} max={5} {...field} /></FormControl></FormItem>
                        )} />
                        <FormField control={riskForm.control} name="rag" render={({ field }) => (
                          <FormItem><FormLabel>RAG</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                              <SelectContent>
                                <SelectItem value="GREEN">Green</SelectItem>
                                <SelectItem value="AMBER">Amber</SelectItem>
                                <SelectItem value="RED">Red</SelectItem>
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )} />
                      </div>
                      <FormField control={riskForm.control} name="mitigation" render={({ field }) => (
                        <FormItem><FormLabel>Mitigation</FormLabel><FormControl><Textarea {...field} /></FormControl></FormItem>
                      )} />
                      <FormField control={riskForm.control} name="owner" render={({ field }) => (
                        <FormItem><FormLabel>Owner</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                      )} />
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setIsAddRiskOpen(false)}>Cancel</Button>
                        <Button type="submit" disabled={createRiskMutation.isPending}>Add Risk</Button>
                      </div>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            )}
          </div>
          <Card><CardContent className="p-0">
            <DataTable
              data={risks || []}
              columns={[
                { key: "code", header: "Code", cell: (r) => <span className="font-mono text-xs">{r.code}</span> },
                { key: "risk", header: "Description", cell: (r) => <span className="line-clamp-1">{r.risk}</span> },
                { key: "severity", header: "Severity", cell: (r) => <span className="font-semibold">{r.likelihood * r.impact}</span> },
                { key: "mitigation", header: "Mitigation", cell: (r) => <span className="text-sm text-muted-foreground line-clamp-1">{r.mitigation || "-"}</span> },
                { key: "owner", header: "Owner", cell: (r) => r.owner || "-" },
                { key: "rag", header: "RAG", cell: (r) => <RagBadge status={r.rag} size="sm" /> },
              ]}
              emptyMessage="No risks recorded"
            />
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="decisions" className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Decision Log</h2>
            {isAdmin && (
              <Dialog open={isAddDecisionOpen} onOpenChange={setIsAddDecisionOpen}>
                <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />Add Decision</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Add Decision</DialogTitle></DialogHeader>
                  <Form {...decisionForm}>
                    <form onSubmit={decisionForm.handleSubmit((data) => createDecisionMutation.mutate(data))} className="space-y-4">
                      <FormField control={decisionForm.control} name="decisionNeeded" render={({ field }) => (
                        <FormItem><FormLabel>Decision Needed</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <FormField control={decisionForm.control} name="options" render={({ field }) => (
                        <FormItem><FormLabel>Options</FormLabel><FormControl><Textarea {...field} /></FormControl></FormItem>
                      )} />
                      <FormField control={decisionForm.control} name="recommendation" render={({ field }) => (
                        <FormItem><FormLabel>Recommendation</FormLabel><FormControl><Textarea {...field} /></FormControl></FormItem>
                      )} />
                      <div className="grid grid-cols-2 gap-4">
                        <FormField control={decisionForm.control} name="decisionOwner" render={({ field }) => (
                          <FormItem><FormLabel>Decision Owner</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                        )} />
                        <FormField control={decisionForm.control} name="dueDate" render={({ field }) => (
                          <FormItem><FormLabel>Due Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl></FormItem>
                        )} />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setIsAddDecisionOpen(false)}>Cancel</Button>
                        <Button type="submit" disabled={createDecisionMutation.isPending}>Add Decision</Button>
                      </div>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            )}
          </div>
          <Card><CardContent className="p-0">
            <DataTable
              data={decisions || []}
              columns={[
                { key: "code", header: "Code", cell: (r) => <span className="font-mono text-xs">{r.code}</span> },
                { key: "decisionNeeded", header: "Decision", cell: (r) => <span className="line-clamp-1">{r.decisionNeeded}</span> },
                { key: "recommendation", header: "Recommendation", cell: (r) => <span className="text-sm text-muted-foreground line-clamp-1">{r.recommendation || "-"}</span> },
                { key: "decisionOwner", header: "Owner", cell: (r) => r.decisionOwner || "-" },
                { key: "dueDate", header: "Due", cell: (r) => r.dueDate ? format(new Date(r.dueDate), "dd MMM") : "-" },
                { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
              ]}
              emptyMessage="No decisions recorded"
            />
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="milestones" className="space-y-4">
          <Card><CardContent className="p-0">
            <DataTable
              data={milestones || []}
              columns={[
                { key: "weekLabel", header: "Week", cell: (r) => r.weekLabel },
                { key: "deliverableName", header: "Deliverable", cell: (r) => r.deliverableName },
                { key: "dueDate", header: "Due", cell: (r) => r.dueDate ? format(new Date(r.dueDate), "dd MMM") : "-" },
                { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
                { key: "rag", header: "RAG", cell: (r) => <RagBadge status={r.rag} size="sm" /> },
              ]}
              emptyMessage="No milestones defined"
            />
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="gates" className="space-y-4">
          <div className="space-y-4">
            {decisionGates?.map((gate) => (
              <Card key={gate.id}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base">{gate.gateName}</CardTitle>
                    <StatusBadge status={gate.decisionStatus} />
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {gate.requiredInputs && <div><span className="text-xs font-medium text-muted-foreground">Required Inputs:</span><p className="text-sm">{gate.requiredInputs}</p></div>}
                  {gate.recommendation && <div><span className="text-xs font-medium text-muted-foreground">Recommendation:</span><p className="text-sm">{gate.recommendation}</p></div>}
                  {gate.decisionDate && <p className="text-xs text-muted-foreground">Decided: {format(new Date(gate.decisionDate), "dd MMM yyyy")}</p>}
                </CardContent>
              </Card>
            ))}
            {(!decisionGates || decisionGates.length === 0) && <p className="text-muted-foreground text-center py-8">No decision gates defined</p>}
          </div>
        </TabsContent>

        <TabsContent value="assumptions" className="space-y-4">
          <div className="space-y-4">
            {assumptions?.map((a) => (
              <Card key={a.id}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <p className="font-medium">{a.assumption}</p>
                      {a.validationPlan && <p className="text-sm text-muted-foreground mt-1">Validation: {a.validationPlan}</p>}
                      {a.owner && <p className="text-xs text-muted-foreground mt-1">Owner: {a.owner}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={a.confidence} />
                      <StatusBadge status={a.status} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
            {(!assumptions || assumptions.length === 0) && <p className="text-muted-foreground text-center py-8">No assumptions recorded</p>}
          </div>
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <div className="space-y-3">
            {changeLogs?.map((log) => (
              <div key={log.id} className="flex items-start gap-4 border-l-2 border-muted pl-4 py-2">
                <div className="flex-1">
                  <p className="text-sm"><span className="font-medium">{log.changeType.replace("_", " ")}</span></p>
                  <p className="text-sm text-muted-foreground">{log.previousValue} → {log.newValue}</p>
                  {log.reasonForChange && <p className="text-sm text-muted-foreground mt-1">Reason: {log.reasonForChange}</p>}
                </div>
                <span className="text-xs text-muted-foreground">{format(new Date(log.createdAt), "dd MMM yyyy HH:mm")}</span>
              </div>
            ))}
            {(!changeLogs || changeLogs.length === 0) && <p className="text-muted-foreground text-center py-8">No change history</p>}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
