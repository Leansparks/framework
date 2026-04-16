import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { 
  AlertTriangle, Shield, TrendingUp, ExternalLink, 
  XCircle, Sparkles, Loader2, CheckCircle, Clock, 
  AlertCircle, FileText, Download, Pencil, Trash2, Plus
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";

interface GovernanceData {
  initiative: any;
  conditionalApprovals: any[];
  clinicalSafetyAttestations: any[];
  benefits: any[];
  externalDependencies: any[];
  exitKillCriteria: any[];
  risks: any[];
  decisions: any[];
  summary: {
    blockersCount: number;
    openConditions: number;
    redLineRisks: number;
    triggeredExitCriteria: number;
    incompleteAttestations: number;
    computedReadiness: number;
  };
}

interface SynthesisResult {
  clinicalSafetyRequirements: {
    regulatoryFramework: string;
    assistiveVsAutonomous: string;
    humanOverrideRequired: boolean;
    downtimeFallbackRequired: boolean;
    validationRequirements: string[];
    attestationNotes: string;
  };
  suggestedConditions: {
    description: string;
    owner: string | null;
    impactIfUnmet: string;
  }[];
  suggestedBenefits: {
    benefitDescription: string;
    benefitCategory: string;
    baseline: string | null;
    target: string | null;
    measurementMethod: string;
    measurementTimeframe: string;
  }[];
  suggestedExitCriteria: {
    criteriaDescription: string;
    threshold: string;
  }[];
  executiveDecisionRecommendation: {
    status: "PROCEED" | "PROCEED_WITH_CONDITIONS" | "DO_NOT_PROCEED" | "PENDING_REVIEW";
    rationale: string;
    keyBlockers: string[];
  };
  computedReadiness: number;
}

interface InitiativeGovernanceTabProps {
  initiativeId: string;
  isAdmin: boolean;
}

export function InitiativeGovernanceTab({ initiativeId, isAdmin }: InitiativeGovernanceTabProps) {
  const { toast } = useToast();
  const [synthesisResult, setSynthesisResult] = useState<SynthesisResult | null>(null);
  const [showSynthesisPreview, setShowSynthesisPreview] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  // Edit dialog states
  const [editingCondition, setEditingCondition] = useState<any>(null);
  const [editingAttestation, setEditingAttestation] = useState<any>(null);
  const [editingBenefit, setEditingBenefit] = useState<any>(null);
  const [editingDependency, setEditingDependency] = useState<any>(null);
  const [editingExitCriteria, setEditingExitCriteria] = useState<any>(null);

  // Add new states
  const [showAddCondition, setShowAddCondition] = useState(false);
  const [showAddAttestation, setShowAddAttestation] = useState(false);
  const [showAddBenefit, setShowAddBenefit] = useState(false);
  const [showAddDependency, setShowAddDependency] = useState(false);
  const [showAddExitCriteria, setShowAddExitCriteria] = useState(false);

  const { data: governance, isLoading } = useQuery<GovernanceData>({
    queryKey: ["/api/initiatives", initiativeId, "governance"],
    queryFn: async () => {
      const res = await fetch(`/api/initiatives/${initiativeId}/governance`);
      return res.json();
    },
  });

  const synthesizeMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/initiatives/${initiativeId}/governance/synthesize`);
      return res.json();
    },
    onSuccess: (data) => {
      setSynthesisResult(data);
      setShowSynthesisPreview(true);
      toast({ title: "Governance content generated", description: "Review the AI suggestions before applying." });
    },
    onError: () => {
      toast({ title: "Generation failed", description: "Could not synthesize governance content.", variant: "destructive" });
    },
  });

  const applySynthesisMutation = useMutation({
    mutationFn: async (data: SynthesisResult) => {
      const res = await apiRequest("POST", `/api/initiatives/${initiativeId}/governance/apply-synthesis`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId] });
      setShowSynthesisPreview(false);
      setSynthesisResult(null);
      toast({ title: "Governance content applied", description: "The AI-generated content has been saved." });
    },
    onError: () => {
      toast({ title: "Failed to apply", description: "Could not save governance content.", variant: "destructive" });
    },
  });

  // CRUD Mutations for Conditional Approvals
  const createConditionMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", `/api/initiatives/${initiativeId}/conditional-approvals`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      setShowAddCondition(false);
      toast({ title: "Condition added" });
    },
  });

  const updateConditionMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiRequest("PUT", `/api/conditional-approvals/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      setEditingCondition(null);
      toast({ title: "Condition updated" });
    },
  });

  const deleteConditionMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/conditional-approvals/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      toast({ title: "Condition deleted" });
    },
  });

  // CRUD Mutations for Clinical Safety Attestations
  const createAttestationMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", `/api/initiatives/${initiativeId}/clinical-safety-attestations`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      setShowAddAttestation(false);
      toast({ title: "Attestation added" });
    },
  });

  const updateAttestationMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiRequest("PUT", `/api/clinical-safety-attestations/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      setEditingAttestation(null);
      toast({ title: "Attestation updated" });
    },
  });

  const deleteAttestationMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/clinical-safety-attestations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      toast({ title: "Attestation deleted" });
    },
  });

  // CRUD Mutations for Benefits
  const createBenefitMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", `/api/initiatives/${initiativeId}/benefits`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      setShowAddBenefit(false);
      toast({ title: "Benefit added" });
    },
  });

  const updateBenefitMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiRequest("PUT", `/api/benefits/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      setEditingBenefit(null);
      toast({ title: "Benefit updated" });
    },
  });

  const deleteBenefitMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/benefits/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      toast({ title: "Benefit deleted" });
    },
  });

  // CRUD Mutations for Dependencies
  const createDependencyMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", `/api/initiatives/${initiativeId}/external-dependencies`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      setShowAddDependency(false);
      toast({ title: "Dependency added" });
    },
  });

  const updateDependencyMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiRequest("PUT", `/api/external-dependencies/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      setEditingDependency(null);
      toast({ title: "Dependency updated" });
    },
  });

  const deleteDependencyMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/external-dependencies/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      toast({ title: "Dependency deleted" });
    },
  });

  // CRUD Mutations for Exit Criteria
  const createExitCriteriaMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", `/api/initiatives/${initiativeId}/exit-kill-criteria`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      setShowAddExitCriteria(false);
      toast({ title: "Exit criteria added" });
    },
  });

  const updateExitCriteriaMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiRequest("PUT", `/api/exit-kill-criteria/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      setEditingExitCriteria(null);
      toast({ title: "Exit criteria updated" });
    },
  });

  const deleteExitCriteriaMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/exit-kill-criteria/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives", initiativeId, "governance"] });
      toast({ title: "Exit criteria deleted" });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!governance) {
    return <p className="text-muted-foreground text-center py-8">Failed to load governance data</p>;
  }

  const { initiative, conditionalApprovals, clinicalSafetyAttestations, benefits, externalDependencies, exitKillCriteria, summary } = governance;

  const getExecutiveDecisionBadge = (decision?: string) => {
    if (!decision) return <Badge variant="outline">Not Set</Badge>;
    switch (decision) {
      case "PROCEED": return <Badge className="bg-green-600">Proceed</Badge>;
      case "PROCEED_WITH_CONDITIONS": return <Badge className="bg-amber-500">Proceed with Conditions</Badge>;
      case "DO_NOT_PROCEED": return <Badge className="bg-red-600">Do Not Proceed</Badge>;
      case "PENDING_REVIEW": return <Badge variant="outline">Pending Review</Badge>;
      default: return <Badge variant="outline">{decision}</Badge>;
    }
  };

  const getConditionStatusBadge = (status: string) => {
    switch (status) {
      case "MET": return <Badge className="bg-green-600"><CheckCircle className="h-3 w-3 mr-1" />Met</Badge>;
      case "OPEN": return <Badge variant="outline"><Clock className="h-3 w-3 mr-1" />Open</Badge>;
      case "OVERDUE": return <Badge className="bg-red-600"><AlertCircle className="h-3 w-3 mr-1" />Overdue</Badge>;
      case "WAIVED": return <Badge variant="secondary">Waived</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with AI Generate button */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Governance Overview</h2>
        <div className="flex gap-2">
          {isAdmin && (
            <>
              <Button 
                variant="outline"
                onClick={async () => {
                  setIsDownloading(true);
                  try {
                    const response = await fetch(`/api/initiatives/${initiativeId}/governance/report`, {
                      credentials: 'include',
                    });
                    if (!response.ok) throw new Error('Failed to generate report');
                    const blob = await response.blob();
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${governance?.initiative?.code || 'Initiative'}_Governance_Report.docx`;
                    document.body.appendChild(a);
                    a.click();
                    window.URL.revokeObjectURL(url);
                    document.body.removeChild(a);
                    toast({ title: "Report downloaded", description: "Governance report has been generated." });
                  } catch {
                    toast({ title: "Download failed", description: "Could not generate governance report.", variant: "destructive" });
                  } finally {
                    setIsDownloading(false);
                  }
                }}
                disabled={isDownloading}
                data-testid="button-download-governance-report"
              >
                {isDownloading ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Generating Report...</>
                ) : (
                  <><Download className="mr-2 h-4 w-4" />Download Report</>
                )}
              </Button>
              <Button 
                onClick={() => synthesizeMutation.mutate()} 
                disabled={synthesizeMutation.isPending}
                data-testid="button-synthesize-governance"
              >
                {synthesizeMutation.isPending ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Generating...</>
                ) : (
                  "Generate Governance"
                )}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Executive Decision</CardTitle>
          </CardHeader>
          <CardContent>
            {getExecutiveDecisionBadge(initiative.executiveDecision)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Manual Readiness</CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold">{initiative.readiness || 1}/5</span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Computed Readiness</CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold">{summary.computedReadiness}/5</span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Blockers</CardTitle>
          </CardHeader>
          <CardContent>
            <span className={`text-2xl font-bold ${summary.blockersCount > 0 ? 'text-red-500' : 'text-green-500'}`}>
              {summary.blockersCount}
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Blocker Details */}
      {summary.blockersCount > 0 && (
        <Card className="border-red-200 dark:border-red-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-4 w-4" />
              Active Blockers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm">
              {summary.openConditions > 0 && <li>Open/Overdue Conditions: {summary.openConditions}</li>}
              {summary.redLineRisks > 0 && <li>Red-Line Risks: {summary.redLineRisks}</li>}
              {summary.triggeredExitCriteria > 0 && <li>Triggered Exit Criteria: {summary.triggeredExitCriteria}</li>}
              {summary.incompleteAttestations > 0 && <li>Incomplete Attestations: {summary.incompleteAttestations}</li>}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Conditional Approvals */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Conditional Approvals ({conditionalApprovals.length})
              </CardTitle>
              <CardDescription>Conditions that must be met before full approval</CardDescription>
            </div>
            {isAdmin && (
              <Button size="sm" variant="outline" onClick={() => setShowAddCondition(true)} data-testid="button-add-condition">
                <Plus className="h-4 w-4 mr-1" />Add
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {conditionalApprovals.length > 0 ? (
            <div className="space-y-3">
              {conditionalApprovals.map((approval) => (
                <div key={approval.id} className="flex items-start justify-between border-b pb-2 last:border-0 last:pb-0">
                  <div className="space-y-1 flex-1">
                    <p className="font-medium">{approval.description}</p>
                    {approval.impactIfUnmet && <p className="text-sm text-muted-foreground">Impact: {approval.impactIfUnmet}</p>}
                    {approval.owner && <p className="text-xs text-muted-foreground">Owner: {approval.owner}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex flex-col items-end gap-1">
                      {getConditionStatusBadge(approval.status)}
                      {approval.dueDate && <span className="text-xs text-muted-foreground">Due: {format(new Date(approval.dueDate), "dd MMM yyyy")}</span>}
                    </div>
                    {isAdmin && (
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" onClick={() => setEditingCondition(approval)} data-testid={`button-edit-condition-${approval.id}`}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => deleteConditionMutation.mutate(approval.id)} data-testid={`button-delete-condition-${approval.id}`}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">No conditional approvals recorded</p>
          )}
        </CardContent>
      </Card>

      {/* Clinical Safety Attestations */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Shield className="h-4 w-4" />
                Clinical Safety Attestations ({clinicalSafetyAttestations.length})
              </CardTitle>
              <CardDescription>AI-compiled from NHS DCB0129, FDA guidance, ISO 14971, IEC 62304</CardDescription>
            </div>
            {isAdmin && (
              <Button size="sm" variant="outline" onClick={() => setShowAddAttestation(true)} data-testid="button-add-attestation">
                <Plus className="h-4 w-4 mr-1" />Add
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {clinicalSafetyAttestations.length > 0 ? (
            <div className="space-y-4">
              {clinicalSafetyAttestations.map((attestation) => (
                <div key={attestation.id} className="border rounded-md p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{attestation.regulatoryFramework}</Badge>
                      {attestation.isComplete ? (
                        <Badge className="bg-green-600"><CheckCircle className="h-3 w-3 mr-1" />Complete</Badge>
                      ) : (
                        <Badge variant="outline"><Clock className="h-3 w-3 mr-1" />Incomplete</Badge>
                      )}
                    </div>
                    {isAdmin && (
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" onClick={() => setEditingAttestation(attestation)} data-testid={`button-edit-attestation-${attestation.id}`}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => deleteAttestationMutation.mutate(attestation.id)} data-testid={`button-delete-attestation-${attestation.id}`}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
                  </div>
                  <div className="grid md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">AI Classification:</span>
                      <p>{attestation.assistiveVsAutonomous || "Not classified"}</p>
                    </div>
                    <div className="flex gap-4">
                      <div>
                        <span className="text-muted-foreground">Human Override:</span>
                        <p>{attestation.humanOverrideRequired ? "Required" : "Not Required"}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Fallback:</span>
                        <p>{attestation.downtimeFallbackRequired ? "Required" : "Not Required"}</p>
                      </div>
                    </div>
                  </div>
                  {attestation.validationRequirements && attestation.validationRequirements.length > 0 && (
                    <div>
                      <span className="text-muted-foreground text-sm">Validation Requirements:</span>
                      <ul className="list-disc list-inside text-sm mt-1">
                        {attestation.validationRequirements.map((req: string, i: number) => (
                          <li key={i}>{req}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {attestation.attestationNotes && (
                    <div>
                      <span className="text-muted-foreground text-sm">Notes:</span>
                      <p className="text-sm mt-1">{attestation.attestationNotes}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">No clinical safety attestations recorded. Use "Generate Governance" to create one.</p>
          )}
        </CardContent>
      </Card>

      {/* Benefits Measurement */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Benefits Measurement ({benefits.length})
              </CardTitle>
              <CardDescription>Tracked outcomes with baseline and target metrics</CardDescription>
            </div>
            {isAdmin && (
              <Button size="sm" variant="outline" onClick={() => setShowAddBenefit(true)} data-testid="button-add-benefit">
                <Plus className="h-4 w-4 mr-1" />Add
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {benefits.length > 0 ? (
            <div className="space-y-3">
              {benefits.map((benefit) => (
                <div key={benefit.id} className="border-b pb-3 last:border-0 last:pb-0">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-medium">{benefit.benefitDescription}</p>
                      <Badge variant="outline" className="mt-1 text-xs">{benefit.benefitCategory}</Badge>
                    </div>
                    {isAdmin && (
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" onClick={() => setEditingBenefit(benefit)} data-testid={`button-edit-benefit-${benefit.id}`}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => deleteBenefitMutation.mutate(benefit.id)} data-testid={`button-delete-benefit-${benefit.id}`}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
                  </div>
                  <div className="grid md:grid-cols-4 gap-2 mt-2 text-sm">
                    <div><span className="text-muted-foreground">Baseline:</span> {benefit.baseline || "TBD"}</div>
                    <div><span className="text-muted-foreground">Target:</span> {benefit.target || "TBD"}</div>
                    <div><span className="text-muted-foreground">Method:</span> {benefit.measurementMethod || "TBD"}</div>
                    <div><span className="text-muted-foreground">Timeframe:</span> {benefit.measurementTimeframe || "TBD"}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">No benefits recorded</p>
          )}
        </CardContent>
      </Card>

      {/* External Dependencies */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <ExternalLink className="h-4 w-4" />
                External Dependencies ({externalDependencies.length})
              </CardTitle>
            </div>
            {isAdmin && (
              <Button size="sm" variant="outline" onClick={() => setShowAddDependency(true)} data-testid="button-add-dependency">
                <Plus className="h-4 w-4 mr-1" />Add
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {externalDependencies.length > 0 ? (
            <div className="space-y-2">
              {externalDependencies.map((dep) => (
                <div key={dep.id} className="flex items-center justify-between border-b pb-2 last:border-0 last:pb-0">
                  <div className="flex-1">
                    <p className="font-medium">{dep.dependencyName}</p>
                    <p className="text-sm text-muted-foreground">{dep.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={dep.status === "RESOLVED" ? "default" : "outline"}>{dep.status}</Badge>
                    {isAdmin && (
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" onClick={() => setEditingDependency(dep)} data-testid={`button-edit-dependency-${dep.id}`}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => deleteDependencyMutation.mutate(dep.id)} data-testid={`button-delete-dependency-${dep.id}`}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">No external dependencies recorded</p>
          )}
        </CardContent>
      </Card>

      {/* Exit/Kill Criteria */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <XCircle className="h-4 w-4" />
                Exit / Kill Criteria ({exitKillCriteria.length})
              </CardTitle>
              <CardDescription>Conditions that would trigger initiative termination</CardDescription>
            </div>
            {isAdmin && (
              <Button size="sm" variant="outline" onClick={() => setShowAddExitCriteria(true)} data-testid="button-add-exit-criteria">
                <Plus className="h-4 w-4 mr-1" />Add
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {exitKillCriteria.length > 0 ? (
            <div className="space-y-2">
              {exitKillCriteria.map((criteria) => (
                <div key={criteria.id} className="flex items-center justify-between border-b pb-2 last:border-0 last:pb-0">
                  <div className="flex-1">
                    <p className={criteria.isTriggered ? "font-medium text-red-600" : "font-medium"}>{criteria.criteriaDescription}</p>
                    <p className="text-sm text-muted-foreground">Threshold: {criteria.threshold}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {criteria.isTriggered ? (
                      <Badge className="bg-red-600"><AlertTriangle className="h-3 w-3 mr-1" />Triggered</Badge>
                    ) : (
                      <Badge variant="outline">Not Triggered</Badge>
                    )}
                    {isAdmin && (
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" onClick={() => setEditingExitCriteria(criteria)} data-testid={`button-edit-exit-criteria-${criteria.id}`}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => deleteExitCriteriaMutation.mutate(criteria.id)} data-testid={`button-delete-exit-criteria-${criteria.id}`}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">No exit/kill criteria defined</p>
          )}
        </CardContent>
      </Card>

      {/* Edit Condition Dialog */}
      <Dialog open={!!editingCondition || showAddCondition} onOpenChange={(open) => { if (!open) { setEditingCondition(null); setShowAddCondition(false); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingCondition ? "Edit Condition" : "Add Condition"}</DialogTitle>
            <DialogDescription>Manage conditional approval requirements</DialogDescription>
          </DialogHeader>
          <ConditionForm
            initialData={editingCondition}
            onSave={(data) => {
              if (editingCondition) {
                updateConditionMutation.mutate({ id: editingCondition.id, data });
              } else {
                createConditionMutation.mutate(data);
              }
            }}
            isPending={updateConditionMutation.isPending || createConditionMutation.isPending}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Attestation Dialog */}
      <Dialog open={!!editingAttestation || showAddAttestation} onOpenChange={(open) => { if (!open) { setEditingAttestation(null); setShowAddAttestation(false); } }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingAttestation ? "Edit Attestation" : "Add Attestation"}</DialogTitle>
            <DialogDescription>Clinical safety attestation based on regulatory frameworks</DialogDescription>
          </DialogHeader>
          <AttestationForm
            initialData={editingAttestation}
            onSave={(data) => {
              if (editingAttestation) {
                updateAttestationMutation.mutate({ id: editingAttestation.id, data });
              } else {
                createAttestationMutation.mutate(data);
              }
            }}
            isPending={updateAttestationMutation.isPending || createAttestationMutation.isPending}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Benefit Dialog */}
      <Dialog open={!!editingBenefit || showAddBenefit} onOpenChange={(open) => { if (!open) { setEditingBenefit(null); setShowAddBenefit(false); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingBenefit ? "Edit Benefit" : "Add Benefit"}</DialogTitle>
            <DialogDescription>Track measurable benefits and outcomes</DialogDescription>
          </DialogHeader>
          <BenefitForm
            initialData={editingBenefit}
            onSave={(data) => {
              if (editingBenefit) {
                updateBenefitMutation.mutate({ id: editingBenefit.id, data });
              } else {
                createBenefitMutation.mutate(data);
              }
            }}
            isPending={updateBenefitMutation.isPending || createBenefitMutation.isPending}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Dependency Dialog */}
      <Dialog open={!!editingDependency || showAddDependency} onOpenChange={(open) => { if (!open) { setEditingDependency(null); setShowAddDependency(false); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingDependency ? "Edit Dependency" : "Add Dependency"}</DialogTitle>
            <DialogDescription>Track external dependencies and blockers</DialogDescription>
          </DialogHeader>
          <DependencyForm
            initialData={editingDependency}
            onSave={(data) => {
              if (editingDependency) {
                updateDependencyMutation.mutate({ id: editingDependency.id, data });
              } else {
                createDependencyMutation.mutate(data);
              }
            }}
            isPending={updateDependencyMutation.isPending || createDependencyMutation.isPending}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Exit Criteria Dialog */}
      <Dialog open={!!editingExitCriteria || showAddExitCriteria} onOpenChange={(open) => { if (!open) { setEditingExitCriteria(null); setShowAddExitCriteria(false); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingExitCriteria ? "Edit Exit Criteria" : "Add Exit Criteria"}</DialogTitle>
            <DialogDescription>Define conditions that would terminate the initiative</DialogDescription>
          </DialogHeader>
          <ExitCriteriaForm
            initialData={editingExitCriteria}
            onSave={(data) => {
              if (editingExitCriteria) {
                updateExitCriteriaMutation.mutate({ id: editingExitCriteria.id, data });
              } else {
                createExitCriteriaMutation.mutate(data);
              }
            }}
            isPending={updateExitCriteriaMutation.isPending || createExitCriteriaMutation.isPending}
          />
        </DialogContent>
      </Dialog>

      {/* AI Synthesis Preview Modal */}
      {showSynthesisPreview && synthesisResult && (
        <Card className="fixed inset-4 z-50 overflow-auto bg-background border-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5" />
                AI-Generated Governance Content Preview
              </CardTitle>
              <Button variant="ghost" onClick={() => setShowSynthesisPreview(false)}>Close</Button>
            </div>
            <CardDescription>Review the AI suggestions before applying them</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Executive Decision Recommendation */}
            <div>
              <h3 className="font-semibold mb-2">Executive Decision Recommendation</h3>
              <div className="bg-muted p-4 rounded-md">
                <div className="flex items-center gap-2 mb-2">
                  {getExecutiveDecisionBadge(synthesisResult.executiveDecisionRecommendation.status)}
                  <span className="text-sm text-muted-foreground">Computed Readiness: {synthesisResult.computedReadiness}/5</span>
                </div>
                <p className="text-sm">{synthesisResult.executiveDecisionRecommendation.rationale}</p>
                {synthesisResult.executiveDecisionRecommendation.keyBlockers.length > 0 && (
                  <div className="mt-2">
                    <span className="text-sm text-muted-foreground">Key Blockers:</span>
                    <ul className="list-disc list-inside text-sm">
                      {synthesisResult.executiveDecisionRecommendation.keyBlockers.map((b, i) => <li key={i}>{b}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            {/* Clinical Safety */}
            <div>
              <h3 className="font-semibold mb-2">Clinical Safety Requirements</h3>
              <div className="bg-muted p-4 rounded-md space-y-2 text-sm">
                <p><strong>Framework:</strong> {synthesisResult.clinicalSafetyRequirements.regulatoryFramework}</p>
                <p><strong>Classification:</strong> {synthesisResult.clinicalSafetyRequirements.assistiveVsAutonomous}</p>
                <p><strong>Human Override:</strong> {synthesisResult.clinicalSafetyRequirements.humanOverrideRequired ? "Required" : "Not Required"}</p>
                <p><strong>Fallback:</strong> {synthesisResult.clinicalSafetyRequirements.downtimeFallbackRequired ? "Required" : "Not Required"}</p>
                {synthesisResult.clinicalSafetyRequirements.validationRequirements.length > 0 && (
                  <div>
                    <strong>Validation Requirements:</strong>
                    <ul className="list-disc list-inside mt-1">
                      {synthesisResult.clinicalSafetyRequirements.validationRequirements.map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                  </div>
                )}
                {synthesisResult.clinicalSafetyRequirements.attestationNotes && (
                  <p><strong>Notes:</strong> {synthesisResult.clinicalSafetyRequirements.attestationNotes}</p>
                )}
              </div>
            </div>

            {/* Conditions */}
            {synthesisResult.suggestedConditions.length > 0 && (
              <div>
                <h3 className="font-semibold mb-2">Suggested Conditions ({synthesisResult.suggestedConditions.length})</h3>
                <div className="space-y-2">
                  {synthesisResult.suggestedConditions.map((c, i) => (
                    <div key={i} className="bg-muted p-3 rounded-md text-sm">
                      <p className="font-medium">{c.description}</p>
                      {c.impactIfUnmet && <p className="text-muted-foreground">Impact: {c.impactIfUnmet}</p>}
                      {c.owner && <p className="text-muted-foreground">Owner: {c.owner}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Benefits */}
            {synthesisResult.suggestedBenefits.length > 0 && (
              <div>
                <h3 className="font-semibold mb-2">Suggested Benefits ({synthesisResult.suggestedBenefits.length})</h3>
                <div className="space-y-2">
                  {synthesisResult.suggestedBenefits.map((b, i) => (
                    <div key={i} className="bg-muted p-3 rounded-md text-sm">
                      <p className="font-medium">{b.benefitDescription}</p>
                      <p className="text-muted-foreground">Category: {b.benefitCategory}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Exit Criteria */}
            {synthesisResult.suggestedExitCriteria.length > 0 && (
              <div>
                <h3 className="font-semibold mb-2">Suggested Exit Criteria ({synthesisResult.suggestedExitCriteria.length})</h3>
                <div className="space-y-2">
                  {synthesisResult.suggestedExitCriteria.map((c, i) => (
                    <div key={i} className="bg-muted p-3 rounded-md text-sm">
                      <p className="font-medium">{c.criteriaDescription}</p>
                      <p className="text-muted-foreground">Threshold: {c.threshold}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button variant="outline" onClick={() => setShowSynthesisPreview(false)}>Cancel</Button>
              <Button onClick={() => applySynthesisMutation.mutate(synthesisResult)} disabled={applySynthesisMutation.isPending}>
                {applySynthesisMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Apply Governance Content
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// Form Components
function ConditionForm({ initialData, onSave, isPending }: { initialData?: any; onSave: (data: any) => void; isPending: boolean }) {
  const [description, setDescription] = useState(initialData?.description || "");
  const [status, setStatus] = useState(initialData?.status || "OPEN");
  const [owner, setOwner] = useState(initialData?.owner || "");
  const [impactIfUnmet, setImpactIfUnmet] = useState(initialData?.impactIfUnmet || "");

  return (
    <div className="space-y-4">
      <div>
        <Label>Description</Label>
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Condition description" data-testid="input-condition-description" />
      </div>
      <div>
        <Label>Status</Label>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger data-testid="select-condition-status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="OPEN">Open</SelectItem>
            <SelectItem value="MET">Met</SelectItem>
            <SelectItem value="OVERDUE">Overdue</SelectItem>
            <SelectItem value="WAIVED">Waived</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label>Owner</Label>
        <Input value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Responsible person" data-testid="input-condition-owner" />
      </div>
      <div>
        <Label>Impact if Unmet</Label>
        <Textarea value={impactIfUnmet} onChange={(e) => setImpactIfUnmet(e.target.value)} placeholder="What happens if not met?" data-testid="input-condition-impact" />
      </div>
      <DialogFooter>
        <Button onClick={() => onSave({ description, status, owner: owner || null, impactIfUnmet: impactIfUnmet || null })} disabled={!description || isPending} data-testid="button-save-condition">
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save
        </Button>
      </DialogFooter>
    </div>
  );
}

function AttestationForm({ initialData, onSave, isPending }: { initialData?: any; onSave: (data: any) => void; isPending: boolean }) {
  const [regulatoryFramework, setRegulatoryFramework] = useState(initialData?.regulatoryFramework || "NHS_DCB0129");
  const [assistiveVsAutonomous, setAssistiveVsAutonomous] = useState(initialData?.assistiveVsAutonomous || "ASSISTIVE");
  const [humanOverrideRequired, setHumanOverrideRequired] = useState(initialData?.humanOverrideRequired ?? true);
  const [downtimeFallbackRequired, setDowntimeFallbackRequired] = useState(initialData?.downtimeFallbackRequired ?? true);
  const [attestationNotes, setAttestationNotes] = useState(initialData?.attestationNotes || "");
  const [isComplete, setIsComplete] = useState(initialData?.isComplete ?? false);

  return (
    <div className="space-y-4">
      <div>
        <Label>Regulatory Framework</Label>
        <Select value={regulatoryFramework} onValueChange={setRegulatoryFramework}>
          <SelectTrigger data-testid="select-attestation-framework"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="NHS_DCB0129">NHS DCB0129</SelectItem>
            <SelectItem value="FDA_AI_ML">FDA AI/ML Guidance</SelectItem>
            <SelectItem value="ISO_14971">ISO 14971</SelectItem>
            <SelectItem value="IEC_62304">IEC 62304</SelectItem>
            <SelectItem value="MDR_EU">MDR (EU)</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label>AI Classification</Label>
        <Select value={assistiveVsAutonomous} onValueChange={setAssistiveVsAutonomous}>
          <SelectTrigger data-testid="select-attestation-classification"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ASSISTIVE">Assistive (Human in loop)</SelectItem>
            <SelectItem value="AUTONOMOUS">Autonomous (AI decides)</SelectItem>
            <SelectItem value="HYBRID">Hybrid</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center justify-between">
        <Label>Human Override Required</Label>
        <Switch checked={humanOverrideRequired} onCheckedChange={setHumanOverrideRequired} data-testid="switch-human-override" />
      </div>
      <div className="flex items-center justify-between">
        <Label>Downtime Fallback Required</Label>
        <Switch checked={downtimeFallbackRequired} onCheckedChange={setDowntimeFallbackRequired} data-testid="switch-fallback" />
      </div>
      <div className="flex items-center justify-between">
        <Label>Attestation Complete</Label>
        <Switch checked={isComplete} onCheckedChange={setIsComplete} data-testid="switch-attestation-complete" />
      </div>
      <div>
        <Label>Notes</Label>
        <Textarea value={attestationNotes} onChange={(e) => setAttestationNotes(e.target.value)} placeholder="Additional attestation notes" data-testid="input-attestation-notes" />
      </div>
      <DialogFooter>
        <Button onClick={() => onSave({ regulatoryFramework, assistiveVsAutonomous, humanOverrideRequired, downtimeFallbackRequired, attestationNotes: attestationNotes || null, isComplete })} disabled={isPending} data-testid="button-save-attestation">
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save
        </Button>
      </DialogFooter>
    </div>
  );
}

function BenefitForm({ initialData, onSave, isPending }: { initialData?: any; onSave: (data: any) => void; isPending: boolean }) {
  const [benefitDescription, setBenefitDescription] = useState(initialData?.benefitDescription || "");
  const [benefitCategory, setBenefitCategory] = useState(initialData?.benefitCategory || "OPERATIONAL");
  const [baseline, setBaseline] = useState(initialData?.baseline || "");
  const [target, setTarget] = useState(initialData?.target || "");
  const [measurementMethod, setMeasurementMethod] = useState(initialData?.measurementMethod || "");
  const [measurementTimeframe, setMeasurementTimeframe] = useState(initialData?.measurementTimeframe || "");

  return (
    <div className="space-y-4">
      <div>
        <Label>Benefit Description</Label>
        <Textarea value={benefitDescription} onChange={(e) => setBenefitDescription(e.target.value)} placeholder="Describe the expected benefit" data-testid="input-benefit-description" />
      </div>
      <div>
        <Label>Category</Label>
        <Select value={benefitCategory} onValueChange={setBenefitCategory}>
          <SelectTrigger data-testid="select-benefit-category"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="FINANCIAL">Financial</SelectItem>
            <SelectItem value="OPERATIONAL">Operational</SelectItem>
            <SelectItem value="CLINICAL">Clinical</SelectItem>
            <SelectItem value="PATIENT_EXPERIENCE">Patient Experience</SelectItem>
            <SelectItem value="SAFETY">Safety</SelectItem>
            <SelectItem value="COMPLIANCE">Compliance</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Baseline</Label>
          <Input value={baseline} onChange={(e) => setBaseline(e.target.value)} placeholder="Current state" data-testid="input-benefit-baseline" />
        </div>
        <div>
          <Label>Target</Label>
          <Input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Goal" data-testid="input-benefit-target" />
        </div>
      </div>
      <div>
        <Label>Measurement Method</Label>
        <Input value={measurementMethod} onChange={(e) => setMeasurementMethod(e.target.value)} placeholder="How will this be measured?" data-testid="input-benefit-method" />
      </div>
      <div>
        <Label>Measurement Timeframe</Label>
        <Input value={measurementTimeframe} onChange={(e) => setMeasurementTimeframe(e.target.value)} placeholder="e.g., 6 months post-implementation" data-testid="input-benefit-timeframe" />
      </div>
      <DialogFooter>
        <Button onClick={() => onSave({ benefitDescription, benefitCategory, baseline: baseline || null, target: target || null, measurementMethod: measurementMethod || null, measurementTimeframe: measurementTimeframe || null })} disabled={!benefitDescription || isPending} data-testid="button-save-benefit">
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save
        </Button>
      </DialogFooter>
    </div>
  );
}

function DependencyForm({ initialData, onSave, isPending }: { initialData?: any; onSave: (data: any) => void; isPending: boolean }) {
  const [dependencyName, setDependencyName] = useState(initialData?.dependencyName || "");
  const [description, setDescription] = useState(initialData?.description || "");
  const [status, setStatus] = useState(initialData?.status || "PENDING");
  const [owner, setOwner] = useState(initialData?.owner || "");

  return (
    <div className="space-y-4">
      <div>
        <Label>Dependency Name</Label>
        <Input value={dependencyName} onChange={(e) => setDependencyName(e.target.value)} placeholder="External system or team" data-testid="input-dependency-name" />
      </div>
      <div>
        <Label>Description</Label>
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is needed from this dependency?" data-testid="input-dependency-description" />
      </div>
      <div>
        <Label>Status</Label>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger data-testid="select-dependency-status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
            <SelectItem value="BLOCKED">Blocked</SelectItem>
            <SelectItem value="RESOLVED">Resolved</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label>Owner</Label>
        <Input value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Responsible person" data-testid="input-dependency-owner" />
      </div>
      <DialogFooter>
        <Button onClick={() => onSave({ dependencyName, description: description || null, status, owner: owner || null })} disabled={!dependencyName || isPending} data-testid="button-save-dependency">
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save
        </Button>
      </DialogFooter>
    </div>
  );
}

function ExitCriteriaForm({ initialData, onSave, isPending }: { initialData?: any; onSave: (data: any) => void; isPending: boolean }) {
  const [criteriaDescription, setCriteriaDescription] = useState(initialData?.criteriaDescription || "");
  const [threshold, setThreshold] = useState(initialData?.threshold || "");
  const [isTriggered, setIsTriggered] = useState(initialData?.isTriggered ?? false);

  return (
    <div className="space-y-4">
      <div>
        <Label>Criteria Description</Label>
        <Textarea value={criteriaDescription} onChange={(e) => setCriteriaDescription(e.target.value)} placeholder="Condition that would stop the initiative" data-testid="input-exit-criteria-description" />
      </div>
      <div>
        <Label>Threshold</Label>
        <Input value={threshold} onChange={(e) => setThreshold(e.target.value)} placeholder="Specific trigger point" data-testid="input-exit-criteria-threshold" />
      </div>
      <div className="flex items-center justify-between">
        <Label>Currently Triggered</Label>
        <Switch checked={isTriggered} onCheckedChange={setIsTriggered} data-testid="switch-exit-triggered" />
      </div>
      <DialogFooter>
        <Button onClick={() => onSave({ criteriaDescription, threshold: threshold || null, isTriggered })} disabled={!criteriaDescription || isPending} data-testid="button-save-exit-criteria">
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save
        </Button>
      </DialogFooter>
    </div>
  );
}
