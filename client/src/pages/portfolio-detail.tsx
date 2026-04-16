import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams, Link } from "wouter";
import { 
  ArrowLeft, Plus, FolderKanban, AlertTriangle, Clock, 
  CheckCircle, FileText, History, Users, Edit, Trash2, Download, Loader2, Sparkles
} from "lucide-react";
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
import { StatCard, MetricCard } from "@/components/ui/stat-card";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { useRequireAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import type { Portfolio, Initiative, Risk, Decision, Evaluation, WeeklySnapshot } from "@shared/schema";
import { AutoPopulateInitiative } from "@/components/auto-populate-initiative";

const initiativeSchema = z.object({
  title: z.string().min(1, "Title is required"),
  problem: z.string().optional(),
  targetUsers: z.string().optional(),
  expectedOutcomes: z.string().optional(),
  owner: z.string().optional(),
  stage: z.enum(["DISCOVERY", "PLANNING", "EXECUTION", "MONITORING", "CLOSED"]).default("DISCOVERY"),
  priority: z.coerce.number().min(1).max(5).default(3),
  readiness: z.coerce.number().min(1).max(5).default(1),
  rag: z.enum(["RED", "AMBER", "GREEN"]).default("GREEN"),
  accountable: z.string().optional(),
  responsible: z.string().optional(),
  consulted: z.string().optional(),
  informed: z.string().optional(),
});

type InitiativeForm = z.infer<typeof initiativeSchema>;

export default function PortfolioDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useRequireAuth();
  const [, setLocation] = useLocation();
  const [isCreateInitiativeOpen, setIsCreateInitiativeOpen] = useState(false);
  const [isAutoPopulateOpen, setIsAutoPopulateOpen] = useState(false);
  const [isEditInitiativeOpen, setIsEditInitiativeOpen] = useState(false);
  const [editingInitiative, setEditingInitiative] = useState<Initiative | null>(null);
  const [deleteInitiativeId, setDeleteInitiativeId] = useState<string | null>(null);
  const [viewingSnapshot, setViewingSnapshot] = useState<WeeklySnapshot | null>(null);
  const { toast } = useToast();

  const isAdmin = user?.role === "SUPER_ADMIN" || user?.role === "ADMIN";
  const isSuperAdmin = user?.role === "SUPER_ADMIN";

  const { data: portfolio, isLoading: portfolioLoading } = useQuery<Portfolio>({
    queryKey: ["/api/portfolios", id],
  });

  const { data: initiatives } = useQuery<Initiative[]>({
    queryKey: ["/api/initiatives", { portfolioId: id }],
    queryFn: async () => {
      const res = await fetch(`/api/initiatives?portfolioId=${id}`);
      return res.json();
    },
  });

  const { data: risks } = useQuery<Risk[]>({
    queryKey: ["/api/risks", { portfolioId: id }],
    queryFn: async () => {
      const res = await fetch(`/api/risks?portfolioId=${id}`);
      return res.json();
    },
  });

  const { data: decisions } = useQuery<Decision[]>({
    queryKey: ["/api/decisions", { portfolioId: id }],
    queryFn: async () => {
      const res = await fetch(`/api/decisions?portfolioId=${id}`);
      return res.json();
    },
  });

  const { data: evaluations } = useQuery<Evaluation[]>({
    queryKey: ["/api/evaluations", { portfolioId: id }],
    queryFn: async () => {
      const res = await fetch(`/api/evaluations?portfolioId=${id}`);
      return res.json();
    },
  });

  const { data: snapshots } = useQuery<WeeklySnapshot[]>({
    queryKey: ["/api/portfolios", id, "snapshots"],
    queryFn: async () => {
      const res = await fetch(`/api/portfolios/${id}/snapshots`);
      return res.json();
    },
  });

  const { data: openaiStatus } = useQuery<{ configured: boolean }>({
    queryKey: ["/api/check-openai-key"],
  });

  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerateDocuments = async () => {
    if (!id) return;
    
    setIsGenerating(true);
    try {
      const response = await fetch(`/api/portfolios/${id}/generate-documents`, {
        method: "POST",
        credentials: "include",
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to generate documents");
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${portfolio?.name?.replace(/[^a-zA-Z0-9-_\s]/g, "").replace(/\s+/g, "_") || "Portfolio"}_Phase0_Master_Deliverable.docx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({ title: "Document generated successfully", description: "Your Phase 0 master deliverable has been downloaded." });
    } catch (error) {
      toast({ 
        variant: "destructive", 
        title: "Failed to generate documents", 
        description: error instanceof Error ? error.message : "Please try again later" 
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const form = useForm<InitiativeForm>({
    resolver: zodResolver(initiativeSchema),
    defaultValues: {
      title: "",
      problem: "",
      targetUsers: "",
      expectedOutcomes: "",
      owner: "",
      stage: "DISCOVERY",
      priority: 3,
      readiness: 1,
      rag: "GREEN",
      accountable: "",
      responsible: "",
      consulted: "",
      informed: "",
    },
  });

  const createInitiativeMutation = useMutation({
    mutationFn: async (data: InitiativeForm) => {
      const response = await apiRequest("POST", "/api/initiatives", { ...data, portfolioId: id });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives"] });
      setIsCreateInitiativeOpen(false);
      form.reset();
      toast({ title: "Initiative created successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Failed to create initiative" });
    },
  });

  const editForm = useForm<InitiativeForm>({
    resolver: zodResolver(initiativeSchema),
    defaultValues: {
      title: "",
      problem: "",
      targetUsers: "",
      expectedOutcomes: "",
      owner: "",
      stage: "DISCOVERY",
      priority: 3,
      readiness: 1,
      rag: "GREEN",
      accountable: "",
      responsible: "",
      consulted: "",
      informed: "",
    },
  });

  const updateInitiativeMutation = useMutation({
    mutationFn: async (data: InitiativeForm & { id: string }) => {
      const { id: initiativeId, ...rest } = data;
      const response = await apiRequest("PATCH", `/api/initiatives/${initiativeId}`, rest);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives"] });
      setIsEditInitiativeOpen(false);
      setEditingInitiative(null);
      editForm.reset();
      toast({ title: "Initiative updated successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Failed to update initiative" });
    },
  });

  const deleteInitiativeMutation = useMutation({
    mutationFn: async (initiativeId: string) => {
      const response = await apiRequest("DELETE", `/api/initiatives/${initiativeId}`);
      if (response.status === 204) return null;
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/initiatives"] });
      setDeleteInitiativeId(null);
      toast({ title: "Initiative deleted successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Failed to delete initiative" });
    },
  });

  const generateSnapshotMutation = useMutation({
    mutationFn: async () => {
      const now = new Date();
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - now.getDay());
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      
      const response = await apiRequest("POST", "/api/snapshots", {
        portfolioId: id,
        weekStart: weekStart.toISOString(),
        weekEnd: weekEnd.toISOString(),
        headline: `Week of ${format(weekStart, "dd MMM yyyy")}`,
        summary: `Weekly snapshot generated for ${portfolio?.name || "Portfolio"}`,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios", id, "snapshots"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/latest-snapshot"] });
      toast({ title: "Snapshot generated successfully", description: "Weekly snapshot has been created." });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Failed to generate snapshot", description: "Please try again later." });
    },
  });

  const handleEditInitiative = (initiative: Initiative) => {
    setEditingInitiative(initiative);
    editForm.reset({
      title: initiative.title,
      problem: initiative.problem || "",
      targetUsers: initiative.targetUsers || "",
      expectedOutcomes: initiative.expectedOutcomes || "",
      owner: initiative.owner || "",
      stage: initiative.stage as "DISCOVERY" | "PLANNING" | "EXECUTION" | "MONITORING" | "CLOSED",
      priority: initiative.priority,
      readiness: initiative.readiness,
      rag: initiative.rag as "RED" | "AMBER" | "GREEN",
      accountable: initiative.accountable || "",
      responsible: initiative.responsible || "",
      consulted: initiative.consulted || "",
      informed: initiative.informed || "",
    });
    setIsEditInitiativeOpen(true);
  };

  const initiativeColumns: Column<Initiative>[] = [
    { key: "code", header: "Code", sortable: true, cell: (row) => <span className="font-mono text-xs">{row.code}</span> },
    { key: "title", header: "Title", sortable: true, cell: (row) => (
      <div className="flex items-center gap-2">
        <span className="font-medium">{row.title}</span>
        {row.status === "DRAFT" && <StatusBadge status="DRAFT" />}
      </div>
    ) },
    { key: "owner", header: "Owner", sortable: true, cell: (row) => row.owner || "-" },
    { key: "stage", header: "Stage", sortable: true, cell: (row) => <StatusBadge status={row.stage} /> },
    { key: "priority", header: "Priority", sortable: true, cell: (row) => <PriorityBadge priority={row.priority} /> },
    { key: "readiness", header: "Readiness", sortable: true, cell: (row) => <ReadinessBadge readiness={row.readiness} /> },
    { key: "rag", header: "RAG", sortable: true, cell: (row) => <RagBadge status={row.rag} size="sm" /> },
    ...(isAdmin ? [{
      key: "actions" as keyof Initiative,
      header: "Actions",
      cell: (row: Initiative) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => handleEditInitiative(row)}
            data-testid={`button-edit-initiative-${row.id}`}
          >
            <Edit className="h-4 w-4" />
          </Button>
          {isSuperAdmin && (
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setDeleteInitiativeId(row.id)}
              data-testid={`button-delete-initiative-${row.id}`}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    }] : []),
  ];

  const riskColumns: Column<Risk>[] = [
    { key: "code", header: "Code", sortable: true, cell: (row) => <span className="font-mono text-xs">{row.code}</span> },
    { key: "risk", header: "Description", sortable: true, cell: (row) => <span className="line-clamp-1">{row.risk}</span> },
    { key: "severity", header: "Severity", sortable: true, cell: (row) => <span className="font-semibold">{row.likelihood * row.impact}</span> },
    { key: "owner", header: "Owner", sortable: true, cell: (row) => row.owner || "-" },
    { key: "rag", header: "RAG", sortable: true, cell: (row) => <RagBadge status={row.rag} size="sm" /> },
  ];

  const decisionColumns: Column<Decision>[] = [
    { key: "code", header: "Code", sortable: true, cell: (row) => <span className="font-mono text-xs">{row.code}</span> },
    { key: "decisionNeeded", header: "Decision", sortable: true, cell: (row) => <span className="line-clamp-1">{row.decisionNeeded}</span> },
    { key: "decisionOwner", header: "Owner", sortable: true, cell: (row) => row.decisionOwner || "-" },
    { key: "dueDate", header: "Due", sortable: true, cell: (row) => row.dueDate ? format(new Date(row.dueDate), "dd MMM") : "-" },
    { key: "status", header: "Status", sortable: true, cell: (row) => <StatusBadge status={row.status} /> },
  ];

  if (portfolioLoading) {
    return (
      <div className="p-8 space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!portfolio) {
    return (
      <div className="p-8">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <p className="text-muted-foreground">Portfolio not found</p>
            <Button variant="ghost" onClick={() => setLocation("/portfolios")}>
              Back to Portfolios
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const redInitiatives = initiatives?.filter(i => i.rag === "RED").length || 0;
  const highRisks = risks?.filter(r => r.likelihood * r.impact >= 9 && !r.isMitigated).length || 0;
  const pendingDecisions = decisions?.filter(d => d.status === "PENDING" || d.status === "DEFERRED").length || 0;

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <Button variant="ghost" size="sm" className="mb-2" onClick={() => setLocation("/portfolios")}>
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back to Portfolios
          </Button>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{portfolio.name}</h1>
            <RagBadge status={portfolio.rag} />
          </div>
          {portfolio.objective && (
            <p className="text-muted-foreground mt-1 max-w-2xl">{portfolio.objective}</p>
          )}
          <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground flex-wrap">
            {portfolio.sponsor && <span>Sponsor: {portfolio.sponsor}</span>}
            {portfolio.timeframe && <span>Timeframe: {portfolio.timeframe}</span>}
          </div>
        </div>
        {isAdmin && (
          <Button 
            onClick={handleGenerateDocuments} 
            disabled={isGenerating || !openaiStatus?.configured}
            data-testid="button-generate-documents"
          >
            {isGenerating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            {isGenerating ? "Generating..." : "Generate Report"}
          </Button>
        )}
      </div>
      
      {isAdmin && !openaiStatus?.configured && (
        <Card className="border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950">
          <CardContent className="flex items-center gap-3 py-4">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            <p className="text-sm text-amber-800 dark:text-amber-200">
              OpenAI API key not configured. Add your OPENAI_API_KEY in the Secrets tab to enable AI-powered document generation.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard label="Initiatives" value={initiatives?.length || 0} color={redInitiatives > 0 ? "red" : "default"} />
        <MetricCard label="High Risks" value={highRisks} color={highRisks > 0 ? "amber" : "default"} />
        <MetricCard label="Open Decisions" value={pendingDecisions} color={pendingDecisions > 3 ? "amber" : "default"} />
        <MetricCard label="Active Evaluations" value={evaluations?.filter(e => e.status === "IN_PROGRESS" || e.status === "SCORING").length || 0} />
      </div>

      <Tabs defaultValue="initiatives" className="space-y-4">
        <TabsList>
          <TabsTrigger value="initiatives" data-testid="tab-initiatives">
            <FolderKanban className="mr-2 h-4 w-4" />
            Initiatives ({initiatives?.length || 0})
          </TabsTrigger>
          <TabsTrigger value="risks" data-testid="tab-risks">
            <AlertTriangle className="mr-2 h-4 w-4" />
            Risks ({risks?.length || 0})
          </TabsTrigger>
          <TabsTrigger value="decisions" data-testid="tab-decisions">
            <Clock className="mr-2 h-4 w-4" />
            Decisions ({decisions?.length || 0})
          </TabsTrigger>
          <TabsTrigger value="evaluations" data-testid="tab-evaluations">
            <CheckCircle className="mr-2 h-4 w-4" />
            Evaluations ({evaluations?.length || 0})
          </TabsTrigger>
          <TabsTrigger value="snapshots" data-testid="tab-snapshots">
            <History className="mr-2 h-4 w-4" />
            Snapshots ({snapshots?.length || 0})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="initiatives" className="space-y-4">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <h2 className="text-lg font-semibold">Initiatives</h2>
            {isAdmin && (
              <div className="flex items-center gap-2 flex-wrap">
                {openaiStatus?.configured && (
                  <Dialog open={isAutoPopulateOpen} onOpenChange={setIsAutoPopulateOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline" data-testid="button-autopopulate-initiative">
                        Generate Initiative
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                      <AutoPopulateInitiative
                        portfolioId={id!}
                        portfolioName={portfolio?.name || "Portfolio"}
                        onClose={() => setIsAutoPopulateOpen(false)}
                        onSuccess={() => {
                          setIsAutoPopulateOpen(false);
                          queryClient.invalidateQueries({ queryKey: ["/api/initiatives"] });
                        }}
                      />
                    </DialogContent>
                  </Dialog>
                )}
                <Dialog open={isCreateInitiativeOpen} onOpenChange={setIsCreateInitiativeOpen}>
                  <DialogTrigger asChild>
                    <Button data-testid="button-create-initiative">
                      <Plus className="mr-2 h-4 w-4" />
                      New Initiative
                    </Button>
                  </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Create Initiative</DialogTitle>
                    <DialogDescription>Add a new initiative to this portfolio.</DialogDescription>
                  </DialogHeader>
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit((data) => createInitiativeMutation.mutate(data))} className="space-y-4">
                      <FormField control={form.control} name="title" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Title</FormLabel>
                          <FormControl><Input placeholder="Initiative title" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="problem" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Problem Statement</FormLabel>
                          <FormControl><Textarea placeholder="What problem does this solve?" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <div className="grid grid-cols-2 gap-4">
                        <FormField control={form.control} name="owner" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Owner</FormLabel>
                            <FormControl><Input placeholder="Initiative owner" {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={form.control} name="stage" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Stage</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                              <SelectContent>
                                <SelectItem value="DISCOVERY">Discovery</SelectItem>
                                <SelectItem value="PLANNING">Planning</SelectItem>
                                <SelectItem value="EXECUTION">Execution</SelectItem>
                                <SelectItem value="MONITORING">Monitoring</SelectItem>
                                <SelectItem value="CLOSED">Closed</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                      <div className="grid grid-cols-3 gap-4">
                        <FormField control={form.control} name="priority" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Priority (1-5)</FormLabel>
                            <FormControl><Input type="number" min={1} max={5} {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={form.control} name="readiness" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Readiness (1-5)</FormLabel>
                            <FormControl><Input type="number" min={1} max={5} {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={form.control} name="rag" render={({ field }) => (
                          <FormItem>
                            <FormLabel>RAG Status</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                              <SelectContent>
                                <SelectItem value="GREEN">Green</SelectItem>
                                <SelectItem value="AMBER">Amber</SelectItem>
                                <SelectItem value="RED">Red</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                      <div className="border-t pt-4">
                        <h4 className="font-medium mb-3">RACI Assignment</h4>
                        <div className="grid grid-cols-2 gap-4">
                          <FormField control={form.control} name="accountable" render={({ field }) => (
                            <FormItem>
                              <FormLabel>Accountable</FormLabel>
                              <FormControl><Input placeholder="Who is accountable?" {...field} /></FormControl>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="responsible" render={({ field }) => (
                            <FormItem>
                              <FormLabel>Responsible</FormLabel>
                              <FormControl><Input placeholder="Who is responsible?" {...field} /></FormControl>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="consulted" render={({ field }) => (
                            <FormItem>
                              <FormLabel>Consulted</FormLabel>
                              <FormControl><Input placeholder="Who should be consulted?" {...field} /></FormControl>
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="informed" render={({ field }) => (
                            <FormItem>
                              <FormLabel>Informed</FormLabel>
                              <FormControl><Input placeholder="Who should be informed?" {...field} /></FormControl>
                            </FormItem>
                          )} />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2 pt-4">
                        <Button type="button" variant="outline" onClick={() => setIsCreateInitiativeOpen(false)}>Cancel</Button>
                        <Button type="submit" disabled={createInitiativeMutation.isPending}>
                          {createInitiativeMutation.isPending ? "Creating..." : "Create Initiative"}
                        </Button>
                      </div>
                    </form>
                  </Form>
                </DialogContent>
                </Dialog>
              </div>
            )}
          </div>
          <Card>
            <CardContent className="p-0">
              <DataTable
                data={initiatives || []}
                columns={initiativeColumns}
                searchable
                searchKeys={["title", "owner", "code"]}
                onRowClick={(row) => setLocation(`/initiatives/${row.id}`)}
                emptyMessage="No initiatives in this portfolio"
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="risks" className="space-y-4">
          <Card>
            <CardContent className="p-0">
              <DataTable data={risks || []} columns={riskColumns} emptyMessage="No risks recorded" />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="decisions" className="space-y-4">
          <Card>
            <CardContent className="p-0">
              <DataTable data={decisions || []} columns={decisionColumns} emptyMessage="No decisions recorded" />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="evaluations" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {evaluations?.map((evaluation) => (
              <Card key={evaluation.id} className="hover-elevate cursor-pointer" onClick={() => setLocation(`/evaluations/${evaluation.id}`)}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base">{evaluation.title}</CardTitle>
                    <StatusBadge status={evaluation.status} />
                  </div>
                  <CardDescription>{evaluation.evaluationType}</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground line-clamp-2">{evaluation.notes || "No description"}</p>
                </CardContent>
              </Card>
            ))}
            {(!evaluations || evaluations.length === 0) && (
              <p className="text-muted-foreground col-span-full text-center py-8">No evaluations for this portfolio</p>
            )}
          </div>
        </TabsContent>

        <TabsContent value="snapshots" className="space-y-4">
          {isAdmin && (
            <div className="flex justify-end">
              <Button
                onClick={() => generateSnapshotMutation.mutate()}
                disabled={generateSnapshotMutation.isPending}
                data-testid="button-generate-snapshot"
              >
                {generateSnapshotMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-2" />
                    Generate Weekly Snapshot
                  </>
                )}
              </Button>
            </div>
          )}
          <div className="space-y-4">
            {snapshots?.map((snapshot) => (
              <Card 
                key={snapshot.id} 
                className="hover-elevate cursor-pointer"
                onClick={() => setViewingSnapshot(snapshot)}
                data-testid={`card-snapshot-${snapshot.id}`}
              >
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base">
                      Week of {format(new Date(snapshot.weekStart), "dd MMM yyyy")}
                    </CardTitle>
                    <Badge variant="secondary">Read-only</Badge>
                  </div>
                  {snapshot.headline && <CardDescription>{snapshot.headline}</CardDescription>}
                </CardHeader>
                {snapshot.summary && (
                  <CardContent>
                    <p className="text-sm">{snapshot.summary}</p>
                  </CardContent>
                )}
              </Card>
            ))}
            {(!snapshots || snapshots.length === 0) && (
              <p className="text-muted-foreground text-center py-8">No weekly snapshots generated yet</p>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Edit Initiative Dialog */}
      <Dialog open={isEditInitiativeOpen} onOpenChange={(open) => {
        setIsEditInitiativeOpen(open);
        if (!open) {
          setEditingInitiative(null);
          editForm.reset();
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Initiative</DialogTitle>
            <DialogDescription>Update the initiative details.</DialogDescription>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit((data) => {
              if (editingInitiative) {
                updateInitiativeMutation.mutate({ ...data, id: editingInitiative.id });
              }
            })} className="space-y-4">
              <FormField control={editForm.control} name="title" render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl><Input placeholder="Initiative title" {...field} data-testid="input-edit-title" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={editForm.control} name="problem" render={({ field }) => (
                <FormItem>
                  <FormLabel>Problem Statement</FormLabel>
                  <FormControl><Textarea placeholder="Describe the problem..." {...field} data-testid="textarea-edit-problem" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={editForm.control} name="expectedOutcomes" render={({ field }) => (
                <FormItem>
                  <FormLabel>Expected Outcomes</FormLabel>
                  <FormControl><Textarea placeholder="What outcomes are expected..." {...field} data-testid="textarea-edit-outcomes" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={editForm.control} name="targetUsers" render={({ field }) => (
                <FormItem>
                  <FormLabel>Target Users</FormLabel>
                  <FormControl><Input placeholder="Who will benefit..." {...field} data-testid="input-edit-target-users" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="grid grid-cols-2 gap-4">
                <FormField control={editForm.control} name="owner" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Owner</FormLabel>
                    <FormControl><Input placeholder="Owner name" {...field} data-testid="input-edit-owner" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={editForm.control} name="stage" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stage</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger data-testid="select-edit-stage">
                          <SelectValue placeholder="Select stage" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="DISCOVERY">Discovery</SelectItem>
                        <SelectItem value="PLANNING">Planning</SelectItem>
                        <SelectItem value="EXECUTION">Execution</SelectItem>
                        <SelectItem value="MONITORING">Monitoring</SelectItem>
                        <SelectItem value="CLOSED">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <FormField control={editForm.control} name="priority" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priority (1-5)</FormLabel>
                    <FormControl>
                      <Input type="number" min={1} max={5} {...field} data-testid="input-edit-priority" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={editForm.control} name="readiness" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Readiness (1-5)</FormLabel>
                    <FormControl>
                      <Input type="number" min={1} max={5} {...field} data-testid="input-edit-readiness" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={editForm.control} name="rag" render={({ field }) => (
                  <FormItem>
                    <FormLabel>RAG Status</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger data-testid="select-edit-rag">
                          <SelectValue placeholder="Select RAG" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="RED">Red</SelectItem>
                        <SelectItem value="AMBER">Amber</SelectItem>
                        <SelectItem value="GREEN">Green</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField control={editForm.control} name="accountable" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Accountable</FormLabel>
                    <FormControl><Input placeholder="Accountable person" {...field} data-testid="input-edit-accountable" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={editForm.control} name="responsible" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Responsible</FormLabel>
                    <FormControl><Input placeholder="Responsible person" {...field} data-testid="input-edit-responsible" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField control={editForm.control} name="consulted" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Consulted</FormLabel>
                    <FormControl><Input placeholder="Consulted parties" {...field} data-testid="input-edit-consulted" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={editForm.control} name="informed" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Informed</FormLabel>
                    <FormControl><Input placeholder="Informed parties" {...field} data-testid="input-edit-informed" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsEditInitiativeOpen(false)} data-testid="button-cancel-edit">
                  Cancel
                </Button>
                <Button type="submit" disabled={updateInitiativeMutation.isPending} data-testid="button-save-edit">
                  {updateInitiativeMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : "Save Changes"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteInitiativeId} onOpenChange={(open) => !open && setDeleteInitiativeId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Initiative</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this initiative? This action cannot be undone and will also delete all associated milestones, risks, decisions, and documents.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 mt-4">
            <Button type="button" variant="outline" onClick={() => setDeleteInitiativeId(null)} data-testid="button-cancel-delete">
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteInitiativeId && deleteInitiativeMutation.mutate(deleteInitiativeId)}
              disabled={deleteInitiativeMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteInitiativeMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : "Delete Initiative"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Snapshot Detail Dialog */}
      <Dialog open={!!viewingSnapshot} onOpenChange={(open) => !open && setViewingSnapshot(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              Weekly Snapshot - {viewingSnapshot && format(new Date(viewingSnapshot.weekStart), "dd MMM yyyy")}
            </DialogTitle>
            <DialogDescription>
              {viewingSnapshot?.headline || "Captured portfolio state for this week"}
            </DialogDescription>
          </DialogHeader>
          
          {viewingSnapshot && (
            <div className="space-y-6 mt-4">
              {viewingSnapshot.summary && (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium text-muted-foreground">Summary</h4>
                  <p className="text-sm">{viewingSnapshot.summary}</p>
                </div>
              )}

              {viewingSnapshot.executiveInterpretation && (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium text-muted-foreground">Executive Interpretation</h4>
                  <p className="text-sm">{viewingSnapshot.executiveInterpretation}</p>
                </div>
              )}

              {(() => {
                const initiatives = viewingSnapshot.initiativesJson as Initiative[] | null;
                if (!initiatives || !Array.isArray(initiatives) || initiatives.length === 0) return null;
                return (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Initiatives ({initiatives.length})</h4>
                    <div className="border rounded-md overflow-hidden">
                      <table className="w-full text-sm">
                        <thead className="bg-muted">
                          <tr>
                            <th className="text-left p-2 font-medium">Code</th>
                            <th className="text-left p-2 font-medium">Title</th>
                            <th className="text-left p-2 font-medium">Stage</th>
                            <th className="text-left p-2 font-medium">RAG</th>
                          </tr>
                        </thead>
                        <tbody>
                          {initiatives.map((init, idx) => (
                            <tr key={idx} className="border-t">
                              <td className="p-2 font-mono text-xs">{init.code}</td>
                              <td className="p-2">{init.title}</td>
                              <td className="p-2"><StatusBadge status={init.stage} /></td>
                              <td className="p-2"><RagBadge status={init.rag} size="sm" /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              {(() => {
                const risksData = viewingSnapshot.risksJson as Risk[] | null;
                if (!risksData || !Array.isArray(risksData) || risksData.length === 0) return null;
                return (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Risks ({risksData.length})</h4>
                    <div className="border rounded-md overflow-hidden">
                      <table className="w-full text-sm">
                        <thead className="bg-muted">
                          <tr>
                            <th className="text-left p-2 font-medium">Code</th>
                            <th className="text-left p-2 font-medium">Risk</th>
                            <th className="text-left p-2 font-medium">Severity</th>
                            <th className="text-left p-2 font-medium">RAG</th>
                          </tr>
                        </thead>
                        <tbody>
                          {risksData.map((risk, idx) => (
                            <tr key={idx} className="border-t">
                              <td className="p-2 font-mono text-xs">{risk.code}</td>
                              <td className="p-2 line-clamp-1">{risk.risk}</td>
                              <td className="p-2">{risk.likelihood * risk.impact}</td>
                              <td className="p-2"><RagBadge status={risk.rag} size="sm" /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              {(() => {
                const decisionsData = viewingSnapshot.decisionsJson as Decision[] | null;
                if (!decisionsData || !Array.isArray(decisionsData) || decisionsData.length === 0) return null;
                return (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Decisions ({decisionsData.length})</h4>
                    <div className="border rounded-md overflow-hidden">
                      <table className="w-full text-sm">
                        <thead className="bg-muted">
                          <tr>
                            <th className="text-left p-2 font-medium">Code</th>
                            <th className="text-left p-2 font-medium">Decision Needed</th>
                            <th className="text-left p-2 font-medium">Owner</th>
                            <th className="text-left p-2 font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {decisionsData.map((dec, idx) => (
                            <tr key={idx} className="border-t">
                              <td className="p-2 font-mono text-xs">{dec.code}</td>
                              <td className="p-2 line-clamp-1">{dec.decisionNeeded}</td>
                              <td className="p-2">{dec.decisionOwner || "-"}</td>
                              <td className="p-2"><StatusBadge status={dec.status} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              <div className="flex justify-end">
                <Button variant="outline" onClick={() => setViewingSnapshot(null)} data-testid="button-close-snapshot">
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
