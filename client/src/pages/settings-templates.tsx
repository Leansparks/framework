import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, FileText, Trash2, Copy, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { useRequireRole } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import type { CriteriaTemplate, Criteria } from "@shared/schema";

interface TemplateWithCriteria extends CriteriaTemplate {
  criteria?: Criteria[];
}

const templateSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
});

const criteriaSchema = z.object({
  name: z.string().min(1, "Name is required"),
  category: z.string().optional(),
  weight: z.coerce.number().min(0).max(100).default(10),
});

type TemplateForm = z.infer<typeof templateSchema>;
type CriteriaForm = z.infer<typeof criteriaSchema>;

export default function SettingsTemplatesPage() {
  const { user } = useRequireRole(["SUPER_ADMIN"]);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [isAddCriteriaOpen, setIsAddCriteriaOpen] = useState(false);
  const { toast } = useToast();

  const { data: templates, isLoading } = useQuery<CriteriaTemplate[]>({
    queryKey: ["/api/criteria-templates"],
  });

  const { data: templateDetail } = useQuery<TemplateWithCriteria>({
    queryKey: ["/api/criteria-templates", selectedTemplate],
    enabled: !!selectedTemplate,
  });

  const templateForm = useForm<TemplateForm>({
    resolver: zodResolver(templateSchema),
    defaultValues: { name: "", description: "" },
  });

  const criteriaForm = useForm<CriteriaForm>({
    resolver: zodResolver(criteriaSchema),
    defaultValues: { name: "", category: "", weight: 10 },
  });

  const createTemplateMutation = useMutation({
    mutationFn: async (data: TemplateForm) => {
      const response = await apiRequest("POST", "/api/criteria-templates", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/criteria-templates"] });
      setIsCreateOpen(false);
      templateForm.reset();
      toast({ title: "Template created successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Failed to create template" });
    },
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/criteria-templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/criteria-templates"] });
      if (selectedTemplate) {
        setSelectedTemplate(null);
      }
      toast({ title: "Template deleted successfully" });
    },
  });

  const addCriteriaMutation = useMutation({
    mutationFn: async (data: CriteriaForm) => {
      const response = await apiRequest("POST", "/api/criteria", { ...data, templateId: selectedTemplate });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/criteria-templates", selectedTemplate] });
      setIsAddCriteriaOpen(false);
      criteriaForm.reset();
      toast({ title: "Criteria added successfully" });
    },
  });

  const deleteCriteriaMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/criteria/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/criteria-templates", selectedTemplate] });
      toast({ title: "Criteria deleted" });
    },
  });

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
          <h1 className="text-3xl font-bold tracking-tight">Criteria Templates</h1>
          <p className="text-muted-foreground mt-1">
            Manage reusable evaluation criteria templates
          </p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-template">
              <Plus className="mr-2 h-4 w-4" />
              New Template
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Template</DialogTitle>
              <DialogDescription>
                Create a new criteria template that can be applied to evaluations.
              </DialogDescription>
            </DialogHeader>
            <Form {...templateForm}>
              <form onSubmit={templateForm.handleSubmit((data) => createTemplateMutation.mutate(data))} className="space-y-4">
                <FormField
                  control={templateForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Template Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., SaaS Vendor Evaluation" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={templateForm.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Describe the template purpose..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end gap-2 pt-4">
                  <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createTemplateMutation.isPending}>
                    {createTemplateMutation.isPending ? "Creating..." : "Create Template"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1 space-y-4">
          <h2 className="text-lg font-semibold">Templates</h2>
          {templates && templates.length > 0 ? (
            <div className="space-y-2">
              {templates.map((template) => (
                <Card
                  key={template.id}
                  className={`cursor-pointer hover-elevate ${selectedTemplate === template.id ? "ring-2 ring-primary" : ""}`}
                  onClick={() => setSelectedTemplate(template.id)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10">
                          <FileText className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{template.name}</p>
                          <p className="text-xs text-muted-foreground">
                            Created {format(new Date(template.createdAt), "dd MMM yyyy")}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-8 text-center">
                <FileText className="h-12 w-12 text-muted-foreground/50 mx-auto mb-3" />
                <p className="text-muted-foreground">No templates yet</p>
                <Button variant="link" onClick={() => setIsCreateOpen(true)}>
                  Create your first template
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="lg:col-span-2">
          {selectedTemplate && templateDetail ? (
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle>{templateDetail.name}</CardTitle>
                    {templateDetail.description && (
                      <CardDescription className="mt-1">{templateDetail.description}</CardDescription>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Dialog open={isAddCriteriaOpen} onOpenChange={setIsAddCriteriaOpen}>
                      <DialogTrigger asChild>
                        <Button size="sm">
                          <Plus className="mr-2 h-4 w-4" />
                          Add Criteria
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Add Criteria</DialogTitle>
                        </DialogHeader>
                        <Form {...criteriaForm}>
                          <form onSubmit={criteriaForm.handleSubmit((data) => addCriteriaMutation.mutate(data))} className="space-y-4">
                            <FormField
                              control={criteriaForm.control}
                              name="name"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Criteria Name</FormLabel>
                                  <FormControl>
                                    <Input placeholder="e.g., Security & Compliance" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <div className="grid grid-cols-2 gap-4">
                              <FormField
                                control={criteriaForm.control}
                                name="category"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Category</FormLabel>
                                    <FormControl>
                                      <Input placeholder="e.g., Technical" {...field} />
                                    </FormControl>
                                  </FormItem>
                                )}
                              />
                              <FormField
                                control={criteriaForm.control}
                                name="weight"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Weight (0-100)</FormLabel>
                                    <FormControl>
                                      <Input type="number" min={0} max={100} {...field} />
                                    </FormControl>
                                  </FormItem>
                                )}
                              />
                            </div>
                            <div className="flex justify-end gap-2">
                              <Button type="button" variant="outline" onClick={() => setIsAddCriteriaOpen(false)}>
                                Cancel
                              </Button>
                              <Button type="submit" disabled={addCriteriaMutation.isPending}>
                                Add Criteria
                              </Button>
                            </div>
                          </form>
                        </Form>
                      </DialogContent>
                    </Dialog>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive" size="sm">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Template?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will permanently delete this template and all its criteria. This action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => deleteTemplateMutation.mutate(selectedTemplate)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <h3 className="font-semibold mb-4">Criteria ({templateDetail.criteria?.length || 0})</h3>
                {templateDetail.criteria && templateDetail.criteria.length > 0 ? (
                  <div className="space-y-3">
                    {templateDetail.criteria.map((criteria) => (
                      <div
                        key={criteria.id}
                        className="flex items-center justify-between gap-4 p-3 border rounded-md"
                      >
                        <div>
                          <p className="font-medium">{criteria.name}</p>
                          {criteria.category && (
                            <Badge variant="outline" className="mt-1">{criteria.category}</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <Badge>{criteria.weight}%</Badge>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteCriteriaMutation.mutate(criteria.id)}
                          >
                            <Trash2 className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        </div>
                      </div>
                    ))}
                    <div className="pt-4 border-t">
                      <p className="text-sm text-muted-foreground">
                        Total weight: {templateDetail.criteria.reduce((sum, c) => sum + c.weight, 0)}%
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-8">
                    No criteria defined. Add criteria to this template.
                  </p>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-16 text-center">
                <FileText className="h-16 w-16 text-muted-foreground/50 mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">Select a Template</h3>
                <p className="text-muted-foreground">
                  Choose a template from the list to view and manage its criteria.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
