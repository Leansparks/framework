import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Sparkles, ArrowLeft, ArrowRight, Check, AlertTriangle, FileText, Target, Calendar, Shield, MessageSquare, FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { RagBadge } from "@/components/ui/rag-badge";

const inputFormSchema = z.object({
  initiative_name: z.string().min(1, "Initiative name is required"),
  product_type: z.string().optional(),
  clinical_domain: z.string().optional(),
  current_phase: z.enum(["Discovery", "Pilot", "Post-Pilot", "Evaluation"]).optional(),
  completed_work: z.string().optional(),
  pilot_details: z.string().optional(),
  known_dependencies: z.string().optional(),
  known_risks: z.string().optional(),
  known_decisions: z.string().optional(),
  target_outcomes: z.string().optional(),
  free_text_notes: z.string().optional(),
});

type InputFormData = z.infer<typeof inputFormSchema>;

interface GeneratedData {
  overview: {
    title: string;
    description: string;
    success_definition: string;
  };
  milestones: Array<{
    week_label: string;
    deliverable_name: string;
    notes: string;
  }>;
  gates: Array<{
    gate_name: string;
    required_inputs: string;
    recommendation: string;
  }>;
  risks: Array<{
    risk: string;
    likelihood: number;
    impact: number;
    mitigation: string;
    owner: string;
  }>;
  decisions: Array<{
    decision_needed: string;
    options: string;
    recommendation: string;
    decision_owner: string;
  }>;
  documents: Array<{
    title: string;
    document_type: string;
    description: string;
    status: string;
  }>;
  dashboard_signals: {
    initiative_rag: string;
    alerts: string[];
  };
}

interface AutoPopulateResponse {
  success: boolean;
  initiativeId: string;
  portfolioId: string;
  portfolioName: string;
  inputContext: {
    initiative_name: string;
    product_type: string;
    clinical_domain: string;
    current_phase: string;
  };
  generated: GeneratedData;
  meta: {
    createdViaAutopopulate: boolean;
    draftStatus: string;
  };
}

