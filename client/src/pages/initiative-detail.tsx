import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams, Link } from "wouter";
import { ArrowLeft, Plus, AlertTriangle, Clock, CheckCircle, FileText, History, Target, Users, Edit, Trash2, Loader2, ClipboardCheck, ExternalLink, Shield, Download } from "lucide-react";
import { InitiativeGovernanceTab } from "@/components/initiative-governance-tab";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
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
  isMitigated: z.boolean().default(false),
});

const decisionSchema = z.object({
  decisionNeeded: z.string().min(1, "Decision is required"),
  options: z.string().optional(),
  recommendation: z.string().optional(),
  decisionOwner: z.string().optional(),
  dueDate: z.string().optional(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "DEFERRED"]).default("PENDING"),
  sourceMeetingId: z.string().optional(),
});

const milestoneSchema = z.object({
  weekLabel: z.string().min(1, "Week label is required"),
  deliverableName: z.string().min(1, "Deliverable name is required"),
  dueDate: z.string().optional(),
  status: z.enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "DELAYED"]).default("NOT_STARTED"),
  rag: z.enum(["RED", "AMBER", "GREEN"]).default("GREEN"),
});

const gateSchema = z.object({
  gateName: z.string().min(1, "Gate name is required"),
  requiredInputs: z.string().optional(),
  recommendation: z.string().optional(),
  decisionStatus: z.enum(["PENDING", "APPROVED", "REJECTED", "CONDITIONAL"]).default("PENDING"),
  decisionDate: z.string().optional(),
});

const assumptionSchema = z.object({
  assumption: z.string().min(1, "Assumption is required"),
  validationPlan: z.string().optional(),
  owner: z.string().optional(),
  confidence: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  status: z.enum(["OPEN", "VALIDATED", "INVALIDATED"]).default("OPEN"),
});

