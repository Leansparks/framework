import { useState } from "react";
import { useRoute, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ArrowLeft, Calendar, User, Mail, Activity, AlertTriangle, CheckCircle, FileText, MessageSquare, History, Sparkles, Target, Flag, Package, Users, ListChecks, BarChart3, Clock, Plus, Pencil, Trash2, RefreshCcw, Wand2, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  insertEngagementDeliverableSchema,
  insertEngagementSessionSchema,
  insertEngagementActionItemSchema,
  insertEngagementRiskSchema,
  insertEngagementDecisionSchema,
  insertEngagementMilestoneSchema,
  insertEngagementGateSchema,
  insertEngagementFeedbackSchema,
} from "@shared/schema";
import type { Engagement, EngagementMilestone, EngagementRisk, EngagementDecision, EngagementDeliverable, EngagementSession, EngagementActionItem, EngagementFeedback, EngagementCommsLog, EngagementSnapshot, EngagementGate, AgentRun } from "@shared/schema";
import { format } from "date-fns";

function getRagColor(rag: string) {
  switch (rag) {
    case "GREEN":
      return "bg-green-500";
    case "AMBER":
      return "bg-amber-500";
    case "RED":
      return "bg-red-500";
    default:
      return "bg-gray-500";
  }
}

function getStatusBadgeVariant(status: string) {
  switch (status) {
    case "ACTIVE":
      return "default";
    case "PAUSED":
      return "secondary";
    case "CLOSED":
      return "outline";
    default:
      return "secondary";
  }
}

const deliverableFormSchema = insertEngagementDeliverableSchema.pick({
  deliverableName: true,
  owner: true,
  dueDate: true,
  status: true,
}).extend({
  deliverableName: z.string().min(1, "Name is required"),
  dueDate: z.string().optional(),
});

const sessionFormSchema = insertEngagementSessionSchema.pick({
  title: true,
  facilitator: true,
  startTime: true,
  endTime: true,
  status: true,
}).extend({
  title: z.string().min(1, "Title is required"),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
});

const actionFormSchema = insertEngagementActionItemSchema.pick({
  title: true,
  ownerName: true,
  dueDate: true,
  priority: true,
  status: true,
}).extend({
  title: z.string().min(1, "Title is required"),
  dueDate: z.string().optional(),
});

const riskFormSchema = insertEngagementRiskSchema.pick({
  description: true,
  owner: true,
  likelihood: true,
  impact: true,
  rag: true,
}).extend({
  description: z.string().min(1, "Description is required"),
});

const decisionFormSchema = insertEngagementDecisionSchema.pick({
  title: true,
  owner: true,
  status: true,
}).extend({
  title: z.string().min(1, "Title is required"),
});

const milestoneFormSchema = insertEngagementMilestoneSchema.pick({
  title: true,
  targetDate: true,
  status: true,
}).extend({
  title: z.string().min(1, "Title is required"),
  targetDate: z.string().optional(),
});

const gateFormSchema = insertEngagementGateSchema.pick({
  name: true,
  criteria: true,
  status: true,
}).extend({
  name: z.string().min(1, "Name is required"),
});

const feedbackFormSchema = insertEngagementFeedbackSchema.pick({
  npsScore: true,
  snippet: true,
}).extend({
  npsScore: z.number().min(0).max(10).optional(),
  snippet: z.string().optional(),
});

