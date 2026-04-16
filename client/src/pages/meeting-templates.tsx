import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  ArrowLeft,
  Plus,
  FileText,
  Clock,
  Users,
  Edit,
  Trash2,
  Copy,
  Loader2,
  MoreVertical,
  ListTodo,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";

interface MeetingTemplate {
  id: string;
  name: string;
  meetingType: string;
  defaultDuration: number;
  defaultAgendaItems: string[];
  defaultRoles: string[];
  isActive: boolean;
  createdAt: string;
}

const meetingTypeLabels: Record<string, string> = {
  DECISION_GATE: "Decision Gate",
  EVALUATION_REVIEW: "Evaluation Review",
  RISK_REVIEW: "Risk Review",
  INITIATIVE_KICKOFF: "Initiative Kickoff",
  INITIATIVE_STATUS: "Initiative Status",
  STAKEHOLDER_ALIGNMENT: "Stakeholder Alignment",
  WORKING_SESSION: "Working Session",
  EXECUTIVE_BRIEFING: "Executive Briefing",
  AD_HOC: "Ad Hoc",
};

export default function MeetingTemplatesPage() {
  const { toast } = useToast();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<MeetingTemplate | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    meetingType: "AD_HOC",
    defaultDuration: 60,
    defaultAgendaItems: "",
    defaultRoles: "",
  });

  const { data: templates = [], isLoading } = useQuery<MeetingTemplate[]>({
    queryKey: ["/api/meeting-templates"],
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/meeting-templates", {
        name: formData.name,
        meetingType: formData.meetingType,
        defaultDuration: formData.defaultDuration,
        defaultAgendaItems: formData.defaultAgendaItems.split("\n").filter(Boolean),
        defaultRoles: formData.defaultRoles.split(",").map(r => r.trim()).filter(Boolean),
        isActive: true,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/meeting-templates"] });
      setShowCreateDialog(false);
      resetForm();
      toast({ title: "Template created" });
    },
    onError: () => {
      toast({ title: "Failed to create template", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!editingTemplate) return;
      const response = await apiRequest("PATCH", `/api/meeting-templates/${editingTemplate.id}`, {
        name: formData.name,
        meetingType: formData.meetingType,
        defaultDuration: formData.defaultDuration,
        defaultAgendaItems: formData.defaultAgendaItems.split("\n").filter(Boolean),
        defaultRoles: formData.defaultRoles.split(",").map(r => r.trim()).filter(Boolean),
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/meeting-templates"] });
      setEditingTemplate(null);
      resetForm();
      toast({ title: "Template updated" });
    },
    onError: () => {
      toast({ title: "Failed to update template", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/meeting-templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/meeting-templates"] });
      toast({ title: "Template deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete template", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      meetingType: "AD_HOC",
      defaultDuration: 60,
      defaultAgendaItems: "",
      defaultRoles: "",
    });
  };

  const openEditDialog = (template: MeetingTemplate) => {
    setEditingTemplate(template);
    setFormData({
      name: template.name,
      meetingType: template.meetingType,
      defaultDuration: template.defaultDuration,
      defaultAgendaItems: template.defaultAgendaItems.join("\n"),
      defaultRoles: template.defaultRoles.join(", "),
    });
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/meetings">
            <Button variant="ghost" size="icon" data-testid="btn-back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Meeting Templates</h1>
            <p className="text-muted-foreground mt-1">
              Reusable templates for structured meetings
            </p>
          </div>
        </div>
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogTrigger asChild>
            <Button data-testid="btn-create-template">
              <Plus className="h-4 w-4 mr-2" />
              New Template
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Create Meeting Template</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Template Name</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Weekly Risk Review"
                  data-testid="input-template-name"
                />
              </div>
              <div className="space-y-2">
                <Label>Meeting Type</Label>
                <Select
                  value={formData.meetingType}
                  onValueChange={(v) => setFormData({ ...formData, meetingType: v })}
                >
                  <SelectTrigger data-testid="select-meeting-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(meetingTypeLabels).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Default Duration (minutes)</Label>
                <Select
                  value={formData.defaultDuration.toString()}
                  onValueChange={(v) => setFormData({ ...formData, defaultDuration: parseInt(v) })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">15 min</SelectItem>
                    <SelectItem value="30">30 min</SelectItem>
                    <SelectItem value="45">45 min</SelectItem>
                    <SelectItem value="60">1 hour</SelectItem>
                    <SelectItem value="90">1.5 hours</SelectItem>
                    <SelectItem value="120">2 hours</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Default Agenda Items (one per line)</Label>
                <Textarea
                  value={formData.defaultAgendaItems}
                  onChange={(e) => setFormData({ ...formData, defaultAgendaItems: e.target.value })}
                  placeholder="Welcome and context setting&#10;Review action items&#10;Main discussion&#10;Next steps"
                  rows={4}
                  data-testid="input-agenda-items"
                />
              </div>
              <div className="space-y-2">
                <Label>Default Roles (comma-separated)</Label>
                <Input
                  value={formData.defaultRoles}
                  onChange={(e) => setFormData({ ...formData, defaultRoles: e.target.value })}
                  placeholder="DECIDER, ACCOUNTABLE, RESPONSIBLE, CONSULTED"
                  data-testid="input-roles"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                onClick={() => createMutation.mutate()}
                disabled={!formData.name.trim() || createMutation.isPending}
                data-testid="btn-save-template"
              >
                {createMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Create Template
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {templates.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium">No templates yet</h3>
            <p className="text-muted-foreground mt-1">
              Create your first template to speed up meeting setup
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((template) => (
            <Card key={template.id} className="relative" data-testid={`template-card-${template.id}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{template.name}</CardTitle>
                    <Badge variant="secondary" className="mt-1">
                      {meetingTypeLabels[template.meetingType] || template.meetingType}
                    </Badge>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openEditDialog(template)}>
                        <Edit className="h-4 w-4 mr-2" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => deleteMutation.mutate(template.id)}
                        className="text-destructive"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {template.defaultDuration} min
                  </span>
                  <span className="flex items-center gap-1">
                    <ListTodo className="h-3.5 w-3.5" />
                    {template.defaultAgendaItems.length} items
                  </span>
                </div>
                {template.defaultAgendaItems.length > 0 && (
                  <div className="text-sm">
                    <p className="text-muted-foreground font-medium mb-1">Default Agenda:</p>
                    <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                      {template.defaultAgendaItems.slice(0, 3).map((item, i) => (
                        <li key={i} className="truncate">{item}</li>
                      ))}
                      {template.defaultAgendaItems.length > 3 && (
                        <li className="text-xs">+{template.defaultAgendaItems.length - 3} more...</li>
                      )}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!editingTemplate} onOpenChange={(open) => !open && setEditingTemplate(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Template</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Template Name</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                data-testid="input-edit-name"
              />
            </div>
            <div className="space-y-2">
              <Label>Meeting Type</Label>
              <Select
                value={formData.meetingType}
                onValueChange={(v) => setFormData({ ...formData, meetingType: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(meetingTypeLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Default Duration (minutes)</Label>
              <Select
                value={formData.defaultDuration.toString()}
                onValueChange={(v) => setFormData({ ...formData, defaultDuration: parseInt(v) })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="15">15 min</SelectItem>
                  <SelectItem value="30">30 min</SelectItem>
                  <SelectItem value="45">45 min</SelectItem>
                  <SelectItem value="60">1 hour</SelectItem>
                  <SelectItem value="90">1.5 hours</SelectItem>
                  <SelectItem value="120">2 hours</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Default Agenda Items (one per line)</Label>
              <Textarea
                value={formData.defaultAgendaItems}
                onChange={(e) => setFormData({ ...formData, defaultAgendaItems: e.target.value })}
                rows={4}
              />
            </div>
            <div className="space-y-2">
              <Label>Default Roles (comma-separated)</Label>
              <Input
                value={formData.defaultRoles}
                onChange={(e) => setFormData({ ...formData, defaultRoles: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={() => updateMutation.mutate()}
              disabled={!formData.name.trim() || updateMutation.isPending}
            >
              {updateMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
