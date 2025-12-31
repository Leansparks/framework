import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Plus, ClipboardCheck, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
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
import type { Evaluation, Portfolio } from "@shared/schema";

const evaluationSchema = z.object({
  title: z.string().min(1, "Title is required"),
  evaluationType: z.enum(["PRODUCT", "VENDOR", "TECHNOLOGY", "SERVICE"]).default("PRODUCT"),
  portfolioId: z.string().optional(),
  notes: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

type EvaluationForm = z.infer<typeof evaluationSchema>;

export default function EvaluationsPage() {
  const { user } = useRequireAuth();
  const [, setLocation] = useLocation();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const { toast } = useToast();

  const isAdmin = user?.role === "SUPER_ADMIN" || user?.role === "ADMIN";

  const { data: evaluations, isLoading } = useQuery<Evaluation[]>({
    queryKey: ["/api/evaluations"],
  });

  const { data: portfolios } = useQuery<Portfolio[]>({
    queryKey: ["/api/portfolios"],
  });

  const form = useForm<EvaluationForm>({
    resolver: zodResolver(evaluationSchema),
    defaultValues: {
      title: "",
      evaluationType: "PRODUCT",
      portfolioId: "",
      notes: "",
      startDate: "",
      endDate: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: EvaluationForm) => {
      const response = await apiRequest("POST", "/api/evaluations", {
        ...data,
        portfolioId: data.portfolioId || null,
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
      cell: (row) => row.startDate ? format(new Date(row.startDate), "dd MMM yyyy") : "-",
    },
    {
      key: "endDate",
      header: "End Date",
      cell: (row) => row.endDate ? format(new Date(row.endDate), "dd MMM yyyy") : "-",
    },
    {
      key: "updatedAt",
      header: "Last Updated",
      sortable: true,
      cell: (row) => format(new Date(row.updatedAt), "dd MMM yyyy"),
    },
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
                      name="portfolioId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Portfolio (Optional)</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select portfolio" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {portfolios?.map((p) => (
                                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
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
    </div>
  );
}
