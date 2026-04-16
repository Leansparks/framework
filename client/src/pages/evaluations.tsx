import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Plus, ClipboardCheck, Search, Edit, Trash2, MoreHorizontal, Link } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, type Column } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/rag-badge";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { useRequireAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import type { Evaluation, Portfolio, Initiative } from "@shared/schema";

const evaluationSchema = z.object({
  title: z.string().min(1, "Title is required"),
  evaluationType: z.enum(["PRODUCT", "VENDOR", "TECHNOLOGY", "SERVICE"]).default("PRODUCT"),
  portfolioId: z.string().optional(),
  initiativeId: z.string().optional(),
  notes: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

type EvaluationForm = z.infer<typeof evaluationSchema>;

export default function EvaluationsPage() {
  const { user } = useRequireAuth();
  const [, setLocation] = useLocation();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingEvaluation, setEditingEvaluation] = useState<Evaluation | null>(null);
  const [deleteEvaluationId, setDeleteEvaluationId] = useState<string | null>(null);
  const [assigningEvaluation, setAssigningEvaluation] = useState<Evaluation | null>(null);
  const { toast } = useToast();

  const isAdmin = user?.role === "SUPER_ADMIN" || user?.role === "ADMIN";
  const isSuperAdmin = user?.role === "SUPER_ADMIN";

  const { data: evaluations, isLoading } = useQuery<Evaluation[]>({
    queryKey: ["/api/evaluations"],
  });

  const { data: portfolios } = useQuery<Portfolio[]>({
    queryKey: ["/api/portfolios"],
  });

  const { data: initiatives } = useQuery<Initiative[]>({
    queryKey: ["/api/initiatives"],
  });

  const form = useForm<EvaluationForm>({
    resolver: zodResolver(evaluationSchema),
    defaultValues: {
      title: "",
      evaluationType: "PRODUCT",
      portfolioId: "",
      initiativeId: "",
      notes: "",
      startDate: "",
      endDate: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: EvaluationForm) => {
      const initiative = data.initiativeId ? initiatives?.find(i => i.id === data.initiativeId) : null;
      const response = await apiRequest("POST", "/api/evaluations", {
        ...data,
        portfolioId: initiative?.portfolioId || data.portfolioId || null,
        initiativeId: data.initiativeId || null,
        startDate: data.startDate ? new Date(data.startDate) : null,
        endDate: data.endDate ? new Date(data.endDate) : null,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/evaluations"] });
      setIsCreateOpen(false);
      form.reset();
      toast({ title: "Evaluation created successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Failed to create evaluation" });
    },
  });

  const editForm = useForm<EvaluationForm>({
    resolver: zodResolver(evaluationSchema),
    defaultValues: {
      title: "",
      evaluationType: "PRODUCT",
      portfolioId: "",
      initiativeId: "",
      notes: "",
      startDate: "",
      endDate: "",
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: EvaluationForm & { id: string }) => {
      const { id, ...rest } = data;
      const initiative = rest.initiativeId ? initiatives?.find(i => i.id === rest.initiativeId) : null;
      const response = await apiRequest("PATCH", `/api/evaluations/${id}`, {
        ...rest,
        portfolioId: initiative?.portfolioId || rest.portfolioId || null,
        initiativeId: rest.initiativeId || null,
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

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/evaluations/${id}`);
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

  const assignMutation = useMutation({
    mutationFn: async ({ evaluationId, initiativeId }: { evaluationId: string; initiativeId: string | null }) => {
      const initiative = initiativeId ? initiatives?.find(i => i.id === initiativeId) : null;
      const response = await apiRequest("PATCH", `/api/evaluations/${evaluationId}`, {
        initiativeId: initiativeId,
        portfolioId: initiative?.portfolioId || null,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/evaluations"] });
      setAssigningEvaluation(null);
      toast({ title: "Evaluation assigned successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Failed to assign evaluation" });
    },
  });

  const handleEditEvaluation = (evaluation: Evaluation) => {
    (editForm.reset as any)({
      title: evaluation.title,
      evaluationType: evaluation.evaluationType,
      portfolioId: evaluation.portfolioId || "",
      initiativeId: evaluation.initiativeId || "",
      notes: evaluation.notes || "",
      startDate: evaluation.startDate ? format(new Date(evaluation.startDate), "yyyy-MM-dd") : "",
      endDate: evaluation.endDate ? format(new Date(evaluation.endDate), "yyyy-MM-dd") : "",
    });
    setEditingEvaluation(evaluation);
  };

  const columns: Column<Evaluation>[] = [
    {
      key: "title",
      header: "Evaluation",
      sortable: true,
      cell: (row) => (
        <div>
          <span className="font-medium">{row.title}</span>
          {row.notes && <p className="text-xs text-muted-foreground line-clamp-1">{row.notes}</p>}
        </div>
      ),
    },
    {
      key: "evaluationType",
      header: "Type",
      sortable: true,
      cell: (row) => <span className="capitalize">{row.evaluationType.toLowerCase()}</span>,
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      cell: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "startDate",
      header: "Start Date",
      sortable: true,
      cell: (row) => row.startDate ? format(new Date(row.startDate), "dd MMM yyyy") : "-",
    },
    {
      key: "endDate",
      header: "End Date",
      sortable: true,
      cell: (row) => row.endDate ? format(new Date(row.endDate), "dd MMM yyyy") : "-",
    },
    {
      key: "updatedAt",
      header: "Last Updated",
      sortable: true,
      cell: (row) => format(new Date(row.updatedAt), "dd MMM yyyy"),
    },
    {
      key: "initiativeId",
      header: "Initiative",
      sortable: true,
      cell: (row) => {
        const initiative = initiatives?.find(i => i.id === row.initiativeId);
        return initiative ? <span className="text-sm">{initiative.title}</span> : <span className="text-muted-foreground text-sm">Unassigned</span>;
      },
    },
    ...(isAdmin ? [{
      key: "actions" as keyof Evaluation,
      header: "",
      cell: (row: Evaluation) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
            <Button variant="ghost" size="icon" data-testid={`button-actions-evaluation-${row.id}`}>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenuItem onClick={() => handleEditEvaluation(row)} data-testid={`button-edit-evaluation-${row.id}`}>
              <Edit className="mr-2 h-4 w-4" />Edit
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setAssigningEvaluation(row)} data-testid={`button-assign-evaluation-${row.id}`}>
              <Link className="mr-2 h-4 w-4" />Assign to Initiative
            </DropdownMenuItem>
            {isSuperAdmin && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive" onClick={() => setDeleteEvaluationId(row.id)} data-testid={`button-delete-evaluation-${row.id}`}>
                  <Trash2 className="mr-2 h-4 w-4" />Delete
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    }] : []),
  ];

  if (isLoading) {
    return (
      <div className="p-8 space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Evaluations</h1>
          <p className="text-muted-foreground mt-1">
            Product, vendor, and technology evaluations with scoring
          </p>
        </div>
        {isAdmin && (
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-evaluation">
                <Plus className="mr-2 h-4 w-4" />
                New Evaluation
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Create Evaluation</DialogTitle>
                <DialogDescription>
                  Start a new product, vendor, or technology evaluation.
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit((data) => createMutation.mutate(data))} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Evaluation Title</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g., EMR System Selection" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="evaluationType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Type</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="PRODUCT">Product</SelectItem>
                              <SelectItem value="VENDOR">Vendor</SelectItem>
                              <SelectItem value="TECHNOLOGY">Technology</SelectItem>
                              <SelectItem value="SERVICE">Service</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="initiativeId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Initiative (Optional)</FormLabel>
                          <Select onValueChange={(v) => field.onChange(v === "__none__" ? "" : v)} defaultValue={field.value || "__none__"}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select initiative" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="__none__">None</SelectItem>
                              {initiatives?.map((i) => (
                                <SelectItem key={i.id} value={i.id}>{i.code} - {i.title}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="startDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Start Date</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="endDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>End Date</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Description or objectives..." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="flex justify-end gap-2 pt-4">
                    <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={createMutation.isPending}>
                      {createMutation.isPending ? "Creating..." : "Create Evaluation"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {evaluations && evaluations.length > 0 ? (
        <Card>
          <CardContent className="p-0">
            <DataTable
              data={evaluations}
              columns={columns}
              searchable
              searchPlaceholder="Search evaluations..."
              searchKeys={["title", "notes"]}
              onRowClick={(row) => setLocation(`/evaluations/${row.id}`)}
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <ClipboardCheck className="h-16 w-16 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">No evaluations yet</h3>
            <p className="text-muted-foreground text-center max-w-sm mb-4">
              Create your first evaluation to start comparing products, vendors, or technologies.
            </p>
            {isAdmin && (
              <Button onClick={() => setIsCreateOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Create Evaluation
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Edit Evaluation Dialog */}
      <Dialog open={!!editingEvaluation} onOpenChange={(open) => !open && setEditingEvaluation(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Evaluation</DialogTitle>
            <DialogDescription>Update evaluation details.</DialogDescription>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit((data) => editingEvaluation && updateMutation.mutate({ ...data, id: editingEvaluation.id }))} className="space-y-4">
              <FormField
                control={editForm.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Evaluation Title</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., EMR System Selection" {...field} data-testid="input-edit-evaluation-title" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="evaluationType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger data-testid="select-edit-evaluation-type">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="PRODUCT">Product</SelectItem>
                          <SelectItem value="VENDOR">Vendor</SelectItem>
                          <SelectItem value="TECHNOLOGY">Technology</SelectItem>
                          <SelectItem value="SERVICE">Service</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="initiativeId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Initiative (Optional)</FormLabel>
                      <Select value={field.value || "__none__"} onValueChange={(v) => field.onChange(v === "__none__" ? "" : v)}>
                        <FormControl>
                          <SelectTrigger data-testid="select-edit-evaluation-initiative">
                            <SelectValue placeholder="Select initiative" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="__none__">None</SelectItem>
                          {initiatives?.map((i) => (
                            <SelectItem key={i.id} value={i.id}>{i.code} - {i.title}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="startDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Start Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} data-testid="input-edit-evaluation-start" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="endDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>End Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} data-testid="input-edit-evaluation-end" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={editForm.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Description or objectives..." {...field} data-testid="textarea-edit-evaluation-notes" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setEditingEvaluation(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={updateMutation.isPending} data-testid="button-submit-edit-evaluation">
                  {updateMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Delete Evaluation Dialog */}
      <AlertDialog open={!!deleteEvaluationId} onOpenChange={(open) => !open && setDeleteEvaluationId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Evaluation</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this evaluation and all associated data including candidates, criteria, and scores. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteEvaluationId && deleteMutation.mutate(deleteEvaluationId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete-evaluation"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Evaluation"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Assign to Initiative Dialog */}
      <Dialog open={!!assigningEvaluation} onOpenChange={(open) => !open && setAssigningEvaluation(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Assign to Initiative</DialogTitle>
            <DialogDescription>
              Link this evaluation to an initiative. This will also set the portfolio automatically based on the initiative.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <Select
              value={assigningEvaluation?.initiativeId || "__none__"}
              onValueChange={(value) => {
                if (assigningEvaluation) {
                  assignMutation.mutate({ evaluationId: assigningEvaluation.id, initiativeId: value === "__none__" ? null : value });
                }
              }}
            >
              <SelectTrigger data-testid="select-assign-initiative">
                <SelectValue placeholder="Select an initiative" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Unassigned</SelectItem>
                {initiatives?.map((initiative) => (
                  <SelectItem key={initiative.id} value={initiative.id}>
                    {initiative.code} - {initiative.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAssigningEvaluation(null)}>
                Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