interface Props {
  portfolioId: string;
  portfolioName: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function AutoPopulateInitiative({ portfolioId, portfolioName, onClose, onSuccess }: Props) {
  const [step, setStep] = useState<"input" | "review">("input");
  const [generatedData, setGeneratedData] = useState<AutoPopulateResponse | null>(null);
  const [editedData, setEditedData] = useState<GeneratedData | null>(null);
  const { toast } = useToast();

  const form = useForm<InputFormData>({
    resolver: zodResolver(inputFormSchema),
    defaultValues: {
      initiative_name: "",
      product_type: "",
      clinical_domain: "",
      current_phase: undefined,
      completed_work: "",
      pilot_details: "",
      known_dependencies: "",
      known_risks: "",
      known_decisions: "",
      target_outcomes: "",
      free_text_notes: "",
    },
  });

  const generateMutation = useMutation({
    mutationFn: async (data: InputFormData) => {
      const response = await apiRequest("POST", `/api/portfolio/${portfolioId}/initiative/autopopulate`, data);
      return response.json() as Promise<AutoPopulateResponse>;
    },
    onSuccess: (data) => {
      setGeneratedData(data);
      setEditedData(data.generated);
      setStep("review");
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives"] });
      toast({ title: "Draft saved", description: "Review the draft. You can close this and return later - the draft is saved in your initiatives list." });
    },
    onError: (error: Error) => {
      toast({ variant: "destructive", title: "Generation failed", description: error.message });
    },
  });

  const confirmMutation = useMutation({
    mutationFn: async () => {
      if (!generatedData?.initiativeId || !editedData) return;
      const response = await apiRequest("POST", `/api/portfolio/${portfolioId}/initiative/${generatedData.initiativeId}/confirm`, {
        overview: editedData.overview,
        milestones: editedData.milestones,
        gates: editedData.gates,
        risks: editedData.risks,
        decisions: editedData.decisions,
        documents: editedData.documents,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives"] });
      queryClient.invalidateQueries({ queryKey: ["/api/risks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/decisions"] });
      toast({ title: "Initiative confirmed", description: "The draft has been activated and is now an official initiative." });
      onSuccess();
    },
    onError: (error: Error) => {
      toast({ variant: "destructive", title: "Failed to confirm", description: error.message });
    },
  });

  const handleGenerate = (data: InputFormData) => {
    generateMutation.mutate(data);
  };

  const handleConfirm = () => {
    confirmMutation.mutate();
  };

  const updateOverview = (field: keyof GeneratedData["overview"], value: string) => {
    if (!editedData) return;
    setEditedData({
      ...editedData,
      overview: { ...editedData.overview, [field]: value },
    });
  };

  const updateMilestone = (index: number, field: string, value: string) => {
    if (!editedData) return;
    const updated = [...editedData.milestones];
    updated[index] = { ...updated[index], [field]: value };
    setEditedData({ ...editedData, milestones: updated });
  };

  const updateGate = (index: number, field: string, value: string) => {
    if (!editedData) return;
    const updated = [...editedData.gates];
    updated[index] = { ...updated[index], [field]: value };
    setEditedData({ ...editedData, gates: updated });
  };

  const updateRisk = (index: number, field: string, value: string | number) => {
    if (!editedData) return;
    const updated = [...editedData.risks];
    updated[index] = { ...updated[index], [field]: value };
    setEditedData({ ...editedData, risks: updated });
  };

  const updateDecision = (index: number, field: string, value: string) => {
    if (!editedData) return;
    const updated = [...editedData.decisions];
    updated[index] = { ...updated[index], [field]: value };
    setEditedData({ ...editedData, decisions: updated });
  };

  const updateDocument = (index: number, field: string, value: string) => {
    if (!editedData) return;
    const updated = [...editedData.documents];
    updated[index] = { ...updated[index], [field]: value };
    setEditedData({ ...editedData, documents: updated });
  };

  if (step === "input") {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-md bg-primary/10">
            <Sparkles className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold" data-testid="text-autopopulate-title">Auto-Populate Initiative</h2>
            <p className="text-sm text-muted-foreground">
              Provide context and let AI generate a governance-ready initiative for <span className="font-medium">{portfolioName}</span>
            </p>
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleGenerate)} className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Basic Information</CardTitle>
                <CardDescription>Core details about the initiative</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="initiative_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Initiative Name *</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Remote Patient Monitoring Platform" {...field} data-testid="input-initiative-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="product_type"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Product Type</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g., Medical Device, Software" {...field} data-testid="input-product-type" />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="clinical_domain"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Clinical Domain</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g., Cardiology, Oncology" {...field} data-testid="input-clinical-domain" />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="current_phase"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Current Phase</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-current-phase">
                              <SelectValue placeholder="Select phase" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Discovery">Discovery</SelectItem>
                            <SelectItem value="Pilot">Pilot</SelectItem>
                            <SelectItem value="Post-Pilot">Post-Pilot</SelectItem>
                            <SelectItem value="Evaluation">Evaluation</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Context & Progress</CardTitle>
                <CardDescription>What has been done and what is planned</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="completed_work"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Completed Work</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Describe work completed to date..." 
                          className="min-h-[80px]"
                          {...field} 
                          data-testid="textarea-completed-work"
                        />
                      </FormControl>
                      <FormDescription>Include key achievements, milestones reached, and deliverables completed</FormDescription>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="pilot_details"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Pilot Details</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Describe any pilot activities, sites, or results..." 
                          className="min-h-[80px]"
                          {...field} 
                          data-testid="textarea-pilot-details"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="target_outcomes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Target Outcomes</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="What outcomes are expected from this initiative..." 
                          className="min-h-[80px]"
                          {...field} 
                          data-testid="textarea-target-outcomes"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Known Factors</CardTitle>
                <CardDescription>Dependencies, risks, and decisions already identified</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="known_dependencies"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Known Dependencies</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="List any dependencies on other initiatives, systems, or resources..." 
                          className="min-h-[80px]"
                          {...field} 
                          data-testid="textarea-known-dependencies"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="known_risks"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Known Risks</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="List any risks already identified..." 
                          className="min-h-[80px]"
                          {...field} 
                          data-testid="textarea-known-risks"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="known_decisions"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Known Decisions</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="List any decisions pending or already made..." 
                          className="min-h-[80px]"
                          {...field} 
                          data-testid="textarea-known-decisions"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Additional Notes</CardTitle>
                <CardDescription>Any other context that may be helpful</CardDescription>
              </CardHeader>
              <CardContent>
                <FormField
                  control={form.control}
                  name="free_text_notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Textarea 
                          placeholder="Add any additional context, background information, or notes..." 
                          className="min-h-[120px]"
                          {...field} 
                          data-testid="textarea-free-notes"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <div className="flex items-center justify-between gap-4">
              <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel">
                Cancel
              </Button>
              <Button type="submit" disabled={generateMutation.isPending} data-testid="button-generate">
                {generateMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Generate Draft
                  </>
                )}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    );
  }

  // Review step
  if (!editedData || !generatedData) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => setStep("input")} data-testid="button-back-to-input">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h2 className="text-lg font-semibold" data-testid="text-review-title">Review Generated Draft</h2>
            <p className="text-sm text-muted-foreground">
              Edit any fields before confirming. This is a draft and nothing is saved yet.
            </p>
          </div>
        </div>
        <Badge variant="secondary" className="gap-1">
          <AlertTriangle className="h-3 w-3" />
          Draft - Pending Confirmation
        </Badge>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base">Initiative Overview</CardTitle>
              <CardDescription>Core information about the initiative</CardDescription>
            </div>
            <RagBadge status={(editedData.dashboard_signals?.initiative_rag || "GREEN") as "RED" | "AMBER" | "GREEN"} />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium">Title</label>
            <Input
              value={editedData.overview.title}
              onChange={(e) => updateOverview("title", e.target.value)}
              data-testid="input-edit-title"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Description</label>
            <Textarea
              value={editedData.overview.description}
              onChange={(e) => updateOverview("description", e.target.value)}
              className="min-h-[100px]"
              data-testid="textarea-edit-description"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Success Definition</label>
            <Textarea
              value={editedData.overview.success_definition}
              onChange={(e) => updateOverview("success_definition", e.target.value)}
              className="min-h-[80px]"
              data-testid="textarea-edit-success"
            />
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="milestones" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="milestones" className="gap-1" data-testid="tab-milestones">
            <Calendar className="h-4 w-4" />
            Milestones
          </TabsTrigger>
          <TabsTrigger value="gates" className="gap-1" data-testid="tab-gates">
            <Target className="h-4 w-4" />
            Gates
          </TabsTrigger>
          <TabsTrigger value="risks" className="gap-1" data-testid="tab-risks">
            <Shield className="h-4 w-4" />
            Risks
          </TabsTrigger>
          <TabsTrigger value="decisions" className="gap-1" data-testid="tab-decisions">
            <MessageSquare className="h-4 w-4" />
            Decisions
          </TabsTrigger>
          <TabsTrigger value="documents" className="gap-1" data-testid="tab-documents">
            <FolderOpen className="h-4 w-4" />
            Documents
          </TabsTrigger>
        </TabsList>

        <TabsContent value="milestones" className="space-y-4 mt-4">
          {editedData.milestones.map((milestone, index) => (
            <Card key={index}>
              <CardContent className="pt-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="text-sm font-medium">Week Label</label>
                    <Input
                      value={milestone.week_label}
                      onChange={(e) => updateMilestone(index, "week_label", e.target.value)}
                      data-testid={`input-milestone-week-${index}`}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="text-sm font-medium">Deliverable</label>
                    <Input
                      value={milestone.deliverable_name}
                      onChange={(e) => updateMilestone(index, "deliverable_name", e.target.value)}
                      data-testid={`input-milestone-deliverable-${index}`}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium">Notes</label>
                  <Textarea
                    value={milestone.notes}
                    onChange={(e) => updateMilestone(index, "notes", e.target.value)}
                    data-testid={`textarea-milestone-notes-${index}`}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
          {editedData.milestones.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">No milestones generated</p>
          )}
        </TabsContent>

        <TabsContent value="gates" className="space-y-4 mt-4">
          {editedData.gates.map((gate, index) => (
            <Card key={index}>
              <CardContent className="pt-4 space-y-3">
                <div>
                  <label className="text-sm font-medium">Gate Name</label>
                  <Input
                    value={gate.gate_name}
                    onChange={(e) => updateGate(index, "gate_name", e.target.value)}
                    data-testid={`input-gate-name-${index}`}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Required Inputs</label>
                  <Textarea
                    value={gate.required_inputs}
                    onChange={(e) => updateGate(index, "required_inputs", e.target.value)}
                    data-testid={`textarea-gate-inputs-${index}`}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Recommendation</label>
                  <Textarea
                    value={gate.recommendation}
                    onChange={(e) => updateGate(index, "recommendation", e.target.value)}
                    data-testid={`textarea-gate-recommendation-${index}`}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
          {editedData.gates.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">No decision gates generated</p>
          )}
        </TabsContent>

        <TabsContent value="risks" className="space-y-4 mt-4">
          {editedData.risks.map((risk, index) => (
            <Card key={index}>
              <CardContent className="pt-4 space-y-3">
                <div>
                  <label className="text-sm font-medium">Risk Description</label>
                  <Textarea
                    value={risk.risk}
                    onChange={(e) => updateRisk(index, "risk", e.target.value)}
                    data-testid={`textarea-risk-description-${index}`}
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="text-sm font-medium">Likelihood (1-5)</label>
                    <Input
                      type="number"
                      min={1}
                      max={5}
                      value={risk.likelihood}
                      onChange={(e) => updateRisk(index, "likelihood", parseInt(e.target.value) || 3)}
                      data-testid={`input-risk-likelihood-${index}`}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Impact (1-5)</label>
                    <Input
                      type="number"
                      min={1}
                      max={5}
                      value={risk.impact}
                      onChange={(e) => updateRisk(index, "impact", parseInt(e.target.value) || 3)}
                      data-testid={`input-risk-impact-${index}`}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="text-sm font-medium">Owner</label>
                    <Input
                      value={risk.owner}
                      onChange={(e) => updateRisk(index, "owner", e.target.value)}
                      data-testid={`input-risk-owner-${index}`}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium">Mitigation</label>
                  <Textarea
                    value={risk.mitigation}
                    onChange={(e) => updateRisk(index, "mitigation", e.target.value)}
                    data-testid={`textarea-risk-mitigation-${index}`}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
          {editedData.risks.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">No risks generated</p>
          )}
        </TabsContent>

        <TabsContent value="decisions" className="space-y-4 mt-4">
          {editedData.decisions.map((decision, index) => (
            <Card key={index}>
              <CardContent className="pt-4 space-y-3">
                <div>
                  <label className="text-sm font-medium">Decision Needed</label>
                  <Textarea
                    value={decision.decision_needed}
                    onChange={(e) => updateDecision(index, "decision_needed", e.target.value)}
                    data-testid={`textarea-decision-needed-${index}`}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Options</label>
                  <Textarea
                    value={decision.options}
                    onChange={(e) => updateDecision(index, "options", e.target.value)}
                    data-testid={`textarea-decision-options-${index}`}
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-sm font-medium">Recommendation</label>
                    <Textarea
                      value={decision.recommendation}
                      onChange={(e) => updateDecision(index, "recommendation", e.target.value)}
                      data-testid={`textarea-decision-recommendation-${index}`}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Decision Owner</label>
                    <Input
                      value={decision.decision_owner}
                      onChange={(e) => updateDecision(index, "decision_owner", e.target.value)}
                      data-testid={`input-decision-owner-${index}`}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {editedData.decisions.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">No decisions generated</p>
          )}
        </TabsContent>

        <TabsContent value="documents" className="space-y-4 mt-4">
          {editedData.documents.map((doc, index) => (
            <Card key={index}>
              <CardContent className="pt-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-sm font-medium">Document Title</label>
                    <Input
                      value={doc.title}
                      onChange={(e) => updateDocument(index, "title", e.target.value)}
                      data-testid={`input-document-title-${index}`}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Document Type</label>
                    <Input
                      value={doc.document_type}
                      onChange={(e) => updateDocument(index, "document_type", e.target.value)}
                      data-testid={`input-document-type-${index}`}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium">Description</label>
                  <Textarea
                    value={doc.description}
                    onChange={(e) => updateDocument(index, "description", e.target.value)}
                    data-testid={`textarea-document-description-${index}`}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
          {editedData.documents.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">No documents generated</p>
          )}
        </TabsContent>
      </Tabs>

      <Separator />

      <div className="flex items-center justify-between gap-4">
        <Button variant="outline" onClick={() => setStep("input")} data-testid="button-back">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Edit
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={onClose} data-testid="button-discard">
            Discard
          </Button>
          <Button onClick={handleConfirm} disabled={confirmMutation.isPending} data-testid="button-confirm-save">
            {confirmMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Check className="mr-2 h-4 w-4" />
                Confirm & Save Initiative
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
