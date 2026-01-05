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
  const { toast } = useToast();

  const isAdmin = user?.role === "SUPER_ADMIN" || user?.role === "ADMIN";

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

  const initiativeColumns: Column<Initiative>[] = [
    { key: "code", header: "Code", cell: (row) => <span className="font-mono text-xs">{row.code}</span> },
    { key: "title", header: "Title", sortable: true, cell: (row) => (
      <div className="flex items-center gap-2">
        <span className="font-medium">{row.title}</span>
        {row.status === "DRAFT" && <StatusBadge status="DRAFT" />}
      </div>
    ) },
    { key: "owner", header: "Owner", cell: (row) => row.owner || "-" },
    { key: "stage", header: "Stage", cell: (row) => <StatusBadge status={row.stage} /> },
    { key: "priority", header: "Priority", sortable: true, cell: (row) => <PriorityBadge priority={row.priority} /> },
    { key: "readiness", header: "Readiness", cell: (row) => <ReadinessBadge readiness={row.readiness} /> },
    { key: "rag", header: "RAG", cell: (row) => <RagBadge status={row.rag} size="sm" /> },
  ];

  const riskColumns: Column<Risk>[] = [
    { key: "code", header: "Code", cell: (row) => <span className="font-mono text-xs">{row.code}</span> },
    { key: "risk", header: "Description", cell: (row) => <span className="line-clamp-1">{row.risk}</span> },
    { key: "severity", header: "Severity", cell: (row) => <span className="font-semibold">{row.likelihood * row.impact}</span> },
    { key: "owner", header: "Owner", cell: (row) => row.owner || "-" },
    { key: "rag", header: "RAG", cell: (row) => <RagBadge status={row.rag} size="sm" /> },
  ];

  const decisionColumns: Column<Decision>[] = [
    { key: "code", header: "Code", cell: (row) => <span className="font-mono text-xs">{row.code}</span> },
    { key: "decisionNeeded", header: "Decision", cell: (row) => <span className="line-clamp-1">{row.decisionNeeded}</span> },
    { key: "decisionOwner", header: "Owner", cell: (row) => row.decisionOwner || "-" },
    { key: "dueDate", header: "Due", cell: (row) => row.dueDate ? format(new Date(row.dueDate), "dd MMM") : "-" },
    { key: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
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
            <Button variant="link" onClick={() => setLocation("/portfolios")}>
              Back to Portfolios
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const redInitiatives = initiatives?.filter(i => i.rag === "RED").length || 0;
  const highRisks = risks?.filter(r => r.likelihood * r.impact >= 9).length || 0;
  const pendingDecisions = decisions?.filter(d => d.status === "PENDING").length || 0;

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
            {isGenerating ? "Generating..." : "Generate Phase 0 Docs"}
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
        <MetricCard label="Pending Decisions" value={pendingDecisions} color={pendingDecisions > 3 ? "amber" : "default"} />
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
                        <Sparkles className="mr-2 h-4 w-4" />
                        Auto-Populate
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
          <div className="space-y-4">
            {snapshots?.map((snapshot) => (
              <Card key={snapshot.id}>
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
    </div>
  );
}
