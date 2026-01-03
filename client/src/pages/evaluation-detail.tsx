import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Plus, Users, FileText, BarChart3, Download, Edit, Trash2 } from "lucide-react";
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
import { StatusBadge } from "@/components/ui/rag-badge";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { useRequireAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import type { Evaluation, EvaluationCandidate, Criteria, Reviewer, Score, CriteriaTemplate } from "@shared/schema";

const candidateSchema = z.object({
  vendorName: z.string().min(1, "Vendor name is required"),
  productName: z.string().optional(),
  category: z.string().optional(),
  region: z.string().optional(),
  website: z.string().optional(),
  notes: z.string().optional(),
});

const criteriaSchema = z.object({
  name: z.string().min(1, "Name is required"),
  category: z.string().optional(),
  weight: z.coerce.number().min(0).max(10).default(5),
});

const reviewerSchema = z.object({
  name: z.string().min(1, "Name is required"),
  title: z.string().optional(),
  department: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
});

export default function EvaluationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useRequireAuth();
  const [, setLocation] = useLocation();
  const [isAddCandidateOpen, setIsAddCandidateOpen] = useState(false);
  const [isAddCriteriaOpen, setIsAddCriteriaOpen] = useState(false);
  const [isAddReviewerOpen, setIsAddReviewerOpen] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<string | null>(null);
  const [selectedReviewer, setSelectedReviewer] = useState<string | null>(null);
  const { toast } = useToast();

  const isAdmin = user?.role === "SUPER_ADMIN" || user?.role === "ADMIN";

  const { data: evaluation, isLoading } = useQuery<Evaluation>({
    queryKey: ["/api/evaluations", id],
  });

  const { data: candidates } = useQuery<EvaluationCandidate[]>({
    queryKey: ["/api/evaluations", id, "candidates"],
    queryFn: async () => {
      const res = await fetch(`/api/evaluations/${id}/candidates`);
      return res.json();
    },
  });

  const { data: criteriaList } = useQuery<Criteria[]>({
    queryKey: ["/api/evaluations", id, "criteria"],
    queryFn: async () => {
      const res = await fetch(`/api/evaluations/${id}/criteria`);
      return res.json();
    },
  });

  const { data: reviewers } = useQuery<Reviewer[]>({
    queryKey: ["/api/evaluations", id, "reviewers"],
    queryFn: async () => {
      const res = await fetch(`/api/evaluations/${id}/reviewers`);
      return res.json();
    },
  });

  const { data: scores } = useQuery<Score[]>({
    queryKey: ["/api/evaluations", id, "scores"],
    queryFn: async () => {
      const res = await fetch(`/api/evaluations/${id}/scores`);
      return res.json();
    },
  });

  const { data: templates } = useQuery<CriteriaTemplate[]>({
    queryKey: ["/api/criteria-templates"],
  });

  const applyTemplateMutation = useMutation({
    mutationFn: async (templateId: string) => {
      const response = await apiRequest("POST", `/api/evaluations/${id}/apply-template`, { templateId });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/evaluations", id, "criteria"] });
      toast({ title: "Template applied successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Failed to apply template" });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (status: string) => {
      const response = await apiRequest("PATCH", `/api/evaluations/${id}`, { status });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/evaluations", id] });
      toast({ title: "Status updated" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Failed to update status" });
    },
  });

  const candidateForm = useForm({ resolver: zodResolver(candidateSchema), defaultValues: { vendorName: "", productName: "", category: "", region: "", website: "", notes: "" } });
  const criteriaForm = useForm({ resolver: zodResolver(criteriaSchema), defaultValues: { name: "", category: "", weight: 5 } });
  const reviewerForm = useForm({ resolver: zodResolver(reviewerSchema), defaultValues: { name: "", title: "", department: "", email: "" } });

  const createCandidateMutation = useMutation({
    mutationFn: async (data: z.infer<typeof candidateSchema>) => {
      const response = await apiRequest("POST", "/api/candidates", { ...data, evaluationId: id });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/evaluations", id, "candidates"] });
      setIsAddCandidateOpen(false);
      candidateForm.reset();
      toast({ title: "Candidate added successfully" });
    },
  });

  const createCriteriaMutation = useMutation({
    mutationFn: async (data: z.infer<typeof criteriaSchema>) => {
      const response = await apiRequest("POST", "/api/criteria", { ...data, evaluationId: id });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/evaluations", id, "criteria"] });
      setIsAddCriteriaOpen(false);
      criteriaForm.reset();
      toast({ title: "Criteria added successfully" });
    },
  });

  const createReviewerMutation = useMutation({
    mutationFn: async (data: z.infer<typeof reviewerSchema>) => {
      const response = await apiRequest("POST", "/api/reviewers", { ...data, evaluationId: id });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/evaluations", id, "reviewers"] });
      setIsAddReviewerOpen(false);
      reviewerForm.reset();
      toast({ title: "Reviewer added successfully" });
    },
  });

  const saveScoreMutation = useMutation({
    mutationFn: async (data: { candidateId: string; criteriaId: string; reviewerId: string; score: number; rationale?: string }) => {
      const response = await apiRequest("POST", "/api/scores", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/evaluations", id, "scores"] });
    },
  });

  const getScore = (candidateId: string, criteriaId: string, reviewerId: string) => {
    return scores?.find(s => s.candidateId === candidateId && s.criteriaId === criteriaId && s.reviewerId === reviewerId);
  };

  const calculateWeightedScore = (candidateId: string) => {
    if (!criteriaList || !scores) return 0;
    let totalWeight = 0;
    let weightedSum = 0;
    
    criteriaList.forEach(c => {
      const candidateScores = scores.filter(s => s.candidateId === candidateId && s.criteriaId === c.id);
      if (candidateScores.length > 0) {
        const avgScore = candidateScores.reduce((sum, s) => sum + s.score, 0) / candidateScores.length;
        weightedSum += avgScore * c.weight;
        totalWeight += c.weight;
      }
    });
    
    return totalWeight > 0 ? (weightedSum / totalWeight).toFixed(2) : "N/A";
  };

  const calculateDisagreement = (candidateId: string, criteriaId: string) => {
    if (!scores) return false;
    const relevantScores = scores.filter(s => s.candidateId === candidateId && s.criteriaId === criteriaId);
    if (relevantScores.length < 2) return false;
    
    const mean = relevantScores.reduce((sum, s) => sum + s.score, 0) / relevantScores.length;
    const variance = relevantScores.reduce((sum, s) => sum + Math.pow(s.score - mean, 2), 0) / relevantScores.length;
    const stdDev = Math.sqrt(variance);
    return stdDev >= 1.0;
  };

  if (isLoading) {
    return <div className="p-8"><Skeleton className="h-96" /></div>;
  }

  if (!evaluation) {
    return (
      <div className="p-8">
        <Card><CardContent className="py-16 text-center">
          <p className="text-muted-foreground">Evaluation not found</p>
          <Button variant="link" onClick={() => setLocation("/evaluations")}>Back to Evaluations</Button>
        </CardContent></Card>
      </div>
    );
  }

  const totalWeight = criteriaList?.reduce((sum, c) => sum + c.weight, 0) || 0;

  return (
    <div className="p-8 space-y-6">
      <div>
        <Button variant="ghost" size="sm" className="mb-2" onClick={() => setLocation("/evaluations")}>
          <ArrowLeft className="mr-1 h-4 w-4" />Back to Evaluations
        </Button>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-3xl font-bold tracking-tight">{evaluation.title}</h1>
          <Badge variant="outline" className="capitalize">{evaluation.evaluationType.toLowerCase()}</Badge>
          {isAdmin ? (
            <Select value={evaluation.status} onValueChange={(value) => updateStatusMutation.mutate(value)}>
              <SelectTrigger className="w-[140px]" data-testid="select-evaluation-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DRAFT">Draft</SelectItem>
                <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                <SelectItem value="COMPLETED">Completed</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          ) : (
            <StatusBadge status={evaluation.status} />
          )}
        </div>
        {evaluation.notes && <p className="text-muted-foreground mt-2 max-w-3xl">{evaluation.notes}</p>}
        <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground flex-wrap">
          {evaluation.startDate && <span>Start: {format(new Date(evaluation.startDate), "dd MMM yyyy")}</span>}
          {evaluation.endDate && <span>End: {format(new Date(evaluation.endDate), "dd MMM yyyy")}</span>}
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        <Button variant="outline" size="sm"><Download className="mr-2 h-4 w-4" />Export PDF</Button>
        <Button variant="outline" size="sm"><Download className="mr-2 h-4 w-4" />Export DOCX</Button>
        <Button variant="outline" size="sm"><Download className="mr-2 h-4 w-4" />Export XLSX</Button>
      </div>

      <Tabs defaultValue="candidates" className="space-y-4">
        <TabsList>
          <TabsTrigger value="candidates">Candidates ({candidates?.length || 0})</TabsTrigger>
          <TabsTrigger value="criteria">Criteria ({criteriaList?.length || 0})</TabsTrigger>
          <TabsTrigger value="reviewers">Reviewers ({reviewers?.length || 0})</TabsTrigger>
          <TabsTrigger value="scoring">Scoring Grid</TabsTrigger>
          <TabsTrigger value="results">Results</TabsTrigger>
        </TabsList>

        <TabsContent value="candidates" className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Candidates</h2>
            {isAdmin && (
              <Dialog open={isAddCandidateOpen} onOpenChange={setIsAddCandidateOpen}>
                <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />Add Candidate</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Add Candidate</DialogTitle></DialogHeader>
                  <Form {...candidateForm}>
                    <form onSubmit={candidateForm.handleSubmit((data) => createCandidateMutation.mutate(data))} className="space-y-4">
                      <FormField control={candidateForm.control} name="vendorName" render={({ field }) => (
                        <FormItem><FormLabel>Vendor Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <FormField control={candidateForm.control} name="productName" render={({ field }) => (
                        <FormItem><FormLabel>Product Name</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                      )} />
                      <div className="grid grid-cols-2 gap-4">
                        <FormField control={candidateForm.control} name="category" render={({ field }) => (
                          <FormItem><FormLabel>Category</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                        )} />
                        <FormField control={candidateForm.control} name="region" render={({ field }) => (
                          <FormItem><FormLabel>Region</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                        )} />
                      </div>
                      <FormField control={candidateForm.control} name="website" render={({ field }) => (
                        <FormItem><FormLabel>Website</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                      )} />
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setIsAddCandidateOpen(false)}>Cancel</Button>
                        <Button type="submit" disabled={createCandidateMutation.isPending}>Add</Button>
                      </div>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {candidates?.map((c) => (
              <Card key={c.id} className="hover-elevate">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">{c.vendorName}</CardTitle>
                  {c.productName && <CardDescription>{c.productName}</CardDescription>}
                </CardHeader>
                <CardContent>
                  <div className="space-y-1 text-sm">
                    {c.category && <p><span className="text-muted-foreground">Category:</span> {c.category}</p>}
                    {c.region && <p><span className="text-muted-foreground">Region:</span> {c.region}</p>}
                    {c.website && <a href={c.website} target="_blank" rel="noopener" className="text-primary hover:underline">{c.website}</a>}
                  </div>
                  <div className="mt-3 pt-3 border-t">
                    <p className="text-lg font-bold">Score: {calculateWeightedScore(c.id)}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
            {(!candidates || candidates.length === 0) && <p className="text-muted-foreground col-span-full text-center py-8">No candidates added yet</p>}
          </div>
        </TabsContent>

        <TabsContent value="criteria" className="space-y-4">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <div>
              <h2 className="text-lg font-semibold">Evaluation Criteria</h2>
              <p className="text-sm text-muted-foreground">Total weight: {totalWeight}</p>
            </div>
            {isAdmin && (
              <div className="flex items-center gap-2 flex-wrap">
                {templates && templates.length > 0 && (
                  <Select onValueChange={(templateId) => applyTemplateMutation.mutate(templateId)}>
                    <SelectTrigger className="w-[200px]" data-testid="select-template">
                      <SelectValue placeholder="Apply Template" />
                    </SelectTrigger>
                    <SelectContent>
                      {templates.map((t) => (
                        <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              <Dialog open={isAddCriteriaOpen} onOpenChange={setIsAddCriteriaOpen}>
                <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />Add Criteria</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Add Criteria</DialogTitle></DialogHeader>
                  <Form {...criteriaForm}>
                    <form onSubmit={criteriaForm.handleSubmit((data) => createCriteriaMutation.mutate(data))} className="space-y-4">
                      <FormField control={criteriaForm.control} name="name" render={({ field }) => (
                        <FormItem><FormLabel>Criteria Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <div className="grid grid-cols-2 gap-4">
                        <FormField control={criteriaForm.control} name="category" render={({ field }) => (
                          <FormItem><FormLabel>Category</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                        )} />
                        <FormField control={criteriaForm.control} name="weight" render={({ field }) => (
                          <FormItem><FormLabel>Weight (0-10)</FormLabel><FormControl><Input type="number" min={0} max={10} {...field} /></FormControl></FormItem>
                        )} />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setIsAddCriteriaOpen(false)}>Cancel</Button>
                        <Button type="submit" disabled={createCriteriaMutation.isPending}>Add</Button>
                      </div>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
              </div>
            )}
          </div>
          <Card><CardContent className="p-0">
            <DataTable
              data={criteriaList || []}
              columns={[
                { key: "name", header: "Criteria", cell: (r) => <span className="font-medium">{r.name}</span> },
                { key: "category", header: "Category", cell: (r) => r.category || "-" },
                { key: "weight", header: "Weight", cell: (r) => <Badge variant="outline">{r.weight}</Badge> },
              ]}
              emptyMessage="No criteria defined. Use a template or add criteria manually."
            />
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="reviewers" className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">Reviewers</h2>
            {isAdmin && (
              <Dialog open={isAddReviewerOpen} onOpenChange={setIsAddReviewerOpen}>
                <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />Add Reviewer</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Add Reviewer</DialogTitle></DialogHeader>
                  <Form {...reviewerForm}>
                    <form onSubmit={reviewerForm.handleSubmit((data) => createReviewerMutation.mutate(data))} className="space-y-4">
                      <FormField control={reviewerForm.control} name="name" render={({ field }) => (
                        <FormItem><FormLabel>Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <div className="grid grid-cols-2 gap-4">
                        <FormField control={reviewerForm.control} name="title" render={({ field }) => (
                          <FormItem><FormLabel>Title</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                        )} />
                        <FormField control={reviewerForm.control} name="department" render={({ field }) => (
                          <FormItem><FormLabel>Department</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                        )} />
                      </div>
                      <FormField control={reviewerForm.control} name="email" render={({ field }) => (
                        <FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" {...field} /></FormControl></FormItem>
                      )} />
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setIsAddReviewerOpen(false)}>Cancel</Button>
                        <Button type="submit" disabled={createReviewerMutation.isPending}>Add</Button>
                      </div>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {reviewers?.map((r) => (
              <Card key={r.id} className={`cursor-pointer hover-elevate ${selectedReviewer === r.id ? "ring-2 ring-primary" : ""}`} onClick={() => setSelectedReviewer(selectedReviewer === r.id ? null : r.id)}>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold">
                      {r.name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)}
                    </div>
                    <div>
                      <p className="font-medium">{r.name}</p>
                      {r.title && <p className="text-xs text-muted-foreground">{r.title}</p>}
                      {r.department && <p className="text-xs text-muted-foreground">{r.department}</p>}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
            {(!reviewers || reviewers.length === 0) && <p className="text-muted-foreground col-span-full text-center py-8">No reviewers assigned</p>}
          </div>
        </TabsContent>

        <TabsContent value="scoring" className="space-y-4">
          <div className="flex items-center gap-4 mb-4 flex-wrap">
            <Select value={selectedReviewer || ""} onValueChange={(v) => setSelectedReviewer(v || null)}>
              <SelectTrigger className="w-64"><SelectValue placeholder="Select reviewer to score" /></SelectTrigger>
              <SelectContent>
                {reviewers?.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={selectedCandidate || ""} onValueChange={(v) => setSelectedCandidate(v || null)}>
              <SelectTrigger className="w-64"><SelectValue placeholder="Select candidate" /></SelectTrigger>
              <SelectContent>
                {candidates?.map((c) => <SelectItem key={c.id} value={c.id}>{c.vendorName}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {selectedReviewer && selectedCandidate && criteriaList && (
            <Card>
              <CardHeader>
                <CardTitle>Score: {candidates?.find(c => c.id === selectedCandidate)?.vendorName}</CardTitle>
                <CardDescription>As: {reviewers?.find(r => r.id === selectedReviewer)?.name}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {criteriaList.map((criteria) => {
                    const existingScore = getScore(selectedCandidate, criteria.id, selectedReviewer);
                    const hasDisagreement = calculateDisagreement(selectedCandidate, criteria.id);
                    return (
                      <div key={criteria.id} className="flex items-center gap-4 p-4 border rounded-md">
                        <div className="flex-1">
                          <p className="font-medium">{criteria.name}</p>
                          <p className="text-xs text-muted-foreground">Weight: {criteria.weight}</p>
                          {hasDisagreement && <Badge variant="destructive" className="mt-1">Disagreement</Badge>}
                        </div>
                        <div className="flex items-center gap-2">
                          {[1, 2, 3, 4, 5].map((score) => (
                            <Button
                              key={score}
                              variant={existingScore?.score === score ? "default" : "outline"}
                              size="sm"
                              className="w-10 h-10"
                              onClick={() => saveScoreMutation.mutate({ candidateId: selectedCandidate, criteriaId: criteria.id, reviewerId: selectedReviewer, score })}
                            >
                              {score}
                            </Button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {(!selectedReviewer || !selectedCandidate) && (
            <Card><CardContent className="py-16 text-center text-muted-foreground">
              Select a reviewer and candidate to start scoring
            </CardContent></Card>
          )}
        </TabsContent>

        <TabsContent value="results" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Weighted Results</CardTitle>
              <CardDescription>Final scores based on criteria weights</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {candidates?.sort((a, b) => {
                  const scoreA = parseFloat(calculateWeightedScore(a.id) as string) || 0;
                  const scoreB = parseFloat(calculateWeightedScore(b.id) as string) || 0;
                  return scoreB - scoreA;
                }).map((c, index) => {
                  const score = calculateWeightedScore(c.id);
                  const scoreNum = parseFloat(score as string) || 0;
                  return (
                    <div key={c.id} className="flex items-center gap-4">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center font-semibold text-sm">
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{c.vendorName}</p>
                        {c.productName && <p className="text-xs text-muted-foreground">{c.productName}</p>}
                      </div>
                      <div className="w-48 h-2 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${(scoreNum / 5) * 100}%` }} />
                      </div>
                      <div className="w-16 text-right font-bold">{score}</div>
                    </div>
                  );
                })}
                {(!candidates || candidates.length === 0) && <p className="text-muted-foreground text-center py-8">No candidates to show results</p>}
              </div>
            </CardContent>
          </Card>

          {evaluation.executiveInterpretation && (
            <Card>
              <CardHeader>
                <CardTitle>Executive Interpretation</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap">{evaluation.executiveInterpretation}</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
