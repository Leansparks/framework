import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, FileText, Trash2, Copy, ChevronRight, Upload, Loader2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { useRequireRole } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import type { CriteriaTemplate, Criteria } from "@shared/schema";

interface ExtractedCriteria {
  name: string;
  category: string;
  weight: number;
  selected?: boolean;
}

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
  weight: z.coerce.number().min(0).max(10).default(5),
});

type TemplateForm = z.infer<typeof templateSchema>;
type CriteriaForm = z.infer<typeof criteriaSchema>;

export default function SettingsTemplatesPage() {
  const { user } = useRequireRole(["SUPER_ADMIN"]);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [isAddCriteriaOpen, setIsAddCriteriaOpen] = useState(false);
  const [isExtractOpen, setIsExtractOpen] = useState(false);
  const [extractedCriteria, setExtractedCriteria] = useState<ExtractedCriteria[]>([]);
  const [documentSummary, setDocumentSummary] = useState<string>("");
  const [isExtracting, setIsExtracting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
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
    defaultValues: { name: "", category: "", weight: 5 },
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

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const validTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel'
    ];
    const validExtensions = ['.pdf', '.docx', '.doc', '.xlsx', '.xls'];
    const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
    
    if (!validTypes.includes(file.type) && !validExtensions.includes(fileExtension)) {
      toast({ variant: "destructive", title: "Invalid file type. Please upload PDF, Word, or Excel files." });
      return;
    }

    setIsExtracting(true);
    setIsExtractOpen(true);
    setExtractedCriteria([]);
    setDocumentSummary("");

    try {
      const formData = new FormData();
      formData.append('document', file);

      const response = await fetch('/api/criteria/extract-from-document', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to extract criteria');
      }

      const result = await response.json();
      setExtractedCriteria(result.criteria.map((c: ExtractedCriteria) => ({ ...c, selected: true })));
      setDocumentSummary(result.documentSummary || '');
      toast({ title: `Extracted ${result.criteria.length} criteria from document` });
    } catch (error) {
      toast({ 
        variant: "destructive", 
        title: error instanceof Error ? error.message : "Failed to extract criteria from document" 
      });
      setIsExtractOpen(false);
    } finally {
      setIsExtracting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const toggleCriteriaSelection = (index: number) => {
    setExtractedCriteria(prev => 
      prev.map((c, i) => i === index ? { ...c, selected: !c.selected } : c)
    );
  };

  const toggleAllCriteria = (selected: boolean) => {
    setExtractedCriteria(prev => prev.map(c => ({ ...c, selected })));
  };

  const handleImportCriteria = async () => {
    if (!selectedTemplate) return;

    const selectedItems = extractedCriteria.filter(c => c.selected);
    if (selectedItems.length === 0) {
      toast({ variant: "destructive", title: "Please select at least one criterion to import" });
      return;
    }

    setIsImporting(true);
    try {
      for (let i = 0; i < selectedItems.length; i++) {
        const item = selectedItems[i];
        await apiRequest("POST", "/api/criteria", {
          templateId: selectedTemplate,
          name: item.name,
          category: item.category || "",
          weight: item.weight,
          sortOrder: i,
        });
      }

      queryClient.invalidateQueries({ queryKey: ["/api/criteria-templates", selectedTemplate] });
      setIsExtractOpen(false);
      setExtractedCriteria([]);
      toast({ title: `Successfully imported ${selectedItems.length} criteria` });
    } catch (error) {
      toast({ variant: "destructive", title: "Failed to import some criteria" });
    } finally {
      setIsImporting(false);
    }
  };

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
                <Button variant="ghost" onClick={() => setIsCreateOpen(true)}>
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
                  <div className="flex gap-2 flex-wrap">
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileUpload}
                      accept=".pdf,.docx,.doc,.xlsx,.xls"
                      className="hidden"
                      data-testid="input-document-upload"
                    />
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      data-testid="button-upload-document"
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      Extract from Document
                    </Button>
                    <Dialog open={isAddCriteriaOpen} onOpenChange={setIsAddCriteriaOpen}>
                      <DialogTrigger asChild>
                        <Button size="sm" data-testid="button-add-criteria">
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
                                    <FormLabel>Weight (0-10)</FormLabel>
                                    <FormControl>
                                      <Input type="number" min={0} max={10} {...field} />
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
                          <Badge>{criteria.weight}</Badge>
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
                        Total weight: {templateDetail.criteria.reduce((sum, c) => sum + c.weight, 0)}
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

      <Dialog open={isExtractOpen} onOpenChange={setIsExtractOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Extract Criteria from Document</DialogTitle>
            <DialogDescription>
              {isExtracting 
                ? "Analyzing document and extracting evaluation criteria..." 
                : "Review and select the criteria you want to import"}
            </DialogDescription>
          </DialogHeader>

          {isExtracting ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
              <p className="text-muted-foreground">Processing document with AI...</p>
              <p className="text-xs text-muted-foreground mt-2">This may take a few seconds</p>
            </div>
          ) : (
            <>
              {documentSummary && (
                <div className="bg-muted/50 p-3 rounded-md text-sm mb-4">
                  <p className="font-medium mb-1">Document Summary:</p>
                  <p className="text-muted-foreground">{documentSummary}</p>
                </div>
              )}

              {extractedCriteria.length > 0 && (
                <>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-muted-foreground">
                      {extractedCriteria.filter(c => c.selected).length} of {extractedCriteria.length} selected
                    </p>
                    <div className="flex gap-2">
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => toggleAllCriteria(true)}
                        data-testid="button-select-all"
                      >
                        Select All
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => toggleAllCriteria(false)}
                        data-testid="button-deselect-all"
                      >
                        Deselect All
                      </Button>
                    </div>
                  </div>

                  <ScrollArea className="h-[300px] border rounded-md">
                    <div className="p-4 space-y-2">
                      {extractedCriteria.map((criteria, index) => (
                        <div
                          key={index}
                          className={`flex items-center gap-3 p-3 rounded-md border cursor-pointer hover-elevate ${
                            criteria.selected ? "bg-primary/5 border-primary/20" : ""
                          }`}
                          onClick={() => toggleCriteriaSelection(index)}
                          data-testid={`extracted-criteria-${index}`}
                        >
                          <Checkbox 
                            checked={criteria.selected} 
                            onCheckedChange={() => toggleCriteriaSelection(index)}
                            onClick={(e) => e.stopPropagation()}
                            data-testid={`checkbox-criteria-${index}`}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{criteria.name}</p>
                            <div className="flex items-center gap-2 mt-1">
                              {criteria.category && (
                                <Badge variant="outline" className="text-xs">{criteria.category}</Badge>
                              )}
                              <Badge variant="secondary" className="text-xs">Weight: {criteria.weight}</Badge>
                            </div>
                          </div>
                          {criteria.selected && (
                            <Check className="h-4 w-4 text-primary flex-shrink-0" />
                          )}
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </>
              )}

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setIsExtractOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  onClick={handleImportCriteria}
                  disabled={isImporting || extractedCriteria.filter(c => c.selected).length === 0}
                  data-testid="button-import-criteria"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      Import {extractedCriteria.filter(c => c.selected).length} Criteria
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
