import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Plus, Briefcase, FolderOpen, Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, type Column } from "@/components/ui/data-table";
import { RagBadge, StatusBadge } from "@/components/ui/rag-badge";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { useRequireAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import type { Portfolio } from "@shared/schema";

const portfolioSchema = z.object({
  name: z.string().min(1, "Name is required"),
  objective: z.string().optional(),
  sponsor: z.string().optional(),
  timeframe: z.string().optional(),
  status: z.enum(["NOT_STARTED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"]).default("NOT_STARTED"),
  rag: z.enum(["RED", "AMBER", "GREEN"]).default("GREEN"),
});

type PortfolioForm = z.infer<typeof portfolioSchema>;

export default function PortfoliosPage() {
  const { user } = useRequireAuth();
  const [, setLocation] = useLocation();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingPortfolio, setEditingPortfolio] = useState<Portfolio | null>(null);
  const [deletingPortfolio, setDeletingPortfolio] = useState<Portfolio | null>(null);
  const { toast } = useToast();

  const isAdmin = user?.role === "SUPER_ADMIN" || user?.role === "ADMIN";
  const isSuperAdmin = user?.role === "SUPER_ADMIN";

  const { data: portfolios, isLoading } = useQuery<Portfolio[]>({
    queryKey: ["/api/portfolios"],
  });

  const form = useForm<PortfolioForm>({
    resolver: zodResolver(portfolioSchema),
    defaultValues: {
      name: "",
      objective: "",
      sponsor: "",
      timeframe: "",
      status: "NOT_STARTED",
      rag: "GREEN",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: PortfolioForm) => {
      const response = await apiRequest("POST", "/api/portfolios", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios"] });
      setIsCreateOpen(false);
      form.reset();
      toast({
        title: "Portfolio created",
        description: "The portfolio has been created successfully.",
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Failed to create portfolio",
        description: "Please try again later.",
      });
    },
  });

  const editForm = useForm<PortfolioForm>({
    resolver: zodResolver(portfolioSchema),
    defaultValues: {
      name: "",
      objective: "",
      sponsor: "",
      timeframe: "",
      status: "NOT_STARTED",
      rag: "GREEN",
    },
  });

  useEffect(() => {
    if (editingPortfolio) {
      editForm.reset({
        name: editingPortfolio.name,
        objective: editingPortfolio.objective || "",
        sponsor: editingPortfolio.sponsor || "",
        timeframe: editingPortfolio.timeframe || "",
        status: editingPortfolio.status,
        rag: editingPortfolio.rag,
      });
    }
  }, [editingPortfolio?.id, editForm]);

  const updateMutation = useMutation({
    mutationFn: async (data: PortfolioForm) => {
      const response = await apiRequest("PATCH", `/api/portfolios/${editingPortfolio?.id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios"] });
      setEditingPortfolio(null);
      toast({
        title: "Portfolio updated",
        description: "The portfolio has been updated successfully.",
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Failed to update portfolio",
        description: "Please try again later.",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/portfolios/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios"] });
      setDeletingPortfolio(null);
      toast({
        title: "Portfolio deleted",
        description: "The portfolio has been deleted successfully.",
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Failed to delete portfolio",
        description: "Please try again later.",
      });
    },
  });

  const columns: Column<Portfolio>[] = [
    {
      key: "name",
      header: "Portfolio Name",
      sortable: true,
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10">
            <Briefcase className="h-4 w-4 text-primary" />
          </div>
          <div>
            <span className="font-medium">{row.name}</span>
            {row.sponsor && (
              <p className="text-xs text-muted-foreground">Sponsor: {row.sponsor}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "objective",
      header: "Objective",
      sortable: true,
      cell: (row) => (
        <span className="text-sm text-muted-foreground line-clamp-2">
          {row.objective || "-"}
        </span>
      ),
    },
    {
      key: "timeframe",
      header: "Timeframe",
      sortable: true,
      cell: (row) => row.timeframe || "-",
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      cell: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "rag",
      header: "RAG",
      sortable: true,
      cell: (row) => <RagBadge status={row.rag} />,
    },
    {
      key: "updatedAt",
      header: "Last Updated",
      sortable: true,
      cell: (row) => (
        <span className="text-sm text-muted-foreground">
          {format(new Date(row.updatedAt), "dd MMM yyyy")}
        </span>
      ),
    },
    ...(isAdmin ? [{
      key: "actions" as const,
      header: "Actions",
      cell: (row: Portfolio) => (
        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="icon" variant="ghost" onClick={() => setEditingPortfolio(row)} data-testid={`button-edit-portfolio-${row.id}`}>
            <Edit className="h-4 w-4" />
          </Button>
          {isSuperAdmin && (
            <Button size="icon" variant="ghost" onClick={() => setDeletingPortfolio(row)} data-testid={`button-delete-portfolio-${row.id}`}>
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    }] : []),
  ];

  if (isLoading) {
    return (
      <div className="p-8 space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-10 w-32" />
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Portfolios</h1>
          <p className="text-muted-foreground mt-1">
            Manage your organization's portfolios and initiatives
          </p>
        </div>
        {isAdmin && (
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-portfolio">
                <Plus className="mr-2 h-4 w-4" />
                New Portfolio
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Create Portfolio</DialogTitle>
                <DialogDescription>
                  Add a new portfolio to manage initiatives and evaluations.
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit((data) => createMutation.mutate(data))} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Portfolio Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter portfolio name" data-testid="input-portfolio-name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="objective"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Objective</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Describe the portfolio objective" data-testid="input-portfolio-objective" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="sponsor"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Sponsor</FormLabel>
                          <FormControl>
                            <Input placeholder="Portfolio sponsor" data-testid="input-portfolio-sponsor" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="timeframe"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Timeframe</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., Q1 2025" data-testid="input-portfolio-timeframe" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="status"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Status</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-portfolio-status">
                                <SelectValue placeholder="Select status" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="NOT_STARTED">Not Started</SelectItem>
                              <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                              <SelectItem value="ON_HOLD">On Hold</SelectItem>
                              <SelectItem value="COMPLETED">Completed</SelectItem>
                              <SelectItem value="CANCELLED">Cancelled</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="rag"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>RAG Status</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-portfolio-rag">
                                <SelectValue placeholder="Select RAG" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="GREEN">Green</SelectItem>
                              <SelectItem value="AMBER">Amber</SelectItem>
                              <SelectItem value="RED">Red</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-4">
                    <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit-portfolio">
                      {createMutation.isPending ? "Creating..." : "Create Portfolio"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {portfolios && portfolios.length > 0 ? (
        <Card>
          <CardContent className="p-0">
            <DataTable
              data={portfolios}
              columns={columns}
              searchable
              searchPlaceholder="Search portfolios..."
              searchKeys={["name", "objective", "sponsor"]}
              onRowClick={(row) => setLocation(`/portfolios/${row.id}`)}
              className="p-0"
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <FolderOpen className="h-16 w-16 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">No portfolios yet</h3>
            <p className="text-muted-foreground text-center max-w-sm mb-4">
              Create your first portfolio to start managing initiatives and evaluations.
            </p>
            {isAdmin && (
              <Button onClick={() => setIsCreateOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Create Portfolio
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog open={!!editingPortfolio} onOpenChange={(open) => !open && setEditingPortfolio(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Portfolio</DialogTitle>
            <DialogDescription>
              Update portfolio details.
            </DialogDescription>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit((data) => updateMutation.mutate(data))} className="space-y-4">
              <FormField
                control={editForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Portfolio Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter portfolio name" data-testid="input-edit-portfolio-name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editForm.control}
                name="objective"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Objective</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Describe the portfolio objective" data-testid="input-edit-portfolio-objective" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="sponsor"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sponsor</FormLabel>
                      <FormControl>
                        <Input placeholder="Portfolio sponsor" data-testid="input-edit-portfolio-sponsor" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="timeframe"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Timeframe</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Q1 2025" data-testid="input-edit-portfolio-timeframe" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-edit-portfolio-status">
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="NOT_STARTED">Not Started</SelectItem>
                          <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                          <SelectItem value="ON_HOLD">On Hold</SelectItem>
                          <SelectItem value="COMPLETED">Completed</SelectItem>
                          <SelectItem value="CANCELLED">Cancelled</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="rag"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>RAG Status</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-edit-portfolio-rag">
                            <SelectValue placeholder="Select RAG" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="GREEN">Green</SelectItem>
                          <SelectItem value="AMBER">Amber</SelectItem>
                          <SelectItem value="RED">Red</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setEditingPortfolio(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={updateMutation.isPending} data-testid="button-save-portfolio">
                  {updateMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deletingPortfolio} onOpenChange={(open) => !open && setDeletingPortfolio(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Portfolio</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{deletingPortfolio?.name}"? This will also delete all initiatives, evaluations, and related data within this portfolio. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setDeletingPortfolio(null)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={() => deletingPortfolio && deleteMutation.mutate(deletingPortfolio.id)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete-portfolio"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Portfolio"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