export default function EngagementDetailPage() {
  const [, params] = useRoute("/engagements/:id");
  const engagementId = params?.id;
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");

  const [deliverableDialogOpen, setDeliverableDialogOpen] = useState(false);
  const [sessionDialogOpen, setSessionDialogOpen] = useState(false);
  const [actionDialogOpen, setActionDialogOpen] = useState(false);
  const [riskDialogOpen, setRiskDialogOpen] = useState(false);
  const [decisionDialogOpen, setDecisionDialogOpen] = useState(false);
  const [milestoneDialogOpen, setMilestoneDialogOpen] = useState(false);
  const [gateDialogOpen, setGateDialogOpen] = useState(false);
  const [feedbackDialogOpen, setFeedbackDialogOpen] = useState(false);

  const { data: engagement, isLoading } = useQuery<Engagement>({
    queryKey: ["/api/engagements", engagementId],
    enabled: !!engagementId,
  });

  const { data: milestones = [] } = useQuery<EngagementMilestone[]>({
    queryKey: ["/api/engagements", engagementId, "milestones"],
    enabled: !!engagementId,
  });

  const { data: risks = [] } = useQuery<EngagementRisk[]>({
    queryKey: ["/api/engagements", engagementId, "risks"],
    enabled: !!engagementId,
  });

  const { data: decisions = [] } = useQuery<EngagementDecision[]>({
    queryKey: ["/api/engagements", engagementId, "decisions"],
    enabled: !!engagementId,
  });

  const { data: deliverables = [] } = useQuery<EngagementDeliverable[]>({
    queryKey: ["/api/engagements", engagementId, "deliverables"],
    enabled: !!engagementId,
  });

  const { data: sessions = [] } = useQuery<EngagementSession[]>({
    queryKey: ["/api/engagements", engagementId, "sessions"],
    enabled: !!engagementId,
  });

  const { data: actionItems = [] } = useQuery<EngagementActionItem[]>({
    queryKey: ["/api/engagements", engagementId, "action-items"],
    enabled: !!engagementId,
  });

  const { data: feedback = [] } = useQuery<EngagementFeedback[]>({
    queryKey: ["/api/engagements", engagementId, "feedback"],
    enabled: !!engagementId,
  });

  const { data: gates = [] } = useQuery<EngagementGate[]>({
    queryKey: ["/api/engagements", engagementId, "gates"],
    enabled: !!engagementId,
  });

  const { data: commsLog = [] } = useQuery<EngagementCommsLog[]>({
    queryKey: ["/api/engagements", engagementId, "comms-log"],
    enabled: !!engagementId,
  });

  const { data: snapshots = [] } = useQuery<EngagementSnapshot[]>({
    queryKey: ["/api/engagements", engagementId, "snapshots"],
    enabled: !!engagementId,
  });

  const { data: agentRuns = [] } = useQuery<AgentRun[]>({
    queryKey: ["/api/engagements", engagementId, "agent-runs"],
    enabled: !!engagementId,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (status: string) => {
      return apiRequest(`/api/engagements/${engagementId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/engagements", engagementId] });
      toast({ title: "Status updated" });
    },
    onError: () => {
      toast({ title: "Failed to update status", variant: "destructive" });
    },
  });

  const recalculateHealthMutation = useMutation({
    mutationFn: async () => {
      return apiRequest(`/api/engagements/${engagementId}/compute-health`, { method: "POST" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/engagements", engagementId] });
      toast({ title: "Health status recalculated" });
    },
    onError: () => {
      toast({ title: "Failed to recalculate health", variant: "destructive" });
    },
  });

  const generateWeeklyUpdateMutation = useMutation({
    mutationFn: async () => {
      return apiRequest(`/api/engagements/${engagementId}/generate-weekly-update`, { method: "POST" });
    },
    onSuccess: (data: { status: string; updateDraft: string }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/engagements", engagementId, "snapshots"] });
      queryClient.invalidateQueries({ queryKey: ["/api/engagements", engagementId, "agent-runs"] });
      toast({ title: data.status === "SUCCESS" ? "Weekly update generated" : "Failed to generate update" });
    },
    onError: () => {
      toast({ title: "Failed to generate weekly update", variant: "destructive" });
    },
  });

  const generateTrainerBriefMutation = useMutation({
    mutationFn: async () => {
      return apiRequest(`/api/engagements/${engagementId}/generate-trainer-brief`, { method: "POST" });
    },
    onSuccess: (data: { status: string; brief: string }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/engagements", engagementId, "agent-runs"] });
      toast({ title: data.status === "SUCCESS" ? "Trainer brief generated" : "Failed to generate brief" });
    },
    onError: () => {
      toast({ title: "Failed to generate trainer brief", variant: "destructive" });
    },
  });

  const deliverableForm = useForm({
    resolver: zodResolver(deliverableFormSchema),
    defaultValues: { deliverableName: "", owner: "", dueDate: "", status: "NOT_STARTED" },
  });

  const sessionForm = useForm({
    resolver: zodResolver(sessionFormSchema),
    defaultValues: { title: "", facilitator: "", startTime: "", endTime: "", status: "SCHEDULED" },
  });

  const actionForm = useForm({
    resolver: zodResolver(actionFormSchema),
    defaultValues: { title: "", ownerName: "", dueDate: "", priority: "MEDIUM", status: "OPEN" },
  });

  const riskForm = useForm({
    resolver: zodResolver(riskFormSchema),
    defaultValues: { description: "", owner: "", likelihood: 3, impact: 3, rag: "AMBER" },
  });

  const decisionForm = useForm({
    resolver: zodResolver(decisionFormSchema),
    defaultValues: { title: "", owner: "", status: "PENDING" },
  });

  const milestoneForm = useForm({
    resolver: zodResolver(milestoneFormSchema),
    defaultValues: { title: "", targetDate: "", status: "NOT_STARTED" },
  });

  const gateForm = useForm({
    resolver: zodResolver(gateFormSchema),
    defaultValues: { name: "", criteria: "", status: "NOT_MET" },
  });

  const feedbackForm = useForm({
    resolver: zodResolver(feedbackFormSchema),
    defaultValues: { npsScore: undefined, snippet: "" },
  });

  const createDeliverableMutation = useMutation({
    mutationFn: async (data: z.infer<typeof deliverableFormSchema>) => {
      const payload = {
        ...data,
        engagementId: Number(engagementId),
        dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : null,
      };
      return apiRequest(`/api/engagements/${engagementId}/deliverables`, { method: "POST", body: JSON.stringify(payload) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/engagements", engagementId, "deliverables"] });
      setDeliverableDialogOpen(false);
      deliverableForm.reset();
      toast({ title: "Deliverable added" });
    },
    onError: () => toast({ title: "Failed to add deliverable", variant: "destructive" }),
  });

  const createSessionMutation = useMutation({
    mutationFn: async (data: z.infer<typeof sessionFormSchema>) => {
      const payload = {
        ...data,
        engagementId: Number(engagementId),
        startTime: data.startTime ? new Date(data.startTime).toISOString() : null,
        endTime: data.endTime ? new Date(data.endTime).toISOString() : null,
      };
      return apiRequest(`/api/engagements/${engagementId}/sessions`, { method: "POST", body: JSON.stringify(payload) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/engagements", engagementId, "sessions"] });
      setSessionDialogOpen(false);
      sessionForm.reset();
      toast({ title: "Session added" });
    },
    onError: () => toast({ title: "Failed to add session", variant: "destructive" }),
  });

  const createActionMutation = useMutation({
    mutationFn: async (data: z.infer<typeof actionFormSchema>) => {
      const payload = {
        ...data,
        engagementId: Number(engagementId),
        dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : null,
      };
      return apiRequest(`/api/engagements/${engagementId}/action-items`, { method: "POST", body: JSON.stringify(payload) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/engagements", engagementId, "action-items"] });
      setActionDialogOpen(false);
      actionForm.reset();
      toast({ title: "Action item added" });
    },
    onError: () => toast({ title: "Failed to add action item", variant: "destructive" }),
  });

  const createRiskMutation = useMutation({
    mutationFn: async (data: z.infer<typeof riskFormSchema>) => {
      const payload = { ...data, engagementId: Number(engagementId) };
      return apiRequest(`/api/engagements/${engagementId}/risks`, { method: "POST", body: JSON.stringify(payload) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/engagements", engagementId, "risks"] });
      setRiskDialogOpen(false);
      riskForm.reset();
      toast({ title: "Risk added" });
    },
    onError: () => toast({ title: "Failed to add risk", variant: "destructive" }),
  });

  const createDecisionMutation = useMutation({
    mutationFn: async (data: z.infer<typeof decisionFormSchema>) => {
      const payload = { ...data, engagementId: Number(engagementId) };
      return apiRequest(`/api/engagements/${engagementId}/decisions`, { method: "POST", body: JSON.stringify(payload) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/engagements", engagementId, "decisions"] });
      setDecisionDialogOpen(false);
      decisionForm.reset();
      toast({ title: "Decision added" });
    },
    onError: () => toast({ title: "Failed to add decision", variant: "destructive" }),
  });

  const createMilestoneMutation = useMutation({
    mutationFn: async (data: z.infer<typeof milestoneFormSchema>) => {
      const payload = {
        ...data,
        engagementId: Number(engagementId),
        targetDate: data.targetDate ? new Date(data.targetDate).toISOString() : null,
      };
      return apiRequest(`/api/engagements/${engagementId}/milestones`, { method: "POST", body: JSON.stringify(payload) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/engagements", engagementId, "milestones"] });
      setMilestoneDialogOpen(false);
      milestoneForm.reset();
      toast({ title: "Milestone added" });
    },
    onError: () => toast({ title: "Failed to add milestone", variant: "destructive" }),
  });

  const createGateMutation = useMutation({
    mutationFn: async (data: z.infer<typeof gateFormSchema>) => {
      const payload = { ...data, engagementId: Number(engagementId) };
      return apiRequest(`/api/engagements/${engagementId}/gates`, { method: "POST", body: JSON.stringify(payload) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/engagements", engagementId, "gates"] });
      setGateDialogOpen(false);
      gateForm.reset();
      toast({ title: "Gate added" });
    },
    onError: () => toast({ title: "Failed to add gate", variant: "destructive" }),
  });

  const createFeedbackMutation = useMutation({
    mutationFn: async (data: z.infer<typeof feedbackFormSchema>) => {
      const payload = { ...data, engagementId: Number(engagementId), collectedAt: new Date().toISOString() };
      return apiRequest(`/api/engagements/${engagementId}/feedback`, { method: "POST", body: JSON.stringify(payload) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/engagements", engagementId, "feedback"] });
      setFeedbackDialogOpen(false);
      feedbackForm.reset();
      toast({ title: "Feedback recorded" });
    },
    onError: () => toast({ title: "Failed to record feedback", variant: "destructive" }),
  });

  if (isLoading) {
    return (
      <div className="flex-1 overflow-auto p-6">
        <Skeleton className="h-8 w-48 mb-6" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!engagement) {
    return (
      <div className="flex-1 overflow-auto p-6">
        <div className="flex flex-col items-center justify-center h-64 gap-4">
          <AlertTriangle className="h-12 w-12 text-muted-foreground" />
          <p className="text-muted-foreground">Engagement not found</p>
          <Link href="/engagements">
            <Button variant="outline">Back to Engagements</Button>
          </Link>
        </div>
      </div>
    );
  }

  const openActionItems = actionItems.filter((a) => a.status !== "DONE").length;
  const completedDeliverables = deliverables.filter((d) => d.status === "ACCEPTED").length;
  const feedbackWithNps = feedback.filter(f => f.npsScore !== null && f.npsScore !== undefined);
  const avgNps = feedbackWithNps.length > 0
    ? Math.round(feedbackWithNps.reduce((acc, f) => acc + (f.npsScore || 0), 0) / feedbackWithNps.length)
    : null;

  return (
    <div className="flex-1 overflow-auto p-6">
      <div className="mb-6">
        <Link href="/engagements">
          <Button variant="ghost" size="sm" className="mb-4" data-testid="button-back">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Engagements
          </Button>
        </Link>

        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <div className={`h-4 w-4 rounded-full ${getRagColor(engagement.rag)}`} />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold" data-testid="text-engagement-name">
                  {engagement.name}
                </h1>
                <Badge variant="outline" className="font-mono text-xs">
                  {engagement.code}
                </Badge>
              </div>
              {engagement.objective && (
                <p className="text-muted-foreground mt-1 max-w-2xl">{engagement.objective}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => recalculateHealthMutation.mutate()}
              disabled={recalculateHealthMutation.isPending}
              data-testid="button-recalculate-health"
            >
              <RefreshCcw className={`mr-1 h-4 w-4 ${recalculateHealthMutation.isPending ? "animate-spin" : ""}`} />
              {recalculateHealthMutation.isPending ? "Calculating..." : "Recalculate Health"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => generateWeeklyUpdateMutation.mutate()}
              disabled={generateWeeklyUpdateMutation.isPending}
              data-testid="button-generate-weekly-update"
            >
              <Wand2 className={`mr-1 h-4 w-4 ${generateWeeklyUpdateMutation.isPending ? "animate-pulse" : ""}`} />
              {generateWeeklyUpdateMutation.isPending ? "Generating..." : "Weekly Update"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => generateTrainerBriefMutation.mutate()}
              disabled={generateTrainerBriefMutation.isPending}
              data-testid="button-generate-trainer-brief"
            >
              <BookOpen className={`mr-1 h-4 w-4 ${generateTrainerBriefMutation.isPending ? "animate-pulse" : ""}`} />
              {generateTrainerBriefMutation.isPending ? "Generating..." : "Trainer Brief"}
            </Button>
            <Select
              value={engagement.status}
              onValueChange={(value) => updateStatusMutation.mutate(value)}
            >
              <SelectTrigger className="w-32" data-testid="select-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="PAUSED">Paused</SelectItem>
                <SelectItem value="CLOSED">Closed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
          {engagement.sponsorName && (
            <div className="flex items-center gap-1">
              <User className="h-4 w-4" />
              <span>{engagement.sponsorName}</span>
            </div>
          )}
          {engagement.sponsorEmail && (
            <div className="flex items-center gap-1">
              <Mail className="h-4 w-4" />
              <span>{engagement.sponsorEmail}</span>
            </div>
          )}
          {(engagement.startDate || engagement.endDate) && (
            <div className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              <span>
                {engagement.startDate && format(new Date(engagement.startDate), "MMM d, yyyy")}
                {engagement.startDate && engagement.endDate && " - "}
                {engagement.endDate && format(new Date(engagement.endDate), "MMM d, yyyy")}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sessions</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-sessions-count">
              {sessions.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open Actions</CardTitle>
            <ListChecks className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-actions-count">
              {openActionItems}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Deliverables</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-deliverables-count">
              {completedDeliverables}/{deliverables.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Risks</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-risks-count">
              {risks.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg NPS</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-nps-score">
              {avgNps !== null ? avgNps : "-"}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="mb-4 flex flex-wrap gap-1">
          <TabsTrigger value="overview" data-testid="tab-overview">
            <Activity className="mr-1 h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="deliverables" data-testid="tab-deliverables">
            <Package className="mr-1 h-4 w-4" />
            Deliverables
          </TabsTrigger>
          <TabsTrigger value="sessions" data-testid="tab-sessions">
            <Clock className="mr-1 h-4 w-4" />
            Sessions
          </TabsTrigger>
          <TabsTrigger value="actions" data-testid="tab-actions">
            <ListChecks className="mr-1 h-4 w-4" />
            Actions
          </TabsTrigger>
          <TabsTrigger value="risks" data-testid="tab-risks">
            <AlertTriangle className="mr-1 h-4 w-4" />
            Risks
          </TabsTrigger>
          <TabsTrigger value="decisions" data-testid="tab-decisions">
            <CheckCircle className="mr-1 h-4 w-4" />
            Decisions
          </TabsTrigger>
          <TabsTrigger value="milestones" data-testid="tab-milestones">
            <Target className="mr-1 h-4 w-4" />
            Milestones
          </TabsTrigger>
          <TabsTrigger value="gates" data-testid="tab-gates">
            <Flag className="mr-1 h-4 w-4" />
            Gates
          </TabsTrigger>
          <TabsTrigger value="feedback" data-testid="tab-feedback">
            <BarChart3 className="mr-1 h-4 w-4" />
            Feedback
          </TabsTrigger>
          <TabsTrigger value="snapshots" data-testid="tab-snapshots">
            <FileText className="mr-1 h-4 w-4" />
            Snapshots
          </TabsTrigger>
          <TabsTrigger value="comms" data-testid="tab-comms">
            <MessageSquare className="mr-1 h-4 w-4" />
            Comms
          </TabsTrigger>
          <TabsTrigger value="history" data-testid="tab-history">
            <History className="mr-1 h-4 w-4" />
            History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <Card>
            <CardHeader>
              <CardTitle>Engagement Overview</CardTitle>
              <CardDescription>Summary of the engagement status and key metrics</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div>
                  <h3 className="font-medium mb-2">Health Status</h3>
                  <div className="flex items-center gap-2">
                    <div className={`h-4 w-4 rounded-full ${getRagColor(engagement.rag)}`} />
                    <span className="font-medium">{engagement.rag}</span>
                  </div>
                  {engagement.healthReason && (
                    <p className="text-sm text-muted-foreground mt-1">{engagement.healthReason}</p>
                  )}
                </div>
                <div>
                  <h3 className="font-medium mb-2">Recent Activity</h3>
                  <p className="text-sm text-muted-foreground">
                    Last updated: {format(new Date(engagement.updatedAt), "PPp")}
                  </p>
                  {engagement.lastSweepAt && (
                    <p className="text-sm text-muted-foreground">
                      Last AI sweep: {format(new Date(engagement.lastSweepAt), "PPp")}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="deliverables">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Deliverables ({deliverables.length})</CardTitle>
                <CardDescription>Track engagement deliverables and their status</CardDescription>
              </div>
              <Dialog open={deliverableDialogOpen} onOpenChange={setDeliverableDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" data-testid="button-add-deliverable">
                    <Plus className="mr-1 h-4 w-4" /> Add
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <Form {...deliverableForm}>
                    <form onSubmit={deliverableForm.handleSubmit((data) => createDeliverableMutation.mutate(data))}>
                      <DialogHeader>
                        <DialogTitle>Add Deliverable</DialogTitle>
                        <DialogDescription>Track a new engagement deliverable</DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <FormField control={deliverableForm.control} name="deliverableName" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Name</FormLabel>
                            <FormControl><Input {...field} data-testid="input-deliverable-name" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={deliverableForm.control} name="owner" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Owner</FormLabel>
                            <FormControl><Input {...field} data-testid="input-deliverable-owner" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={deliverableForm.control} name="dueDate" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Due Date</FormLabel>
                            <FormControl><Input type="date" {...field} data-testid="input-deliverable-due" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={deliverableForm.control} name="status" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Status</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid="select-deliverable-status"><SelectValue /></SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="NOT_STARTED">Not Started</SelectItem>
                                <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                                <SelectItem value="UNDER_REVIEW">Under Review</SelectItem>
                                <SelectItem value="ACCEPTED">Accepted</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                      <DialogFooter>
                        <Button type="submit" disabled={createDeliverableMutation.isPending} data-testid="button-save-deliverable">
                          {createDeliverableMutation.isPending ? "Saving..." : "Save"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {deliverables.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No deliverables yet</p>
              ) : (
                <div className="space-y-3">
                  {deliverables.map((d) => (
                    <div key={d.id} className="flex items-center justify-between p-3 border rounded-md">
                      <div>
                        <p className="font-medium">{d.deliverableName}</p>
                        {d.owner && <p className="text-sm text-muted-foreground">Owner: {d.owner}</p>}
                      </div>
                      <Badge>{d.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sessions">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Sessions ({sessions.length})</CardTitle>
                <CardDescription>Training and consulting sessions</CardDescription>
              </div>
              <Dialog open={sessionDialogOpen} onOpenChange={setSessionDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" data-testid="button-add-session">
                    <Plus className="mr-1 h-4 w-4" /> Add
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <Form {...sessionForm}>
                    <form onSubmit={sessionForm.handleSubmit((data) => createSessionMutation.mutate(data))}>
                      <DialogHeader>
                        <DialogTitle>Add Session</DialogTitle>
                        <DialogDescription>Schedule a new session</DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <FormField control={sessionForm.control} name="title" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Title</FormLabel>
                            <FormControl><Input {...field} data-testid="input-session-title" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={sessionForm.control} name="facilitator" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Facilitator</FormLabel>
                            <FormControl><Input {...field} data-testid="input-session-facilitator" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <div className="grid grid-cols-2 gap-4">
                          <FormField control={sessionForm.control} name="startTime" render={({ field }) => (
                            <FormItem>
                              <FormLabel>Start</FormLabel>
                              <FormControl><Input type="datetime-local" {...field} data-testid="input-session-start" /></FormControl>
                              <FormMessage />
                            </FormItem>
                          )} />
                          <FormField control={sessionForm.control} name="endTime" render={({ field }) => (
                            <FormItem>
                              <FormLabel>End</FormLabel>
                              <FormControl><Input type="datetime-local" {...field} data-testid="input-session-end" /></FormControl>
                              <FormMessage />
                            </FormItem>
                          )} />
                        </div>
                        <FormField control={sessionForm.control} name="status" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Status</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid="select-session-status"><SelectValue /></SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                                <SelectItem value="COMPLETED">Completed</SelectItem>
                                <SelectItem value="CANCELLED">Cancelled</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                      <DialogFooter>
                        <Button type="submit" disabled={createSessionMutation.isPending} data-testid="button-save-session">
                          {createSessionMutation.isPending ? "Saving..." : "Save"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {sessions.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No sessions scheduled</p>
              ) : (
                <div className="space-y-3">
                  {sessions.map((s) => (
                    <div key={s.id} className="flex items-center justify-between p-3 border rounded-md">
                      <div>
                        <p className="font-medium">{s.title}</p>
                        {s.startTime && (
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(s.startTime), "PPp")}
                          </p>
                        )}
                      </div>
                      <Badge>{s.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="actions">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Action Items ({actionItems.length})</CardTitle>
                <CardDescription>Track action items and their completion</CardDescription>
              </div>
              <Dialog open={actionDialogOpen} onOpenChange={setActionDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" data-testid="button-add-action">
                    <Plus className="mr-1 h-4 w-4" /> Add
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <Form {...actionForm}>
                    <form onSubmit={actionForm.handleSubmit((data) => createActionMutation.mutate(data))}>
                      <DialogHeader>
                        <DialogTitle>Add Action Item</DialogTitle>
                        <DialogDescription>Create a new action item</DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <FormField control={actionForm.control} name="title" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Title</FormLabel>
                            <FormControl><Input {...field} data-testid="input-action-title" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={actionForm.control} name="ownerName" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Owner</FormLabel>
                            <FormControl><Input {...field} data-testid="input-action-owner" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={actionForm.control} name="dueDate" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Due Date</FormLabel>
                            <FormControl><Input type="date" {...field} data-testid="input-action-due" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={actionForm.control} name="priority" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Priority</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid="select-action-priority"><SelectValue /></SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="HIGH">High</SelectItem>
                                <SelectItem value="MEDIUM">Medium</SelectItem>
                                <SelectItem value="LOW">Low</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={actionForm.control} name="status" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Status</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid="select-action-status"><SelectValue /></SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="OPEN">Open</SelectItem>
                                <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                                <SelectItem value="BLOCKED">Blocked</SelectItem>
                                <SelectItem value="DONE">Done</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                      <DialogFooter>
                        <Button type="submit" disabled={createActionMutation.isPending} data-testid="button-save-action">
                          {createActionMutation.isPending ? "Saving..." : "Save"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {actionItems.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No action items</p>
              ) : (
                <div className="space-y-3">
                  {actionItems.map((a) => (
                    <div key={a.id} className="flex items-center justify-between p-3 border rounded-md">
                      <div>
                        <p className="font-medium">{a.title}</p>
                        {a.ownerName && <p className="text-sm text-muted-foreground">Owner: {a.ownerName}</p>}
                      </div>
                      <Badge variant={a.status === "DONE" ? "default" : a.status === "BLOCKED" ? "destructive" : "secondary"}>
                        {a.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="risks">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Risks ({risks.length})</CardTitle>
                <CardDescription>Identified engagement risks</CardDescription>
              </div>
              <Dialog open={riskDialogOpen} onOpenChange={setRiskDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" data-testid="button-add-risk">
                    <Plus className="mr-1 h-4 w-4" /> Add
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <Form {...riskForm}>
                    <form onSubmit={riskForm.handleSubmit((data) => createRiskMutation.mutate(data))}>
                      <DialogHeader>
                        <DialogTitle>Add Risk</DialogTitle>
                        <DialogDescription>Identify a new engagement risk</DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <FormField control={riskForm.control} name="description" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Description</FormLabel>
                            <FormControl><Textarea {...field} data-testid="input-risk-description" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={riskForm.control} name="owner" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Owner</FormLabel>
                            <FormControl><Input {...field} data-testid="input-risk-owner" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <div className="grid grid-cols-2 gap-4">
                          <FormField control={riskForm.control} name="likelihood" render={({ field }) => (
                            <FormItem>
                              <FormLabel>Likelihood (1-5)</FormLabel>
                              <FormControl>
                                <Input type="number" min={1} max={5} {...field} onChange={(e) => field.onChange(Number(e.target.value))} data-testid="input-risk-likelihood" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )} />
                          <FormField control={riskForm.control} name="impact" render={({ field }) => (
                            <FormItem>
                              <FormLabel>Impact (1-5)</FormLabel>
                              <FormControl>
                                <Input type="number" min={1} max={5} {...field} onChange={(e) => field.onChange(Number(e.target.value))} data-testid="input-risk-impact" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )} />
                        </div>
                        <FormField control={riskForm.control} name="rag" render={({ field }) => (
                          <FormItem>
                            <FormLabel>RAG Status</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid="select-risk-rag"><SelectValue /></SelectTrigger>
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
                      <DialogFooter>
                        <Button type="submit" disabled={createRiskMutation.isPending} data-testid="button-save-risk">
                          {createRiskMutation.isPending ? "Saving..." : "Save"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {risks.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No risks identified</p>
              ) : (
                <div className="space-y-3">
                  {risks.map((r) => (
                    <div key={r.id} className="flex items-center justify-between p-3 border rounded-md">
                      <div className="flex items-center gap-3">
                        <div className={`h-3 w-3 rounded-full ${getRagColor(r.rag)}`} />
                        <div>
                          <p className="font-medium">{r.code}: {r.description}</p>
                          {r.owner && <p className="text-sm text-muted-foreground">Owner: {r.owner}</p>}
                        </div>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        L:{r.likelihood} I:{r.impact}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="decisions">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Decisions ({decisions.length})</CardTitle>
                <CardDescription>Key decisions and their status</CardDescription>
              </div>
              <Dialog open={decisionDialogOpen} onOpenChange={setDecisionDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" data-testid="button-add-decision">
                    <Plus className="mr-1 h-4 w-4" /> Add
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <Form {...decisionForm}>
                    <form onSubmit={decisionForm.handleSubmit((data) => createDecisionMutation.mutate(data))}>
                      <DialogHeader>
                        <DialogTitle>Add Decision</DialogTitle>
                        <DialogDescription>Record a key decision</DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <FormField control={decisionForm.control} name="title" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Title</FormLabel>
                            <FormControl><Input {...field} data-testid="input-decision-title" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={decisionForm.control} name="owner" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Owner</FormLabel>
                            <FormControl><Input {...field} data-testid="input-decision-owner" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={decisionForm.control} name="status" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Status</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid="select-decision-status"><SelectValue /></SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="PENDING">Pending</SelectItem>
                                <SelectItem value="DECIDED">Decided</SelectItem>
                                <SelectItem value="DEFERRED">Deferred</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                      <DialogFooter>
                        <Button type="submit" disabled={createDecisionMutation.isPending} data-testid="button-save-decision">
                          {createDecisionMutation.isPending ? "Saving..." : "Save"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {decisions.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No decisions</p>
              ) : (
                <div className="space-y-3">
                  {decisions.map((d) => (
                    <div key={d.id} className="flex items-center justify-between p-3 border rounded-md">
                      <div>
                        <p className="font-medium">{d.title}</p>
                        {d.owner && <p className="text-sm text-muted-foreground">Owner: {d.owner}</p>}
                      </div>
                      <Badge variant={d.status === "DECIDED" ? "default" : "secondary"}>{d.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="milestones">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Milestones ({milestones.length})</CardTitle>
                <CardDescription>Key engagement milestones</CardDescription>
              </div>
              <Dialog open={milestoneDialogOpen} onOpenChange={setMilestoneDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" data-testid="button-add-milestone">
                    <Plus className="mr-1 h-4 w-4" /> Add
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <Form {...milestoneForm}>
                    <form onSubmit={milestoneForm.handleSubmit((data) => createMilestoneMutation.mutate(data))}>
                      <DialogHeader>
                        <DialogTitle>Add Milestone</DialogTitle>
                        <DialogDescription>Set a key milestone</DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <FormField control={milestoneForm.control} name="title" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Title</FormLabel>
                            <FormControl><Input {...field} data-testid="input-milestone-title" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={milestoneForm.control} name="targetDate" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Target Date</FormLabel>
                            <FormControl><Input type="date" {...field} data-testid="input-milestone-target" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={milestoneForm.control} name="status" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Status</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid="select-milestone-status"><SelectValue /></SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="NOT_STARTED">Not Started</SelectItem>
                                <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                                <SelectItem value="ACHIEVED">Achieved</SelectItem>
                                <SelectItem value="MISSED">Missed</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                      <DialogFooter>
                        <Button type="submit" disabled={createMilestoneMutation.isPending} data-testid="button-save-milestone">
                          {createMilestoneMutation.isPending ? "Saving..." : "Save"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {milestones.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No milestones</p>
              ) : (
                <div className="space-y-3">
                  {milestones.map((m) => (
                    <div key={m.id} className="flex items-center justify-between p-3 border rounded-md">
                      <div>
                        <p className="font-medium">{m.title}</p>
                        {m.targetDate && (
                          <p className="text-sm text-muted-foreground">
                            Target: {format(new Date(m.targetDate), "PPP")}
                          </p>
                        )}
                      </div>
                      <Badge>{m.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="gates">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Gates ({gates.length})</CardTitle>
                <CardDescription>Quality gates and checkpoints</CardDescription>
              </div>
              <Dialog open={gateDialogOpen} onOpenChange={setGateDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" data-testid="button-add-gate">
                    <Plus className="mr-1 h-4 w-4" /> Add
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <Form {...gateForm}>
                    <form onSubmit={gateForm.handleSubmit((data) => createGateMutation.mutate(data))}>
                      <DialogHeader>
                        <DialogTitle>Add Gate</DialogTitle>
                        <DialogDescription>Define a quality gate</DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <FormField control={gateForm.control} name="name" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Name</FormLabel>
                            <FormControl><Input {...field} data-testid="input-gate-name" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={gateForm.control} name="criteria" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Criteria</FormLabel>
                            <FormControl><Textarea {...field} data-testid="input-gate-criteria" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={gateForm.control} name="status" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Status</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid="select-gate-status"><SelectValue /></SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="NOT_MET">Not Met</SelectItem>
                                <SelectItem value="MET">Met</SelectItem>
                                <SelectItem value="BLOCKED">Blocked</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                      <DialogFooter>
                        <Button type="submit" disabled={createGateMutation.isPending} data-testid="button-save-gate">
                          {createGateMutation.isPending ? "Saving..." : "Save"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {gates.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No gates defined</p>
              ) : (
                <div className="space-y-3">
                  {gates.map((g) => (
                    <div key={g.id} className="flex items-center justify-between p-3 border rounded-md">
                      <div>
                        <p className="font-medium">{g.name}</p>
                        {g.criteria && <p className="text-sm text-muted-foreground">{g.criteria}</p>}
                      </div>
                      <Badge variant={g.status === "MET" ? "default" : g.status === "BLOCKED" ? "destructive" : "secondary"}>
                        {g.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="feedback">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Feedback & NPS ({feedback.length})</CardTitle>
                <CardDescription>Client feedback and satisfaction scores</CardDescription>
              </div>
              <Dialog open={feedbackDialogOpen} onOpenChange={setFeedbackDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" data-testid="button-add-feedback">
                    <Plus className="mr-1 h-4 w-4" /> Add
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <Form {...feedbackForm}>
                    <form onSubmit={feedbackForm.handleSubmit((data) => createFeedbackMutation.mutate(data))}>
                      <DialogHeader>
                        <DialogTitle>Record Feedback</DialogTitle>
                        <DialogDescription>Capture client feedback</DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <FormField control={feedbackForm.control} name="npsScore" render={({ field }) => (
                          <FormItem>
                            <FormLabel>NPS Score (0-10)</FormLabel>
                            <FormControl>
                              <Input type="number" min={0} max={10} {...field} onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)} data-testid="input-feedback-nps" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={feedbackForm.control} name="snippet" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Feedback Notes</FormLabel>
                            <FormControl><Textarea {...field} data-testid="input-feedback-snippet" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                      <DialogFooter>
                        <Button type="submit" disabled={createFeedbackMutation.isPending} data-testid="button-save-feedback">
                          {createFeedbackMutation.isPending ? "Saving..." : "Save"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {feedback.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No feedback collected</p>
              ) : (
                <div className="space-y-3">
                  {feedback.map((f) => (
                    <div key={f.id} className="flex items-center justify-between p-3 border rounded-md">
                      <div>
                        {f.snippet && <p className="font-medium">{f.snippet}</p>}
                        <p className="text-sm text-muted-foreground">
                          {format(new Date(f.collectedAt), "PPP")}
                        </p>
                      </div>
                      {f.npsScore !== null && (
                        <Badge variant={f.npsScore >= 8 ? "default" : f.npsScore >= 6 ? "secondary" : "destructive"}>
                          NPS: {f.npsScore}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="snapshots">
          <Card>
            <CardHeader>
              <CardTitle>Snapshots ({snapshots.length})</CardTitle>
              <CardDescription>Weekly status snapshots</CardDescription>
            </CardHeader>
            <CardContent>
              {snapshots.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No snapshots generated</p>
              ) : (
                <div className="space-y-3">
                  {snapshots.map((s) => (
                    <div key={s.id} className="flex items-center justify-between p-3 border rounded-md">
                      <div>
                        <p className="font-medium">
                          Week of {format(new Date(s.weekStartDate), "MMM d")} - {format(new Date(s.weekEndDate), "MMM d, yyyy")}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Generated by: {s.generatedBy}
                        </p>
                      </div>
                      <Badge variant="outline">{s.type}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="comms">
          <Card>
            <CardHeader>
              <CardTitle>Communications Log ({commsLog.length})</CardTitle>
              <CardDescription>Client communication history</CardDescription>
            </CardHeader>
            <CardContent>
              {commsLog.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No communications logged</p>
              ) : (
                <div className="space-y-3">
                  {commsLog.map((c) => (
                    <div key={c.id} className="flex items-center justify-between p-3 border rounded-md">
                      <div>
                        <p className="font-medium">{c.subject || "No subject"}</p>
                        <p className="text-sm text-muted-foreground">{c.summary}</p>
                        {c.sentAt && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {format(new Date(c.sentAt), "PPp")}
                          </p>
                        )}
                      </div>
                      <Badge variant="outline">{c.channel}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Agent Runs ({agentRuns.length})</CardTitle>
              <CardDescription>AI automation history</CardDescription>
            </CardHeader>
            <CardContent>
              {agentRuns.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No agent runs yet</p>
              ) : (
                <div className="space-y-3">
                  {agentRuns.map((r) => (
                    <div key={r.id} className="flex items-center justify-between p-3 border rounded-md">
                      <div className="flex items-center gap-3">
                        <Sparkles className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{r.runType}</p>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(r.startedAt), "PPp")}
                          </p>
                        </div>
                      </div>
                      <Badge variant={r.status === "SUCCESS" ? "default" : r.status === "PARTIAL" ? "secondary" : "destructive"}>
                        {r.status}
                      </Badge>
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