const evaluationSchema = z.object({
  title: z.string().min(1, "Title is required"),
  evaluationType: z.enum(["PRODUCT", "VENDOR", "TECHNOLOGY", "SERVICE"]).default("PRODUCT"),
  notes: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export default function InitiativeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useRequireAuth();
  const [, setLocation] = useLocation();
  const [isAddRiskOpen, setIsAddRiskOpen] = useState(false);
  const [isAddDecisionOpen, setIsAddDecisionOpen] = useState(false);
  const [isAddMilestoneOpen, setIsAddMilestoneOpen] = useState(false);
  const [isAddGateOpen, setIsAddGateOpen] = useState(false);
  const [isAddAssumptionOpen, setIsAddAssumptionOpen] = useState(false);
  const [isAddEvaluationOpen, setIsAddEvaluationOpen] = useState(false);
  
  const [editingRisk, setEditingRisk] = useState<Risk | null>(null);
  const [editingDecision, setEditingDecision] = useState<Decision | null>(null);
  const [editingMilestone, setEditingMilestone] = useState<Milestone | null>(null);
  const [editingGate, setEditingGate] = useState<DecisionGate | null>(null);
  const [editingAssumption, setEditingAssumption] = useState<Assumption | null>(null);
  const [editingEvaluation, setEditingEvaluation] = useState<Evaluation | null>(null);
  
  const [deleteRiskId, setDeleteRiskId] = useState<string | null>(null);
  const [deleteEvaluationId, setDeleteEvaluationId] = useState<string | null>(null);
  const [deleteDecisionId, setDeleteDecisionId] = useState<string | null>(null);
  const [deleteMilestoneId, setDeleteMilestoneId] = useState<string | null>(null);
  const [deleteGateId, setDeleteGateId] = useState<string | null>(null);
  const [deleteAssumptionId, setDeleteAssumptionId] = useState<string | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const { toast } = useToast();

  const isAdmin = user?.role === "SUPER_ADMIN" || user?.role === "ADMIN";
  const isSuperAdmin = user?.role === "SUPER_ADMIN";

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

  const { data: meetings } = useQuery<any[]>({
    queryKey: ["/api/meetings", { initiativeId: id }],
    queryFn: async () => {
      const res = await fetch(`/api/meetings?initiativeId=${id}`);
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

  const updateInitiativeStatusMutation = useMutation({
    mutationFn: async (status: "DRAFT" | "ACTIVE" | "COMPLETED") => {
      const response = await apiRequest("PATCH", `/api/initiatives/${id}`, { status });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", id] });
      toast({ title: "Initiative status updated" });
    },
    onError: () => {
      toast({ title: "Failed to update status", variant: "destructive" });
    },
  });

  const riskForm = useForm({ resolver: zodResolver(riskSchema), defaultValues: { risk: "", likelihood: 3, impact: 3, mitigation: "", owner: "", rag: "AMBER" as const, isMitigated: false } });
  const decisionForm = useForm({ resolver: zodResolver(decisionSchema), defaultValues: { decisionNeeded: "", options: "", recommendation: "", decisionOwner: "", dueDate: "", status: "PENDING" as const, sourceMeetingId: "" } });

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

  const milestoneForm = useForm({ resolver: zodResolver(milestoneSchema), defaultValues: { weekLabel: "", deliverableName: "", dueDate: "", status: "NOT_STARTED" as const, rag: "GREEN" as const } });
  const gateForm = useForm({ resolver: zodResolver(gateSchema), defaultValues: { gateName: "", requiredInputs: "", recommendation: "", decisionStatus: "PENDING" as const, decisionDate: "" } });
  const assumptionForm = useForm({ resolver: zodResolver(assumptionSchema), defaultValues: { assumption: "", validationPlan: "", owner: "", confidence: "MEDIUM" as const, status: "OPEN" as const } });
  const evaluationForm = useForm({ resolver: zodResolver(evaluationSchema), defaultValues: { title: "", evaluationType: "PRODUCT" as const, notes: "", startDate: "", endDate: "" } });

  const createEvaluationMutation = useMutation({
    mutationFn: async (data: z.infer<typeof evaluationSchema>) => {
      const response = await apiRequest("POST", "/api/evaluations", {
        ...data,
        initiativeId: id,
        portfolioId: initiative?.portfolioId,
        startDate: data.startDate ? new Date(data.startDate) : null,
        endDate: data.endDate ? new Date(data.endDate) : null,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/evaluations"] });
      setIsAddEvaluationOpen(false);
      evaluationForm.reset();
      toast({ title: "Evaluation created successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Failed to create evaluation" });
    },
  });

  const editRiskForm = useForm({ resolver: zodResolver(riskSchema), defaultValues: { risk: "", likelihood: 3, impact: 3, mitigation: "", owner: "", rag: "AMBER" as const, isMitigated: false } });
  const editDecisionForm = useForm({ resolver: zodResolver(decisionSchema), defaultValues: { decisionNeeded: "", options: "", recommendation: "", decisionOwner: "", dueDate: "", status: "PENDING" as const, sourceMeetingId: "" } });
  const editMilestoneForm = useForm({ resolver: zodResolver(milestoneSchema), defaultValues: { weekLabel: "", deliverableName: "", dueDate: "", status: "NOT_STARTED" as const, rag: "GREEN" as const } });
  const editGateForm = useForm({ resolver: zodResolver(gateSchema), defaultValues: { gateName: "", requiredInputs: "", recommendation: "", decisionStatus: "PENDING" as const, decisionDate: "" } });
  const editAssumptionForm = useForm({ resolver: zodResolver(assumptionSchema), defaultValues: { assumption: "", validationPlan: "", owner: "", confidence: "MEDIUM" as const, status: "OPEN" as const } });
  const editEvaluationForm = useForm({ resolver: zodResolver(evaluationSchema), defaultValues: { title: "", evaluationType: "PRODUCT" as const, notes: "", startDate: "", endDate: "" } });

  const updateEvaluationMutation = useMutation({
    mutationFn: async (data: z.infer<typeof evaluationSchema> & { id: string }) => {
      const { id: evaluationId, ...rest } = data;
      const response = await apiRequest("PATCH", `/api/evaluations/${evaluationId}`, {
        ...rest,
        startDate: rest.startDate ? new Date(rest.startDate) : null,
        endDate: rest.endDate ? new Date(rest.endDate) : null,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/evaluations"] });
      setEditingEvaluation(null);
      toast({ title: "Evaluation updated successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Failed to update evaluation" });
    },
  });

  const deleteEvaluationMutation = useMutation({
    mutationFn: async (evaluationId: string) => {
      await apiRequest("DELETE", `/api/evaluations/${evaluationId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/evaluations"] });
      setDeleteEvaluationId(null);
      toast({ title: "Evaluation deleted successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Failed to delete evaluation" });
    },
  });

  const handleEditEvaluation = (evaluation: Evaluation) => {
    (editEvaluationForm.reset as any)({
      title: evaluation.title,
      evaluationType: evaluation.evaluationType,
      notes: evaluation.notes || "",
      startDate: evaluation.startDate ? format(new Date(evaluation.startDate), "yyyy-MM-dd") : "",
      endDate: evaluation.endDate ? format(new Date(evaluation.endDate), "yyyy-MM-dd") : "",
    });
    setEditingEvaluation(evaluation);
  };

  const updateRiskMutation = useMutation({
    mutationFn: async (data: z.infer<typeof riskSchema> & { id: string }) => {
      const { id: riskId, ...rest } = data;
      const response = await apiRequest("PATCH", `/api/risks/${riskId}`, rest);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/risks"] });
      setEditingRisk(null);
      toast({ title: "Risk updated successfully" });
    },
  });

  const updateDecisionMutation = useMutation({
    mutationFn: async (data: z.infer<typeof decisionSchema> & { id: string }) => {
      const { id: decisionId, ...rest } = data;
      const response = await apiRequest("PATCH", `/api/decisions/${decisionId}`, { ...rest, dueDate: rest.dueDate ? new Date(rest.dueDate) : null });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/decisions"] });
      setEditingDecision(null);
      toast({ title: "Decision updated successfully" });
    },
  });

  const updateMilestoneMutation = useMutation({
    mutationFn: async (data: z.infer<typeof milestoneSchema> & { id: string }) => {
      const { id: milestoneId, ...rest } = data;
      const response = await apiRequest("PATCH", `/api/milestones/${milestoneId}`, { ...rest, dueDate: rest.dueDate ? new Date(rest.dueDate) : null });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/milestones"] });
      setEditingMilestone(null);
      toast({ title: "Milestone updated successfully" });
    },
  });

  const updateGateMutation = useMutation({
    mutationFn: async (data: z.infer<typeof gateSchema> & { id: string }) => {
      const { id: gateId, ...rest } = data;
      const response = await apiRequest("PATCH", `/api/decision-gates/${gateId}`, { ...rest, decisionDate: rest.decisionDate ? new Date(rest.decisionDate) : null });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/decision-gates"] });
      setEditingGate(null);
      toast({ title: "Gate updated successfully" });
    },
  });

  const updateAssumptionMutation = useMutation({
    mutationFn: async (data: z.infer<typeof assumptionSchema> & { id: string }) => {
      const { id: assumptionId, ...rest } = data;
      const response = await apiRequest("PATCH", `/api/assumptions/${assumptionId}`, rest);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assumptions"] });
      setEditingAssumption(null);
      toast({ title: "Assumption updated successfully" });
    },
  });

  const deleteRiskMutation = useMutation({
    mutationFn: async (riskId: string) => {
      const response = await apiRequest("DELETE", `/api/risks/${riskId}`);
      if (response.status === 204) return null;
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/risks"] });
      setDeleteRiskId(null);
      toast({ title: "Risk deleted successfully" });
    },
  });

  const deleteDecisionMutation = useMutation({
    mutationFn: async (decisionId: string) => {
      const response = await apiRequest("DELETE", `/api/decisions/${decisionId}`);
      if (response.status === 204) return null;
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/decisions"] });
      setDeleteDecisionId(null);
      toast({ title: "Decision deleted successfully" });
    },
  });

  const deleteMilestoneMutation = useMutation({
    mutationFn: async (milestoneId: string) => {
      const response = await apiRequest("DELETE", `/api/milestones/${milestoneId}`);
      if (response.status === 204) return null;
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/milestones"] });
      setDeleteMilestoneId(null);
      toast({ title: "Milestone deleted successfully" });
    },
  });

  const deleteGateMutation = useMutation({
    mutationFn: async (gateId: string) => {
      const response = await apiRequest("DELETE", `/api/decision-gates/${gateId}`);
      if (response.status === 204) return null;
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/decision-gates"] });
      setDeleteGateId(null);
      toast({ title: "Gate deleted successfully" });
    },
  });

  const deleteAssumptionMutation = useMutation({
    mutationFn: async (assumptionId: string) => {
      const response = await apiRequest("DELETE", `/api/assumptions/${assumptionId}`);
      if (response.status === 204) return null;
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assumptions"] });
      setDeleteAssumptionId(null);
      toast({ title: "Assumption deleted successfully" });
    },
  });

  const handleEditRisk = (risk: Risk) => {
    setEditingRisk(risk);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (editRiskForm.reset as any)({
      risk: risk.risk,
      likelihood: risk.likelihood,
      impact: risk.impact,
      mitigation: risk.mitigation || "",
      owner: risk.owner || "",
      rag: risk.rag,
      isMitigated: risk.isMitigated ?? false,
    });
  };

  const handleEditDecision = (decision: Decision) => {
    setEditingDecision(decision);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (editDecisionForm.reset as any)({
      decisionNeeded: decision.decisionNeeded,
      options: decision.options || "",
      recommendation: decision.recommendation || "",
      decisionOwner: decision.decisionOwner || "",
      dueDate: decision.dueDate ? format(new Date(decision.dueDate), "yyyy-MM-dd") : "",
      status: decision.status,
      sourceMeetingId: (decision as any).sourceMeetingId || "",
    });
  };

  const handleEditMilestone = (milestone: Milestone) => {
    setEditingMilestone(milestone);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (editMilestoneForm.reset as any)({
      weekLabel: milestone.weekLabel,
      deliverableName: milestone.deliverableName,
      dueDate: milestone.dueDate ? format(new Date(milestone.dueDate), "yyyy-MM-dd") : "",
      status: milestone.status,
      rag: milestone.rag,
    });
  };

  const handleEditGate = (gate: DecisionGate) => {
    setEditingGate(gate);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (editGateForm.reset as any)({
      gateName: gate.gateName,
      requiredInputs: gate.requiredInputs || "",
      recommendation: gate.recommendation || "",
      decisionStatus: gate.decisionStatus,
      decisionDate: gate.decisionDate ? format(new Date(gate.decisionDate), "yyyy-MM-dd") : "",
    });
  };

  const handleEditAssumption = (assumption: Assumption) => {
    setEditingAssumption(assumption);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (editAssumptionForm.reset as any)({
      assumption: assumption.assumption,
      validationPlan: assumption.validationPlan || "",
      owner: assumption.owner || "",
      confidence: assumption.confidence,
      status: assumption.status,
    });
  };

  if (isLoading) {
    return <div className="p-8"><Skeleton className="h-96" /></div>;
  }

  if (!initiative) {
    return (
      <div className="p-8">
        <Card><CardContent className="py-16 text-center">
          <p className="text-muted-foreground">Initiative not found</p>
          <Button variant="ghost" onClick={() => setLocation("/portfolios")}>Back to Portfolios</Button>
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
          {isAdmin ? (
            <Select 
              value={initiative.status} 
              onValueChange={(value: "DRAFT" | "ACTIVE" | "COMPLETED") => updateInitiativeStatusMutation.mutate(value)}
              disabled={updateInitiativeStatusMutation.isPending}
            >
              <SelectTrigger className="w-[130px]" data-testid="select-initiative-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DRAFT">Draft</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="COMPLETED">Completed</SelectItem>
              </SelectContent>
            </Select>
          ) : (
            <Badge variant={initiative.status === "COMPLETED" ? "default" : initiative.status === "ACTIVE" ? "default" : "secondary"} className={initiative.status === "COMPLETED" ? "bg-green-600" : ""}>
              {initiative.status === "COMPLETED" ? "Completed" : initiative.status === "ACTIVE" ? "Active" : "Draft"}
            </Badge>
          )}
          {isAdmin && (
            <Button
              variant="outline"
              onClick={async () => {
                setIsGeneratingReport(true);
                try {
                  const response = await fetch(`/api/initiatives/${id}/report`, {
                    credentials: 'include',
                  });
                  if (!response.ok) throw new Error('Failed to generate report');
                  const blob = await response.blob();
                  const url = window.URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${initiative.code}_Initiative_Report.docx`;
                  document.body.appendChild(a);
                  a.click();
                  window.URL.revokeObjectURL(url);
                  document.body.removeChild(a);
                  toast({ title: "Report downloaded", description: "Initiative report has been generated." });
                } catch {
                  toast({ title: "Download failed", description: "Could not generate initiative report.", variant: "destructive" });
                } finally {
                  setIsGeneratingReport(false);
                }
              }}
              disabled={isGeneratingReport}
              data-testid="button-generate-initiative-report"
            >
              {isGeneratingReport ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Generating...</>
              ) : (
                <><Download className="mr-2 h-4 w-4" />Generate Report</>
              )}
            </Button>
          )}
        </div>
        {initiative.problem && <p className="text-muted-foreground mt-2 max-w-3xl">{initiative.problem}</p>}
      </div>

      <div className="grid gap-4 md:grid-cols-5">
        <MetricCard label="Stage" value={initiative.stage.replace("_", " ")} />
        <MetricCard label="Priority" value={`P${initiative.priority}`} color={initiative.priority <= 2 ? "red" : "default"} />
        <MetricCard label="Readiness" value={`${initiative.readiness}/5`} color={initiative.readiness >= 4 ? "green" : "default"} />
        <MetricCard label="Risks" value={risks?.filter(r => !r.isMitigated).length || 0} color={(risks?.filter(r => !r.isMitigated).length || 0) > 3 ? "amber" : "default"} />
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
        <TabsList className="flex-wrap">
          <TabsTrigger value="governance" data-testid="tab-governance"><Shield className="mr-2 h-4 w-4" />Governance</TabsTrigger>
          <TabsTrigger value="risks"><AlertTriangle className="mr-2 h-4 w-4" />Risks ({risks?.filter(r => !r.isMitigated).length || 0})</TabsTrigger>
          <TabsTrigger value="decisions"><Clock className="mr-2 h-4 w-4" />Decisions ({decisions?.length || 0})</TabsTrigger>
          <TabsTrigger value="milestones"><Target className="mr-2 h-4 w-4" />Milestones ({milestones?.length || 0})</TabsTrigger>
          <TabsTrigger value="gates"><CheckCircle className="mr-2 h-4 w-4" />Gates ({decisionGates?.length || 0})</TabsTrigger>
          <TabsTrigger value="assumptions"><FileText className="mr-2 h-4 w-4" />Assumptions ({assumptions?.length || 0})</TabsTrigger>
          <TabsTrigger value="evaluations"><ClipboardCheck className="mr-2 h-4 w-4" />Evaluations ({evaluations?.length || 0})</TabsTrigger>
          <TabsTrigger value="history"><History className="mr-2 h-4 w-4" />History</TabsTrigger>
        </TabsList>

        <TabsContent value="governance" className="space-y-4">
          <InitiativeGovernanceTab initiativeId={id!} isAdmin={isAdmin} />
        </TabsContent>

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
                { key: "code", header: "Code", sortable: true, cell: (r) => <span className="font-mono text-xs">{r.code}</span> },
                { key: "risk", header: "Description", sortable: true, cell: (r) => (
                  <div className="flex items-center gap-2">
                    <span className="line-clamp-1">{r.risk}</span>
                    {r.isMitigated && <Badge className="bg-green-600 text-xs"><CheckCircle className="h-3 w-3 mr-1" />Mitigated</Badge>}
                  </div>
                ) },
                { key: "severity", header: "Severity", sortable: true, cell: (r) => <span className="font-semibold">{r.likelihood * r.impact}</span> },
                { key: "mitigation", header: "Mitigation", cell: (r) => <span className="text-sm text-muted-foreground line-clamp-1">{r.mitigation || "-"}</span> },
                { key: "owner", header: "Owner", sortable: true, cell: (r) => r.owner || "-" },
                { key: "rag", header: "RAG", sortable: true, cell: (r) => <RagBadge status={r.rag} size="sm" /> },
                ...(isAdmin ? [{ key: "actions" as keyof Risk, header: "Actions", cell: (r: Risk) => (
                  <div className="flex items-center gap-1">
                    <Button size="icon" variant="ghost" onClick={() => handleEditRisk(r)} data-testid={`button-edit-risk-${r.id}`}><Edit className="h-4 w-4" /></Button>
                    {isSuperAdmin && <Button size="icon" variant="ghost" onClick={() => setDeleteRiskId(r.id)} data-testid={`button-delete-risk-${r.id}`}><Trash2 className="h-4 w-4" /></Button>}
                  </div>
                )}] : []),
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
                      <FormField control={decisionForm.control} name="sourceMeetingId" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Linked Meeting</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select a meeting (optional)" />
                                </SelectTrigger>
                              </FormControl>
                          <SelectContent>
                            <SelectItem value="none">None</SelectItem>
                            {Array.isArray(meetings) && meetings.map((m) => (
                              <SelectItem key={m.id} value={m.id}>
                                {m.title} ({m.scheduledAt ? new Date(m.scheduledAt).toLocaleDateString() : 'No date'})
                              </SelectItem>
                            ))}
                          </SelectContent>
                            </Select>
                          </FormItem>
                        )} />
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
                { key: "code", header: "Code", sortable: true, cell: (r) => <span className="font-mono text-xs">{r.code}</span> },
                { key: "decisionNeeded", header: "Decision", sortable: true, cell: (r) => <span className="line-clamp-1">{r.decisionNeeded}</span> },
                { key: "recommendation", header: "Recommendation", cell: (r) => <span className="text-sm text-muted-foreground line-clamp-1">{r.recommendation || "-"}</span> },
                { key: "decisionOwner", header: "Owner", sortable: true, cell: (r) => r.decisionOwner || "-" },
                { key: "dueDate", header: "Due", sortable: true, cell: (r) => r.dueDate ? format(new Date(r.dueDate), "dd MMM") : "-" },
                { 
                  key: "status", 
                  header: "Status", 
                  sortable: true, 
                  cell: (r) => (
                    <div className="flex flex-col gap-1">
                      <StatusBadge status={r.status} />
                      {(r as any).sourceMeetingId && (r as any).sourceMeetingId !== "none" && (
                        <Link href={`/meetings/${(r as any).sourceMeetingId}`}>
                          <Button variant="ghost" size="sm" className="h-auto p-0 text-[10px] flex items-center gap-1 opacity-70 hover:opacity-100">
                            <ExternalLink className="h-3 w-3" />
                            Meeting
                          </Button>
                        </Link>
                      )}
                    </div>
                  ) 
                },
                ...(isAdmin ? [{ key: "actions" as keyof Decision, header: "Actions", cell: (r: Decision) => (
                  <div className="flex items-center gap-1">
                    <Button size="icon" variant="ghost" onClick={() => handleEditDecision(r)} data-testid={`button-edit-decision-${r.id}`}><Edit className="h-4 w-4" /></Button>
                    {isSuperAdmin && <Button size="icon" variant="ghost" onClick={() => setDeleteDecisionId(r.id)} data-testid={`button-delete-decision-${r.id}`}><Trash2 className="h-4 w-4" /></Button>}
                  </div>
                )}] : []),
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
                { key: "weekLabel", header: "Week", sortable: true, cell: (r) => r.weekLabel },
                { key: "deliverableName", header: "Deliverable", sortable: true, cell: (r) => r.deliverableName },
                { key: "dueDate", header: "Due", sortable: true, cell: (r) => r.dueDate ? format(new Date(r.dueDate), "dd MMM") : "-" },
                { key: "status", header: "Status", sortable: true, cell: (r) => <StatusBadge status={r.status} /> },
                { key: "rag", header: "RAG", sortable: true, cell: (r) => <RagBadge status={r.rag} size="sm" /> },
                ...(isAdmin ? [{ key: "actions" as keyof Milestone, header: "Actions", cell: (r: Milestone) => (
                  <div className="flex items-center gap-1">
                    <Button size="icon" variant="ghost" onClick={() => handleEditMilestone(r)} data-testid={`button-edit-milestone-${r.id}`}><Edit className="h-4 w-4" /></Button>
                    {isSuperAdmin && <Button size="icon" variant="ghost" onClick={() => setDeleteMilestoneId(r.id)} data-testid={`button-delete-milestone-${r.id}`}><Trash2 className="h-4 w-4" /></Button>}
                  </div>
                )}] : []),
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
                    <div className="flex items-center gap-2">
                      <StatusBadge status={gate.decisionStatus} />
                      {isAdmin && (
                        <div className="flex items-center gap-1">
                          <Button size="icon" variant="ghost" onClick={() => handleEditGate(gate)} data-testid={`button-edit-gate-${gate.id}`}><Edit className="h-4 w-4" /></Button>
                          {isSuperAdmin && <Button size="icon" variant="ghost" onClick={() => setDeleteGateId(gate.id)} data-testid={`button-delete-gate-${gate.id}`}><Trash2 className="h-4 w-4" /></Button>}
                        </div>
                      )}
                    </div>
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
                      {isAdmin && (
                        <div className="flex items-center gap-1">
                          <Button size="icon" variant="ghost" onClick={() => handleEditAssumption(a)} data-testid={`button-edit-assumption-${a.id}`}><Edit className="h-4 w-4" /></Button>
                          {isSuperAdmin && <Button size="icon" variant="ghost" onClick={() => setDeleteAssumptionId(a.id)} data-testid={`button-delete-assumption-${a.id}`}><Trash2 className="h-4 w-4" /></Button>}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
            {(!assumptions || assumptions.length === 0) && <p className="text-muted-foreground text-center py-8">No assumptions recorded</p>}
          </div>
        </TabsContent>

        <TabsContent value="evaluations" className="space-y-4">
          <div className="flex justify-between items-center gap-4 flex-wrap">
            <h2 className="text-lg font-semibold">Product & Vendor Evaluations</h2>
            {isAdmin && (
              <Dialog open={isAddEvaluationOpen} onOpenChange={setIsAddEvaluationOpen}>
                <DialogTrigger asChild><Button data-testid="button-add-evaluation"><Plus className="mr-2 h-4 w-4" />New Evaluation</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create Evaluation</DialogTitle>
                    <DialogDescription>Start a new product, vendor, or technology evaluation for this initiative.</DialogDescription>
                  </DialogHeader>
                  <Form {...evaluationForm}>
                    <form onSubmit={evaluationForm.handleSubmit((data) => createEvaluationMutation.mutate(data))} className="space-y-4">
                      <FormField control={evaluationForm.control} name="title" render={({ field }) => (
                        <FormItem><FormLabel>Evaluation Title</FormLabel><FormControl><Input placeholder="e.g., EMR System Selection" {...field} data-testid="input-evaluation-title" /></FormControl><FormMessage /></FormItem>
                      )} />
                      <FormField control={evaluationForm.control} name="evaluationType" render={({ field }) => (
                        <FormItem><FormLabel>Evaluation Type</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl><SelectTrigger data-testid="select-evaluation-type"><SelectValue /></SelectTrigger></FormControl>
                            <SelectContent>
                              <SelectItem value="PRODUCT">Product</SelectItem>
                              <SelectItem value="VENDOR">Vendor</SelectItem>
                              <SelectItem value="TECHNOLOGY">Technology</SelectItem>
                              <SelectItem value="SERVICE">Service</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )} />
                      <div className="grid grid-cols-2 gap-4">
                        <FormField control={evaluationForm.control} name="startDate" render={({ field }) => (
                          <FormItem><FormLabel>Start Date</FormLabel><FormControl><Input type="date" {...field} data-testid="input-evaluation-start" /></FormControl></FormItem>
                        )} />
                        <FormField control={evaluationForm.control} name="endDate" render={({ field }) => (
                          <FormItem><FormLabel>End Date</FormLabel><FormControl><Input type="date" {...field} data-testid="input-evaluation-end" /></FormControl></FormItem>
                        )} />
                      </div>
                      <FormField control={evaluationForm.control} name="notes" render={({ field }) => (
                        <FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea placeholder="Evaluation scope and objectives..." {...field} data-testid="textarea-evaluation-notes" /></FormControl></FormItem>
                      )} />
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setIsAddEvaluationOpen(false)}>Cancel</Button>
                        <Button type="submit" disabled={createEvaluationMutation.isPending} data-testid="button-submit-evaluation">
                          {createEvaluationMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating...</> : "Create Evaluation"}
                        </Button>
                      </div>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            )}
          </div>
          <div className="space-y-4">
            {evaluations?.map((evaluation) => (
              <Card key={evaluation.id} className="hover-elevate cursor-pointer" onClick={() => setLocation(`/evaluations/${evaluation.id}`)} data-testid={`card-evaluation-${evaluation.id}`}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold">{evaluation.title}</h3>
                        <Badge variant="outline" className="capitalize">{evaluation.evaluationType.toLowerCase()}</Badge>
                        <StatusBadge status={evaluation.status} />
                      </div>
                      {evaluation.notes && <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{evaluation.notes}</p>}
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        {evaluation.startDate && <span>Start: {format(new Date(evaluation.startDate), "dd MMM yyyy")}</span>}
                        {evaluation.endDate && <span>End: {format(new Date(evaluation.endDate), "dd MMM yyyy")}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {isAdmin && (
                        <Button size="icon" variant="ghost" onClick={(e) => { e.stopPropagation(); handleEditEvaluation(evaluation); }} data-testid={`button-edit-evaluation-${evaluation.id}`}>
                          <Edit className="h-4 w-4" />
                        </Button>
                      )}
                      {isSuperAdmin && (
                        <Button size="icon" variant="ghost" onClick={(e) => { e.stopPropagation(); setDeleteEvaluationId(evaluation.id); }} data-testid={`button-delete-evaluation-${evaluation.id}`}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setLocation(`/evaluations/${evaluation.id}`); }} data-testid={`button-view-evaluation-${evaluation.id}`}>
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
            {(!evaluations || evaluations.length === 0) && (
              <Card>
                <CardContent className="py-16 text-center">
                  <ClipboardCheck className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No evaluations yet for this initiative</p>
                  {isAdmin && <p className="text-sm text-muted-foreground mt-1">Click "New Evaluation" to start a product or vendor assessment</p>}
                </CardContent>
              </Card>
            )}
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

      {/* Edit Risk Dialog */}
      <Dialog open={!!editingRisk} onOpenChange={(open) => !open && setEditingRisk(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Risk</DialogTitle></DialogHeader>
          <Form {...editRiskForm}>
            <form onSubmit={editRiskForm.handleSubmit((data) => editingRisk && updateRiskMutation.mutate({ ...data, id: editingRisk.id }))} className="space-y-4">
              <FormField control={editRiskForm.control} name="risk" render={({ field }) => (
                <FormItem><FormLabel>Risk Description</FormLabel><FormControl><Textarea {...field} data-testid="textarea-edit-risk" /></FormControl><FormMessage /></FormItem>
              )} />
              <div className="grid grid-cols-3 gap-4">
                <FormField control={editRiskForm.control} name="likelihood" render={({ field }) => (
                  <FormItem><FormLabel>Likelihood (1-5)</FormLabel><FormControl><Input type="number" min={1} max={5} {...field} data-testid="input-edit-likelihood" /></FormControl></FormItem>
                )} />
                <FormField control={editRiskForm.control} name="impact" render={({ field }) => (
                  <FormItem><FormLabel>Impact (1-5)</FormLabel><FormControl><Input type="number" min={1} max={5} {...field} data-testid="input-edit-impact" /></FormControl></FormItem>
                )} />
                <FormField control={editRiskForm.control} name="rag" render={({ field }) => (
                  <FormItem><FormLabel>RAG</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger data-testid="select-edit-risk-rag"><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="GREEN">Green</SelectItem>
                        <SelectItem value="AMBER">Amber</SelectItem>
                        <SelectItem value="RED">Red</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
              </div>
              <FormField control={editRiskForm.control} name="mitigation" render={({ field }) => (
                <FormItem><FormLabel>Mitigation</FormLabel><FormControl><Textarea {...field} data-testid="textarea-edit-mitigation" /></FormControl></FormItem>
              )} />
              <FormField control={editRiskForm.control} name="owner" render={({ field }) => (
                <FormItem><FormLabel>Owner</FormLabel><FormControl><Input {...field} data-testid="input-edit-risk-owner" /></FormControl></FormItem>
              )} />
              <FormField control={editRiskForm.control} name="isMitigated" render={({ field }) => (
                <FormItem className="flex items-center justify-between border rounded-md p-3">
                  <div>
                    <FormLabel>Risk Mitigated</FormLabel>
                    <p className="text-sm text-muted-foreground">Mark this risk as mitigated (no longer active)</p>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} data-testid="switch-risk-mitigated" />
                  </FormControl>
                </FormItem>
              )} />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditingRisk(null)}>Cancel</Button>
                <Button type="submit" disabled={updateRiskMutation.isPending}>{updateRiskMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : "Save Changes"}</Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Edit Decision Dialog */}
      <Dialog open={!!editingDecision} onOpenChange={(open) => !open && setEditingDecision(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Decision</DialogTitle></DialogHeader>
          <Form {...editDecisionForm}>
            <form onSubmit={editDecisionForm.handleSubmit((data) => editingDecision && updateDecisionMutation.mutate({ ...data, id: editingDecision.id }))} className="space-y-4">
              <FormField control={editDecisionForm.control} name="decisionNeeded" render={({ field }) => (
                <FormItem><FormLabel>Decision Needed</FormLabel><FormControl><Textarea {...field} data-testid="textarea-edit-decision" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={editDecisionForm.control} name="options" render={({ field }) => (
                <FormItem><FormLabel>Options</FormLabel><FormControl><Textarea {...field} data-testid="textarea-edit-options" /></FormControl></FormItem>
              )} />
              <FormField control={editDecisionForm.control} name="recommendation" render={({ field }) => (
                <FormItem><FormLabel>Recommendation</FormLabel><FormControl><Textarea {...field} data-testid="textarea-edit-recommendation" /></FormControl></FormItem>
              )} />
              <div className="grid grid-cols-2 gap-4">
                <FormField control={editDecisionForm.control} name="decisionOwner" render={({ field }) => (
                  <FormItem><FormLabel>Decision Owner</FormLabel><FormControl><Input {...field} data-testid="input-edit-decision-owner" /></FormControl></FormItem>
                )} />
                <FormField control={editDecisionForm.control} name="dueDate" render={({ field }) => (
                  <FormItem><FormLabel>Due Date</FormLabel><FormControl><Input type="date" {...field} data-testid="input-edit-due-date" /></FormControl></FormItem>
                )} />
              </div>
              <FormField control={editDecisionForm.control} name="sourceMeetingId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Linked Meeting</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value || "none"}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a meeting (optional)" />
                        </SelectTrigger>
                      </FormControl>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          {Array.isArray(meetings) && meetings.map((m) => (
                            <SelectItem key={m.id} value={m.id}>
                              {m.title} ({m.scheduledAt ? new Date(m.scheduledAt).toLocaleDateString() : 'No date'})
                            </SelectItem>
                          ))}
                        </SelectContent>
                    </Select>
                  </FormItem>
                )} />
              <FormField control={editDecisionForm.control} name="status" render={({ field }) => (
                <FormItem><FormLabel>Status</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger data-testid="select-edit-decision-status"><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="PENDING">Pending</SelectItem>
                      <SelectItem value="APPROVED">Approved</SelectItem>
                      <SelectItem value="REJECTED">Rejected</SelectItem>
                      <SelectItem value="DEFERRED">Deferred</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditingDecision(null)}>Cancel</Button>
                <Button type="submit" disabled={updateDecisionMutation.isPending}>{updateDecisionMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : "Save Changes"}</Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Edit Milestone Dialog */}
      <Dialog open={!!editingMilestone} onOpenChange={(open) => !open && setEditingMilestone(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Milestone</DialogTitle></DialogHeader>
          <Form {...editMilestoneForm}>
            <form onSubmit={editMilestoneForm.handleSubmit((data) => editingMilestone && updateMilestoneMutation.mutate({ ...data, id: editingMilestone.id }))} className="space-y-4">
              <FormField control={editMilestoneForm.control} name="weekLabel" render={({ field }) => (
                <FormItem><FormLabel>Week Label</FormLabel><FormControl><Input {...field} data-testid="input-edit-week-label" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={editMilestoneForm.control} name="deliverableName" render={({ field }) => (
                <FormItem><FormLabel>Deliverable Name</FormLabel><FormControl><Input {...field} data-testid="input-edit-deliverable" /></FormControl><FormMessage /></FormItem>
              )} />
              <div className="grid grid-cols-3 gap-4">
                <FormField control={editMilestoneForm.control} name="dueDate" render={({ field }) => (
                  <FormItem><FormLabel>Due Date</FormLabel><FormControl><Input type="date" {...field} data-testid="input-edit-milestone-due" /></FormControl></FormItem>
                )} />
                <FormField control={editMilestoneForm.control} name="status" render={({ field }) => (
                  <FormItem><FormLabel>Status</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger data-testid="select-edit-milestone-status"><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="NOT_STARTED">Not Started</SelectItem>
                        <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                        <SelectItem value="COMPLETED">Completed</SelectItem>
                        <SelectItem value="DELAYED">Delayed</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={editMilestoneForm.control} name="rag" render={({ field }) => (
                  <FormItem><FormLabel>RAG</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger data-testid="select-edit-milestone-rag"><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="GREEN">Green</SelectItem>
                        <SelectItem value="AMBER">Amber</SelectItem>
                        <SelectItem value="RED">Red</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditingMilestone(null)}>Cancel</Button>
                <Button type="submit" disabled={updateMilestoneMutation.isPending}>{updateMilestoneMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : "Save Changes"}</Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Edit Gate Dialog */}
      <Dialog open={!!editingGate} onOpenChange={(open) => !open && setEditingGate(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Decision Gate</DialogTitle></DialogHeader>
          <Form {...editGateForm}>
            <form onSubmit={editGateForm.handleSubmit((data) => editingGate && updateGateMutation.mutate({ ...data, id: editingGate.id }))} className="space-y-4">
              <FormField control={editGateForm.control} name="gateName" render={({ field }) => (
                <FormItem><FormLabel>Gate Name</FormLabel><FormControl><Input {...field} data-testid="input-edit-gate-name" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={editGateForm.control} name="requiredInputs" render={({ field }) => (
                <FormItem><FormLabel>Required Inputs</FormLabel><FormControl><Textarea {...field} data-testid="textarea-edit-inputs" /></FormControl></FormItem>
              )} />
              <FormField control={editGateForm.control} name="recommendation" render={({ field }) => (
                <FormItem><FormLabel>Recommendation</FormLabel><FormControl><Textarea {...field} data-testid="textarea-edit-gate-recommendation" /></FormControl></FormItem>
              )} />
              <div className="grid grid-cols-2 gap-4">
                <FormField control={editGateForm.control} name="decisionStatus" render={({ field }) => (
                  <FormItem><FormLabel>Decision Status</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger data-testid="select-edit-gate-status"><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="PENDING">Pending</SelectItem>
                        <SelectItem value="APPROVED">Approved</SelectItem>
                        <SelectItem value="REJECTED">Rejected</SelectItem>
                        <SelectItem value="CONDITIONAL">Conditional</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={editGateForm.control} name="decisionDate" render={({ field }) => (
                  <FormItem><FormLabel>Decision Date</FormLabel><FormControl><Input type="date" {...field} data-testid="input-edit-gate-date" /></FormControl></FormItem>
                )} />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditingGate(null)}>Cancel</Button>
                <Button type="submit" disabled={updateGateMutation.isPending}>{updateGateMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : "Save Changes"}</Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Edit Assumption Dialog */}
      <Dialog open={!!editingAssumption} onOpenChange={(open) => !open && setEditingAssumption(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Assumption</DialogTitle></DialogHeader>
          <Form {...editAssumptionForm}>
            <form onSubmit={editAssumptionForm.handleSubmit((data) => editingAssumption && updateAssumptionMutation.mutate({ ...data, id: editingAssumption.id }))} className="space-y-4">
              <FormField control={editAssumptionForm.control} name="assumption" render={({ field }) => (
                <FormItem><FormLabel>Assumption</FormLabel><FormControl><Textarea {...field} data-testid="textarea-edit-assumption" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={editAssumptionForm.control} name="validationPlan" render={({ field }) => (
                <FormItem><FormLabel>Validation Plan</FormLabel><FormControl><Textarea {...field} data-testid="textarea-edit-validation" /></FormControl></FormItem>
              )} />
              <div className="grid grid-cols-3 gap-4">
                <FormField control={editAssumptionForm.control} name="owner" render={({ field }) => (
                  <FormItem><FormLabel>Owner</FormLabel><FormControl><Input {...field} data-testid="input-edit-assumption-owner" /></FormControl></FormItem>
                )} />
                <FormField control={editAssumptionForm.control} name="confidence" render={({ field }) => (
                  <FormItem><FormLabel>Confidence</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger data-testid="select-edit-confidence"><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="LOW">Low</SelectItem>
                        <SelectItem value="MEDIUM">Medium</SelectItem>
                        <SelectItem value="HIGH">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={editAssumptionForm.control} name="status" render={({ field }) => (
                  <FormItem><FormLabel>Status</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger data-testid="select-edit-assumption-status"><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="OPEN">Open</SelectItem>
                        <SelectItem value="VALIDATED">Validated</SelectItem>
                        <SelectItem value="INVALIDATED">Invalidated</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditingAssumption(null)}>Cancel</Button>
                <Button type="submit" disabled={updateAssumptionMutation.isPending}>{updateAssumptionMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : "Save Changes"}</Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialogs */}
      <Dialog open={!!deleteRiskId} onOpenChange={(open) => !open && setDeleteRiskId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete Risk</DialogTitle><DialogDescription>Are you sure you want to delete this risk? This action cannot be undone.</DialogDescription></DialogHeader>
          <div className="flex justify-end gap-2 mt-4">
            <Button type="button" variant="outline" onClick={() => setDeleteRiskId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteRiskId && deleteRiskMutation.mutate(deleteRiskId)} disabled={deleteRiskMutation.isPending}>{deleteRiskMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting...</> : "Delete"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteDecisionId} onOpenChange={(open) => !open && setDeleteDecisionId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete Decision</DialogTitle><DialogDescription>Are you sure you want to delete this decision? This action cannot be undone.</DialogDescription></DialogHeader>
          <div className="flex justify-end gap-2 mt-4">
            <Button type="button" variant="outline" onClick={() => setDeleteDecisionId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteDecisionId && deleteDecisionMutation.mutate(deleteDecisionId)} disabled={deleteDecisionMutation.isPending}>{deleteDecisionMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting...</> : "Delete"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteMilestoneId} onOpenChange={(open) => !open && setDeleteMilestoneId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete Milestone</DialogTitle><DialogDescription>Are you sure you want to delete this milestone? This action cannot be undone.</DialogDescription></DialogHeader>
          <div className="flex justify-end gap-2 mt-4">
            <Button type="button" variant="outline" onClick={() => setDeleteMilestoneId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteMilestoneId && deleteMilestoneMutation.mutate(deleteMilestoneId)} disabled={deleteMilestoneMutation.isPending}>{deleteMilestoneMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting...</> : "Delete"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteGateId} onOpenChange={(open) => !open && setDeleteGateId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete Decision Gate</DialogTitle><DialogDescription>Are you sure you want to delete this decision gate? This action cannot be undone.</DialogDescription></DialogHeader>
          <div className="flex justify-end gap-2 mt-4">
            <Button type="button" variant="outline" onClick={() => setDeleteGateId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteGateId && deleteGateMutation.mutate(deleteGateId)} disabled={deleteGateMutation.isPending}>{deleteGateMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting...</> : "Delete"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteAssumptionId} onOpenChange={(open) => !open && setDeleteAssumptionId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete Assumption</DialogTitle><DialogDescription>Are you sure you want to delete this assumption? This action cannot be undone.</DialogDescription></DialogHeader>
          <div className="flex justify-end gap-2 mt-4">
            <Button type="button" variant="outline" onClick={() => setDeleteAssumptionId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteAssumptionId && deleteAssumptionMutation.mutate(deleteAssumptionId)} disabled={deleteAssumptionMutation.isPending}>{deleteAssumptionMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting...</> : "Delete"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Evaluation Dialog */}
      <Dialog open={!!editingEvaluation} onOpenChange={(open) => !open && setEditingEvaluation(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Evaluation</DialogTitle></DialogHeader>
          <Form {...editEvaluationForm}>
            <form onSubmit={editEvaluationForm.handleSubmit((data) => editingEvaluation && updateEvaluationMutation.mutate({ ...data, id: editingEvaluation.id }))} className="space-y-4">
              <FormField control={editEvaluationForm.control} name="title" render={({ field }) => (
                <FormItem><FormLabel>Evaluation Title</FormLabel><FormControl><Input {...field} data-testid="input-edit-evaluation-title" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={editEvaluationForm.control} name="evaluationType" render={({ field }) => (
                <FormItem><FormLabel>Evaluation Type</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger data-testid="select-edit-evaluation-type"><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="PRODUCT">Product</SelectItem>
                      <SelectItem value="VENDOR">Vendor</SelectItem>
                      <SelectItem value="TECHNOLOGY">Technology</SelectItem>
                      <SelectItem value="SERVICE">Service</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <div className="grid grid-cols-2 gap-4">
                <FormField control={editEvaluationForm.control} name="startDate" render={({ field }) => (
                  <FormItem><FormLabel>Start Date</FormLabel><FormControl><Input type="date" {...field} data-testid="input-edit-evaluation-start" /></FormControl></FormItem>
                )} />
                <FormField control={editEvaluationForm.control} name="endDate" render={({ field }) => (
                  <FormItem><FormLabel>End Date</FormLabel><FormControl><Input type="date" {...field} data-testid="input-edit-evaluation-end" /></FormControl></FormItem>
                )} />
              </div>
              <FormField control={editEvaluationForm.control} name="notes" render={({ field }) => (
                <FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea {...field} data-testid="textarea-edit-evaluation-notes" /></FormControl></FormItem>
              )} />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditingEvaluation(null)}>Cancel</Button>
                <Button type="submit" disabled={updateEvaluationMutation.isPending} data-testid="button-submit-edit-evaluation">{updateEvaluationMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : "Save Changes"}</Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Delete Evaluation Dialog */}
      <Dialog open={!!deleteEvaluationId} onOpenChange={(open) => !open && setDeleteEvaluationId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete Evaluation</DialogTitle><DialogDescription>Are you sure you want to delete this evaluation? This will also delete all candidates, criteria, and scores. This action cannot be undone.</DialogDescription></DialogHeader>
          <div className="flex justify-end gap-2 mt-4">
            <Button type="button" variant="outline" onClick={() => setDeleteEvaluationId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteEvaluationId && deleteEvaluationMutation.mutate(deleteEvaluationId)} disabled={deleteEvaluationMutation.isPending} data-testid="button-confirm-delete-evaluation">{deleteEvaluationMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting...</> : "Delete"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
