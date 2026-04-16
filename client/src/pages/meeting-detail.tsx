import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams, Link } from "wouter";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Users,
  FileText,
  ListTodo,
  MessageSquare,
  CheckCircle,
  ParkingCircle,
  Zap,
  Play,
  Loader2,
  Plus,
  MoreVertical,
  Edit,
  Trash2,
  Send,
  Save,
  Target,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

interface MeetingFull {
  id: string;
  title: string;
  meetingType: string;
  purpose: string;
  successCriteria: string | null;
  status: string;
  scheduledAt: string | null;
  duration: number;
  createdAt: string;
  portfolioId: string | null;
  initiativeId: string | null;
  participants: Participant[];
  agendaItems: AgendaItem[];
  strawmans: StrawmanDoc[];
  decisions: MeetingDecision[];
  actionItems: ActionItem[];
  parkingLot: ParkingLotItem[];
}

interface Participant {
  id: string;
  role: string;
  externalEmail: string | null;
  externalName: string | null;
}

interface AgendaItem {
  id: string;
  topic: string;
  description: string | null;
  timebox: number | null;
  sortOrder: number;
  presenter: string | null;
}

interface StrawmanDoc {
  id: string;
  title: string;
  content: string;
  status: string;
}

interface MeetingDecision {
  id: string;
  decisionText: string;
  context: string | null;
  accountableOwner: string | null;
  status: string;
}

interface ActionItem {
  id: string;
  description: string;
  owner: string | null;
  dueDate: string | null;
  status: string;
}

interface ParkingLotItem {
  id: string;
  topic: string;
  raisedBy: string | null;
  status: string;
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

const statusColors: Record<string, string> = {
  DRAFT: "bg-muted text-muted-foreground",
  SCHEDULED: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  IN_PROGRESS: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  COMPLETED: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  CANCELLED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

export default function MeetingDetailPage() {
  const params = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");
  const [showAddAgendaDialog, setShowAddAgendaDialog] = useState(false);
  const [newAgendaTopic, setNewAgendaTopic] = useState("");
  const [newAgendaDuration, setNewAgendaDuration] = useState(15);
  const [editingAgendaItem, setEditingAgendaItem] = useState<AgendaItem | null>(null);
  const [editAgendaTopic, setEditAgendaTopic] = useState("");
  const [editAgendaDescription, setEditAgendaDescription] = useState("");
  const [editAgendaDuration, setEditAgendaDuration] = useState(15);
  const [editAgendaPresenter, setEditAgendaPresenter] = useState("");
  const [isEditingPurpose, setIsEditingPurpose] = useState(false);
  const [editPurpose, setEditPurpose] = useState("");
  const [editSuccessCriteria, setEditSuccessCriteria] = useState("");

  const { data: meeting, isLoading, error } = useQuery<MeetingFull>({
    queryKey: ["/api/meetings", params.id, "full"],
    queryFn: async () => {
      const response = await fetch(`/api/meetings/${params.id}/full`);
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to fetch meeting");
      }
      return response.json();
    },
    enabled: !!params.id,
    retry: false,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (status: string) => {
      const response = await apiRequest("PATCH", `/api/meetings/${params.id}`, {
        status,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/meetings", params.id, "full"] });
      toast({ title: "Meeting status updated" });
    },
  });

  const updatePurposeMutation = useMutation({
    mutationFn: async (data: { purpose: string; successCriteria?: string | null }) => {
      const response = await apiRequest("PATCH", `/api/meetings/${params.id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/meetings", params.id, "full"] });
      setIsEditingPurpose(false);
      toast({ title: "Meeting updated" });
    },
    onError: () => {
      toast({ title: "Failed to update meeting", variant: "destructive" });
    },
  });

  const handleEditPurpose = () => {
    if (meeting) {
      setEditPurpose(meeting.purpose);
      setEditSuccessCriteria(meeting.successCriteria || "");
      setIsEditingPurpose(true);
    }
  };

  const handleSavePurpose = () => {
    updatePurposeMutation.mutate({
      purpose: editPurpose,
      successCriteria: editSuccessCriteria || null,
    });
  };

  const addAgendaMutation = useMutation({
    mutationFn: async () => {
      const maxOrder = meeting?.agendaItems.reduce(
        (max, item) => Math.max(max, item.sortOrder),
        0
      ) || 0;
      const response = await apiRequest(
        "POST",
        `/api/meetings/${params.id}/agenda`,
        {
          topic: newAgendaTopic,
          timebox: newAgendaDuration,
          sortOrder: maxOrder + 1,
        }
      );
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/meetings", params.id, "full"] });
      setShowAddAgendaDialog(false);
      setNewAgendaTopic("");
      setNewAgendaDuration(15);
      toast({ title: "Agenda item added" });
    },
  });

  const updateAgendaMutation = useMutation({
    mutationFn: async (item: { id: string; topic: string; description?: string | null; timebox: number; presenter?: string }) => {
      const response = await apiRequest(
        "PATCH",
        `/api/meetings/${params.id}/agenda/${item.id}`,
        {
          topic: item.topic,
          description: item.description,
          timebox: item.timebox,
          presenter: item.presenter || null,
        }
      );
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/meetings", params.id, "full"] });
      setEditingAgendaItem(null);
      toast({ title: "Agenda item updated" });
    },
    onError: () => {
      toast({ title: "Failed to update agenda item", variant: "destructive" });
    },
  });

  const deleteAgendaMutation = useMutation({
    mutationFn: async (itemId: string) => {
      const response = await apiRequest(
        "DELETE",
        `/api/meetings/${params.id}/agenda/${itemId}`,
        {}
      );
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/meetings", params.id, "full"] });
      toast({ title: "Agenda item deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete agenda item", variant: "destructive" });
    },
  });

  const handleEditAgendaItem = (item: AgendaItem) => {
    setEditingAgendaItem(item);
    setEditAgendaTopic(item.topic);
    setEditAgendaDescription(item.description || "");
    setEditAgendaDuration(item.timebox || 15);
    setEditAgendaPresenter(item.presenter || "");
  };

  const handleSaveAgendaEdit = () => {
    if (!editingAgendaItem) return;
    updateAgendaMutation.mutate({
      id: editingAgendaItem.id,
      topic: editAgendaTopic,
      description: editAgendaDescription || null,
      timebox: editAgendaDuration,
      presenter: editAgendaPresenter,
    });
  };

  const generateAgendaMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest(
        "POST",
        `/api/meetings/${params.id}/ai/generate-agenda`,
        {
          objectives: meeting?.purpose,
          participants: meeting?.participants.map((p) => p.externalName),
        }
      );
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/meetings", params.id, "full"] });
      toast({ title: "AI-generated agenda items added" });
    },
    onError: () => {
      toast({
        title: "Failed to generate agenda",
        variant: "destructive",
      });
    },
  });

  const generateStrawmanMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest(
        "POST",
        `/api/meetings/${params.id}/ai/generate-strawman`,
        {
          objectives: meeting?.purpose,
        }
      );
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/meetings", params.id, "full"] });
      toast({ title: "AI-generated strawman document created" });
    },
    onError: () => {
      toast({
        title: "Failed to generate strawman",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !meeting) {
    return (
      <div className="p-8 text-center space-y-4">
        <div className="bg-destructive/10 text-destructive p-4 rounded-md inline-block max-w-md">
          <h2 className="text-xl font-medium mb-2">Meeting Load Error</h2>
          <p className="text-sm">{(error as Error)?.message || "Meeting not found"}</p>
        </div>
        <div>
          <Link href="/meetings">
            <Button variant="outline">Back to Meetings</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Link href="/meetings">
            <Button variant="ghost" size="icon" data-testid="btn-back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-semibold tracking-tight">
                {meeting.title || (meeting as any).topic}
              </h1>
              <Badge className={statusColors[meeting.status]}>
                {meeting.status.replace("_", " ")}
              </Badge>
            </div>
            <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
              <Badge variant="secondary">
                {meetingTypeLabels[meeting.meetingType] || meeting.meetingType}
              </Badge>
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {meeting.duration} minutes
              </span>
              {meeting.scheduledAt && (
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {new Date(meeting.scheduledAt).toLocaleDateString()}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {meeting.participants.length} participants
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {meeting.status === "DRAFT" && (
            <Button
              onClick={() => updateStatusMutation.mutate("SCHEDULED")}
              disabled={updateStatusMutation.isPending}
              data-testid="btn-schedule"
            >
              <Calendar className="h-4 w-4 mr-2" />
              Schedule
            </Button>
          )}
          {meeting.status === "SCHEDULED" && (
            <Button
              onClick={() => updateStatusMutation.mutate("IN_PROGRESS")}
              disabled={updateStatusMutation.isPending}
              data-testid="btn-start"
            >
              <Play className="h-4 w-4 mr-2" />
              Start Meeting
            </Button>
          )}
          {meeting.status === "IN_PROGRESS" && (
            <Button
              onClick={() => updateStatusMutation.mutate("COMPLETED")}
              disabled={updateStatusMutation.isPending}
              data-testid="btn-complete"
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              Complete
            </Button>
          )}
          {(meeting.status === "IN_PROGRESS" || meeting.status === "COMPLETED") && (
            <Link href={`/meetings/${params.id}/transcript`}>
              <Button variant="outline" data-testid="btn-transcript">
                <FileText className="h-4 w-4 mr-2" />
                Notes & Transcript
              </Button>
            </Link>
          )}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview" data-testid="tab-overview">
            Overview
          </TabsTrigger>
          <TabsTrigger value="agenda" data-testid="tab-agenda">
            Agenda ({meeting.agendaItems.length})
          </TabsTrigger>
          <TabsTrigger value="strawman" data-testid="tab-strawman">
            Strawman ({meeting.strawmans.length})
          </TabsTrigger>
          <TabsTrigger value="decisions" data-testid="tab-decisions">
            Decisions ({meeting.decisions.length})
          </TabsTrigger>
          <TabsTrigger value="actions" data-testid="tab-actions">
            Actions ({meeting.actionItems.length})
          </TabsTrigger>
          <TabsTrigger value="parking" data-testid="tab-parking">
            Parking Lot ({meeting.parkingLot.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <Target className="h-5 w-5 text-primary" />
                    Purpose
                  </CardTitle>
                  {!isEditingPurpose && (
                    <Button variant="ghost" size="sm" onClick={handleEditPurpose} data-testid="btn-edit-purpose">
                      <Edit className="h-3.5 w-3.5 mr-1" />
                      Edit
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  {isEditingPurpose ? (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label>Purpose</Label>
                        <Textarea
                          value={editPurpose}
                          onChange={(e) => setEditPurpose(e.target.value)}
                          placeholder="What is the purpose of this meeting?"
                          rows={3}
                          data-testid="input-edit-purpose"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Success Criteria (optional)</Label>
                        <Textarea
                          value={editSuccessCriteria}
                          onChange={(e) => setEditSuccessCriteria(e.target.value)}
                          placeholder="What does success look like for this meeting?"
                          rows={2}
                          data-testid="input-edit-success-criteria"
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => setIsEditingPurpose(false)} data-testid="btn-cancel-purpose">
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          onClick={handleSavePurpose}
                          disabled={!editPurpose.trim() || updatePurposeMutation.isPending}
                          data-testid="btn-save-purpose"
                        >
                          {updatePurposeMutation.isPending ? (
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          ) : (
                            <Save className="h-4 w-4 mr-2" />
                          )}
                          Save
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-muted-foreground">{meeting.purpose}</p>
                      {meeting.successCriteria && (
                        <div className="mt-4 pt-4 border-t">
                          <p className="text-sm font-medium mb-1">Success Criteria</p>
                          <p className="text-sm text-muted-foreground">
                            {meeting.successCriteria}
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-primary" />
                    Participants
                  </CardTitle>
                  <Button variant="outline" size="sm">
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Add
                  </Button>
                </CardHeader>
                <CardContent>
                  {meeting.participants.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No participants added yet
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {meeting.participants.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between p-2 rounded-md bg-muted/50"
                        >
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-muted-foreground" />
                            <span>{p.externalName || p.externalEmail}</span>
                          </div>
                          <Badge variant="outline">{p.role}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Zap className="h-5 w-5 text-primary" />
                    AI Actions
                  </CardTitle>
                  <CardDescription>
                    Let AI help prepare your meeting
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => generateAgendaMutation.mutate()}
                    disabled={generateAgendaMutation.isPending}
                    data-testid="btn-ai-agenda"
                  >
                    {generateAgendaMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <ListTodo className="h-4 w-4 mr-2" />
                    )}
                    Generate Agenda
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => generateStrawmanMutation.mutate()}
                    disabled={generateStrawmanMutation.isPending}
                    data-testid="btn-ai-strawman"
                  >
                    {generateStrawmanMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <FileText className="h-4 w-4 mr-2" />
                    )}
                    Generate Strawman
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Quick Stats</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Agenda Items</span>
                    <span className="font-medium">{meeting.agendaItems.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Decisions</span>
                    <span className="font-medium">{meeting.decisions.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Action Items</span>
                    <span className="font-medium">{meeting.actionItems.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Parking Lot</span>
                    <span className="font-medium">{meeting.parkingLot.length}</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="agenda" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ListTodo className="h-5 w-5 text-primary" />
                  Agenda Items
                </CardTitle>
                <CardDescription>
                  Structured meeting agenda with time allocations
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => generateAgendaMutation.mutate()}
                  disabled={generateAgendaMutation.isPending}
                >
                  <Zap className="h-3.5 w-3.5 mr-1" />
                  AI Generate
                </Button>
                <Dialog open={showAddAgendaDialog} onOpenChange={setShowAddAgendaDialog}>
                  <DialogTrigger asChild>
                    <Button size="sm" data-testid="btn-add-agenda">
                      <Plus className="h-3.5 w-3.5 mr-1" />
                      Add Item
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Add Agenda Item</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label>Topic</Label>
                        <Input
                          value={newAgendaTopic}
                          onChange={(e) => setNewAgendaTopic(e.target.value)}
                          placeholder="Enter agenda topic"
                          data-testid="input-agenda-topic"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Duration (minutes)</Label>
                        <Select
                          value={newAgendaDuration.toString()}
                          onValueChange={(v) => setNewAgendaDuration(parseInt(v))}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="5">5 min</SelectItem>
                            <SelectItem value="10">10 min</SelectItem>
                            <SelectItem value="15">15 min</SelectItem>
                            <SelectItem value="20">20 min</SelectItem>
                            <SelectItem value="30">30 min</SelectItem>
                            <SelectItem value="45">45 min</SelectItem>
                            <SelectItem value="60">60 min</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button
                        onClick={() => addAgendaMutation.mutate()}
                        disabled={!newAgendaTopic.trim() || addAgendaMutation.isPending}
                        data-testid="btn-save-agenda"
                      >
                        {addAgendaMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4 mr-2" />
                        )}
                        Save
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
                <Dialog open={!!editingAgendaItem} onOpenChange={(open) => !open && setEditingAgendaItem(null)}>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Edit Agenda Item</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label>Topic</Label>
                        <Input
                          value={editAgendaTopic}
                          onChange={(e) => setEditAgendaTopic(e.target.value)}
                          placeholder="Enter agenda topic"
                          data-testid="input-edit-agenda-topic"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Description (optional)</Label>
                        <Textarea
                          value={editAgendaDescription}
                          onChange={(e) => setEditAgendaDescription(e.target.value)}
                          placeholder="Brief description of what will be covered"
                          rows={2}
                          data-testid="input-edit-agenda-description"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Duration (minutes)</Label>
                        <Select
                          value={editAgendaDuration.toString()}
                          onValueChange={(v) => setEditAgendaDuration(parseInt(v))}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="5">5 min</SelectItem>
                            <SelectItem value="10">10 min</SelectItem>
                            <SelectItem value="15">15 min</SelectItem>
                            <SelectItem value="20">20 min</SelectItem>
                            <SelectItem value="30">30 min</SelectItem>
                            <SelectItem value="45">45 min</SelectItem>
                            <SelectItem value="60">60 min</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Presenter (optional)</Label>
                        <Input
                          value={editAgendaPresenter}
                          onChange={(e) => setEditAgendaPresenter(e.target.value)}
                          placeholder="Enter presenter name"
                          data-testid="input-edit-agenda-presenter"
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setEditingAgendaItem(null)} data-testid="btn-cancel-edit-agenda">
                        Cancel
                      </Button>
                      <Button
                        onClick={handleSaveAgendaEdit}
                        disabled={!editAgendaTopic.trim() || updateAgendaMutation.isPending}
                        data-testid="btn-save-edit-agenda"
                      >
                        {updateAgendaMutation.isPending ? (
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
            </CardHeader>
            <CardContent>
              {meeting.agendaItems.length === 0 ? (
                <div className="text-center py-8">
                  <ListTodo className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No agenda items yet</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Add items manually or let AI generate an agenda
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {meeting.agendaItems
                    .sort((a, b) => a.sortOrder - b.sortOrder)
                    .map((item, index) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-4 p-3 rounded-md border bg-card"
                        data-testid={`agenda-item-${item.id}`}
                      >
                        <span className="text-sm text-muted-foreground w-6">
                          {index + 1}.
                        </span>
                        <div className="flex-1">
                          <p className="font-medium">{item.topic}</p>
                          {item.description && (
                            <p className="text-sm text-muted-foreground">
                              {item.description}
                            </p>
                          )}
                        </div>
                        {item.timebox && (
                          <Badge variant="outline">{item.timebox} min</Badge>
                        )}
                        {item.presenter && (
                          <Badge variant="secondary">{item.presenter}</Badge>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" data-testid={`btn-agenda-menu-${item.id}`}>
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => handleEditAgendaItem(item)}
                              data-testid={`btn-edit-agenda-${item.id}`}
                            >
                              <Edit className="h-4 w-4 mr-2" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => deleteAgendaMutation.mutate(item.id)}
                              className="text-destructive"
                              data-testid={`btn-delete-agenda-${item.id}`}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="strawman" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  Strawman Documents
                </CardTitle>
                <CardDescription>
                  Pre-meeting discussion documents for review
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => generateStrawmanMutation.mutate()}
                disabled={generateStrawmanMutation.isPending}
              >
                <Zap className="h-3.5 w-3.5 mr-1" />
                AI Generate
              </Button>
            </CardHeader>
            <CardContent>
              {meeting.strawmans.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No strawman documents yet</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Let AI generate a discussion document based on meeting purpose
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {meeting.strawmans.map((doc) => (
                    <Card key={doc.id} className="p-4" data-testid={`strawman-${doc.id}`}>
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="font-medium">{doc.title}</h4>
                        <Badge variant="outline">{doc.status}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                        {doc.content.slice(0, 500)}
                        {doc.content.length > 500 && "..."}
                      </p>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="decisions" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-primary" />
                Meeting Decisions
              </CardTitle>
              <CardDescription>
                Decisions made during or after the meeting
              </CardDescription>
            </CardHeader>
            <CardContent>
              {meeting.decisions.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No decisions recorded yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {meeting.decisions.map((decision) => (
                    <div
                      key={decision.id}
                      className="p-3 rounded-md border bg-card"
                      data-testid={`decision-${decision.id}`}
                    >
                      <div className="flex items-start justify-between">
                        <p className="font-medium">{decision.decisionText}</p>
                        <Badge variant="outline">{decision.status}</Badge>
                      </div>
                      {decision.context && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {decision.context}
                        </p>
                      )}
                      {decision.accountableOwner && (
                        <p className="text-sm mt-2">
                          <span className="text-muted-foreground">Owner:</span>{" "}
                          {decision.accountableOwner}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="actions" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ListTodo className="h-5 w-5 text-primary" />
                Action Items
              </CardTitle>
              <CardDescription>
                Follow-up tasks assigned from the meeting
              </CardDescription>
            </CardHeader>
            <CardContent>
              {meeting.actionItems.length === 0 ? (
                <div className="text-center py-8">
                  <ListTodo className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No action items yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {meeting.actionItems.map((action) => (
                    <div
                      key={action.id}
                      className="flex items-center gap-4 p-3 rounded-md border bg-card"
                      data-testid={`action-${action.id}`}
                    >
                      <div className="flex-1">
                        <p className="font-medium">{action.description}</p>
                        <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                          {action.owner && <span>Owner: {action.owner}</span>}
                          {action.dueDate && (
                            <span>
                              Due: {new Date(action.dueDate).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                      <Badge
                        className={
                          action.status === "COMPLETED"
                            ? "bg-green-100 text-green-800"
                            : action.status === "IN_PROGRESS"
                            ? "bg-yellow-100 text-yellow-800"
                            : ""
                        }
                        variant="outline"
                      >
                        {action.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="parking" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ParkingCircle className="h-5 w-5 text-primary" />
                Parking Lot
              </CardTitle>
              <CardDescription>
                Topics to discuss in future meetings
              </CardDescription>
            </CardHeader>
            <CardContent>
              {meeting.parkingLot.length === 0 ? (
                <div className="text-center py-8">
                  <ParkingCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No parking lot items</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {meeting.parkingLot.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-4 p-3 rounded-md border bg-card"
                      data-testid={`parking-${item.id}`}
                    >
                      <div className="flex-1">
                        <p className="font-medium">{item.topic}</p>
                        {item.raisedBy && (
                          <p className="text-sm text-muted-foreground">
                            Raised by: {item.raisedBy}
                          </p>
                        )}
                      </div>
                      <Badge variant="outline">{item.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
