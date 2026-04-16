import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  ClipboardCheck,
  TrendingUp,
  ArrowRight,
  CalendarDays,
  Target,
  ShieldAlert,
  Gauge,
  FileText,
  Users,
  AlertCircle,
  Calendar,
  Eye,
  RefreshCw,
  GraduationCap,
  Package,
  ListChecks,
  BarChart3,
  Briefcase,
  Video,
  PlayCircle,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { RagBadge, StatusBadge } from "@/components/ui/rag-badge";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRequireAuth } from "@/lib/auth";
import { format, formatDistanceToNow } from "date-fns";
import type { Decision, Risk, Initiative, Evaluation, WeeklySnapshot, Engagement, Meeting } from "@shared/schema";

interface MeetingOSStats {
  totalMeetings: number;
  scheduledMeetings: number;
  completedThisWeek: number;
  pendingActionItems: number;
  pendingDecisions: number;
  upcomingMeetings: Meeting[];
  recentMeetings: Meeting[];
}

interface EngagementDashboardStats {
  totalEngagements: number;
  activeEngagements: number;
  redEngagements: number;
  amberEngagements: number;
  greenEngagements: number;
  overdueActions: number;
  upcomingSessions: number;
  deliverablesAtRisk: number;
  openDecisions: number;
}

interface Phase0Stats {
  portfolioReadinessIndex: number;
  initiativesAwaitingDecision: number;
  risksWithoutMitigation: number;
  phase0Progress: number;
  evaluationsAvgCompletion: number;
}

interface AdvisoryFocus {
  topRisks: Risk[];
  oldestOpenDecision: Decision | null;
  lowestReadinessInitiative: Initiative | null;
  highestDisagreementEvaluation: Evaluation | null;
}

function getReadinessColor(score: number): "default" | "destructive" | "secondary" | "outline" {
  if (score < 2.5) return "destructive";
  if (score <= 3.5) return "secondary";
  return "default";
}

function getReadinessLabel(score: number): string {
  if (score < 2.5) return "At Risk";
  if (score <= 3.5) return "Moderate";
  return "Ready";
}

export default function DashboardPage() {
  const { user } = useRequireAuth();
  const [, setLocation] = useLocation();
  const [dashboardView, setDashboardView] = useState<"portfolios" | "engagements">("portfolios");
  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";

  const { data: stats, isLoading: statsLoading } = useQuery<{
    decisionsDueSoon: number;
    topRisksCount: number;
    redInitiatives: number;
    activeEvaluations: number;
  }>({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: phase0Stats, isLoading: phase0Loading } = useQuery<Phase0Stats>({
    queryKey: ["/api/dashboard/phase0-stats"],
  });

  const { data: advisoryFocus, isLoading: focusLoading } = useQuery<AdvisoryFocus>({
    queryKey: ["/api/dashboard/advisory-focus"],
  });

  const { data: latestSnapshot, isLoading: snapshotLoading } = useQuery<WeeklySnapshot | null>({
    queryKey: ["/api/dashboard/latest-snapshot"],
  });

  const { data: engagements = [], isLoading: engagementsLoading } = useQuery<Engagement[]>({
    queryKey: ["/api/engagements"],
  });

  const { data: meetingStats, isLoading: meetingStatsLoading } = useQuery<MeetingOSStats>({
    queryKey: ["/api/dashboard/meeting-stats"],
  });

  const { data: engagementStats, isLoading: engagementStatsLoading } = useQuery<EngagementDashboardStats>({
    queryKey: ["/api/dashboard/engagement-stats"],
  });

  const activeEngagements = engagements.filter(e => e.status === "ACTIVE");
  const redEngagements = engagements.filter(e => e.rag === "RED");
  const amberEngagements = engagements.filter(e => e.rag === "AMBER");
  const greenEngagements = engagements.filter(e => e.rag === "GREEN");

  const { data: decisionsDue, isLoading: decisionsLoading } = useQuery<Decision[]>({
    queryKey: ["/api/dashboard/decisions-due"],
  });

  const { data: redlineRisks, isLoading: risksLoading } = useQuery<Risk[]>({
    queryKey: ["/api/dashboard/redline-risks"],
  });

  const decisionColumns: Column<Decision>[] = [
    {
      key: "code",
      header: "Code",
      cell: (row) => (
        <span className="font-mono text-xs text-muted-foreground">{row.code}</span>
      ),
    },
    {
      key: "decisionNeeded",
      header: "Decision Required",
      cell: (row) => (
        <span className="font-medium line-clamp-1">{row.decisionNeeded}</span>
      ),
    },
    {
      key: "decisionOwner",
      header: "Owner",
      cell: (row) => row.decisionOwner || "-",
    },
    {
      key: "dueDate",
      header: "Due Date",
      cell: (row) => row.dueDate ? (
        <div className="flex items-center gap-2">
          <CalendarDays className="h-3 w-3 text-muted-foreground" />
          <span className="text-sm">{format(new Date(row.dueDate), "dd MMM yyyy")}</span>
        </div>
      ) : "-",
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <StatusBadge status={row.status} />,
    },
  ];

  const riskColumns: Column<Risk>[] = [
    {
      key: "code",
      header: "Code",
      cell: (row) => (
        <span className="font-mono text-xs text-muted-foreground">{row.code}</span>
      ),
    },
    {
      key: "risk",
      header: "Risk Description",
      cell: (row) => (
        <span className="font-medium line-clamp-1">{row.risk}</span>
      ),
    },
    {
      key: "severity",
      header: "Severity",
      cell: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold">{row.likelihood * row.impact}</span>
          <span className="text-xs text-muted-foreground">
            (L{row.likelihood} x I{row.impact})
          </span>
          {row.isRedLine && (
            <Badge variant="destructive" className="text-xs">Red-Line</Badge>
          )}
        </div>
      ),
    },
    {
      key: "rag",
      header: "RAG",
      cell: (row) => <RagBadge status={row.rag} size="sm" />,
    },
    {
      key: "owner",
      header: "Owner",
      cell: (row) => row.owner || "-",
    },
  ];

  if (statsLoading || phase0Loading) {
    return (
      <div className="p-8 space-y-8">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-dashboard-title">Command Center</h1>
          <p className="text-muted-foreground mt-1" data-testid="text-dashboard-welcome">
            Welcome back, {user?.fullName}.
          </p>
        </div>
        <Tabs value={dashboardView} onValueChange={(v) => setDashboardView(v as "portfolios" | "engagements")} className="w-auto">
          <TabsList data-testid="tabs-dashboard-view">
            <TabsTrigger value="portfolios" data-testid="tab-portfolios">
              <Briefcase className="mr-1 h-4 w-4" />
              Portfolios
            </TabsTrigger>
            <TabsTrigger value="engagements" data-testid="tab-engagements">
              <GraduationCap className="mr-1 h-4 w-4" />
              Engagements
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {dashboardView === "engagements" ? (
        <div className="space-y-8">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Active Engagements"
              value={engagementStats?.activeEngagements || activeEngagements.length}
              icon={GraduationCap}
              description="Currently active client engagements"
              onClick={() => setLocation("/engagements")}
              data-testid="stat-active-engagements"
            />
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <StatCard
                    title="Red Engagements"
                    value={engagementStats?.redEngagements || redEngagements.length}
                    icon={AlertTriangle}
                    description="Engagements requiring immediate attention"
                    onClick={() => setLocation("/engagements")}
                    data-testid="stat-red-engagements"
                  />
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>Engagements with critical issues</p>
              </TooltipContent>
            </Tooltip>
            <StatCard
              title="Overdue Actions"
              value={engagementStats?.overdueActions || 0}
              icon={Clock}
              description="Action items past their due date"
              onClick={() => setLocation("/engagements")}
              data-testid="stat-overdue-actions"
            />
            <StatCard
              title="Open Decisions"
              value={engagementStats?.openDecisions || 0}
              icon={Target}
              description="Decisions awaiting resolution"
              onClick={() => setLocation("/engagements")}
              data-testid="stat-open-decisions"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Upcoming Sessions"
              value={engagementStats?.upcomingSessions || 0}
              icon={Calendar}
              description="Scheduled training/workshop sessions"
              onClick={() => setLocation("/engagements")}
              data-testid="stat-upcoming-sessions"
            />
            <StatCard
              title="Deliverables At Risk"
              value={engagementStats?.deliverablesAtRisk || 0}
              icon={Package}
              description="Deliverables past due or at risk"
              onClick={() => setLocation("/engagements")}
              data-testid="stat-deliverables-at-risk"
            />
            <StatCard
              title="Amber Engagements"
              value={engagementStats?.amberEngagements || amberEngagements.length}
              icon={AlertCircle}
              description="Engagements with some concerns"
              onClick={() => setLocation("/engagements")}
              data-testid="stat-amber-engagements"
            />
            <StatCard
              title="Green Engagements"
              value={engagementStats?.greenEngagements || greenEngagements.length}
              icon={CheckCircle2}
              description="Engagements on track"
              onClick={() => setLocation("/engagements")}
              data-testid="stat-green-engagements"
            />
          </div>

          <Card data-testid="card-meeting-os-stats">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Video className="h-5 w-5 text-primary" />
                Meeting OS
              </CardTitle>
              <CardDescription>Meeting management and tracking</CardDescription>
            </CardHeader>
            <CardContent>
              {meetingStatsLoading ? (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-20" />
                  ))}
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                  <div 
                    className="p-4 border rounded-md cursor-pointer hover-elevate"
                    onClick={() => setLocation("/meetings")}
                    data-testid="meeting-stat-scheduled"
                  >
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <Calendar className="h-4 w-4" />
                      <span className="text-sm">Scheduled</span>
                    </div>
                    <p className="text-2xl font-bold">{meetingStats?.scheduledMeetings || 0}</p>
                  </div>
                  <div 
                    className="p-4 border rounded-md cursor-pointer hover-elevate"
                    onClick={() => setLocation("/meetings")}
                    data-testid="meeting-stat-completed"
                  >
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <CheckCircle2 className="h-4 w-4" />
                      <span className="text-sm">Completed This Week</span>
                    </div>
                    <p className="text-2xl font-bold">{meetingStats?.completedThisWeek || 0}</p>
                  </div>
                  <div 
                    className="p-4 border rounded-md cursor-pointer hover-elevate"
                    onClick={() => setLocation("/meetings")}
                    data-testid="meeting-stat-pending-actions"
                  >
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <ListChecks className="h-4 w-4" />
                      <span className="text-sm">Pending Actions</span>
                    </div>
                    <p className="text-2xl font-bold">{meetingStats?.pendingActionItems || 0}</p>
                  </div>
                  <div 
                    className="p-4 border rounded-md cursor-pointer hover-elevate"
                    onClick={() => setLocation("/meetings")}
                    data-testid="meeting-stat-pending-decisions"
                  >
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <Target className="h-4 w-4" />
                      <span className="text-sm">Pending Decisions</span>
                    </div>
                    <p className="text-2xl font-bold">{meetingStats?.pendingDecisions || 0}</p>
                  </div>
                  <div 
                    className="p-4 border rounded-md cursor-pointer hover-elevate"
                    onClick={() => setLocation("/meetings")}
                    data-testid="meeting-stat-total"
                  >
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <Video className="h-4 w-4" />
                      <span className="text-sm">Total Meetings</span>
                    </div>
                    <p className="text-2xl font-bold">{meetingStats?.totalMeetings || 0}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <PlayCircle className="h-5 w-5 text-primary" />
                    Upcoming Meetings
                  </CardTitle>
                  <CardDescription>Next scheduled meetings</CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setLocation("/meetings")} data-testid="button-view-all-meetings">
                  View all
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent>
                {meetingStatsLoading ? (
                  <div className="space-y-2">
                    {[...Array(3)].map((_, i) => (
                      <Skeleton key={i} className="h-12" />
                    ))}
                  </div>
                ) : meetingStats?.upcomingMeetings?.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <Calendar className="h-12 w-12 text-muted-foreground mb-3" />
                    <p className="text-muted-foreground">No upcoming meetings scheduled</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {meetingStats?.upcomingMeetings?.slice(0, 5).map((meeting) => (
                      <div
                        key={meeting.id}
                        className="flex items-center justify-between p-3 border rounded-md cursor-pointer hover-elevate"
                        onClick={() => setLocation(`/meetings/${meeting.id}`)}
                        data-testid={`meeting-upcoming-${meeting.id}`}
                      >
                        <div className="flex items-center gap-3">
                          <Video className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <p className="font-medium line-clamp-1">{meeting.topic}</p>
                            {meeting.scheduledAt && (
                              <p className="text-sm text-muted-foreground">
                                {format(new Date(meeting.scheduledAt), "MMM d, yyyy 'at' h:mm a")}
                              </p>
                            )}
                          </div>
                        </div>
                        <Badge variant="outline">{meeting.meetingType.replace(/_/g, ' ')}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-destructive" />
                  Engagements Needing Attention
                </CardTitle>
                <CardDescription>Red and Amber engagements that require follow-up</CardDescription>
              </CardHeader>
              <CardContent>
                {[...redEngagements, ...amberEngagements].length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">All engagements are on track</p>
                ) : (
                  <div className="space-y-3">
                    {[...redEngagements, ...amberEngagements].slice(0, 5).map((e) => (
                      <div
                        key={e.id}
                        className="flex items-center justify-between p-3 border rounded-md cursor-pointer hover-elevate"
                        onClick={() => setLocation(`/engagements/${e.id}`)}
                        data-testid={`engagement-attention-${e.id}`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`h-3 w-3 rounded-full ${e.rag === "RED" ? "bg-red-500" : "bg-amber-500"}`} />
                          <div>
                            <p className="font-medium">{e.name}</p>
                            {e.healthReason && (
                              <p className="text-sm text-muted-foreground line-clamp-1">{e.healthReason}</p>
                            )}
                          </div>
                        </div>
                        <Badge variant="outline">{e.code}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                  Recent Meetings
                </CardTitle>
                <CardDescription>Recently completed meetings</CardDescription>
              </CardHeader>
              <CardContent>
                {meetingStatsLoading ? (
                  <div className="space-y-2">
                    {[...Array(3)].map((_, i) => (
                      <Skeleton key={i} className="h-12" />
                    ))}
                  </div>
                ) : meetingStats?.recentMeetings?.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <Video className="h-12 w-12 text-muted-foreground mb-3" />
                    <p className="text-muted-foreground">No recent meetings</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {meetingStats?.recentMeetings?.slice(0, 5).map((meeting) => (
                      <div
                        key={meeting.id}
                        className="flex items-center justify-between p-3 border rounded-md cursor-pointer hover-elevate"
                        onClick={() => setLocation(`/meetings/${meeting.id}`)}
                        data-testid={`meeting-recent-${meeting.id}`}
                      >
                        <div className="flex items-center gap-3">
                          <Video className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <p className="font-medium line-clamp-1">{meeting.topic}</p>
                            {meeting.endedAt && (
                              <p className="text-sm text-muted-foreground">
                                Completed {formatDistanceToNow(new Date(meeting.endedAt), { addSuffix: true })}
                              </p>
                            )}
                          </div>
                        </div>
                        <Badge variant="secondary">{meeting.meetingType.replace(/_/g, ' ')}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <GraduationCap className="h-5 w-5 text-primary" />
                  Recent Engagements
                </CardTitle>
                <CardDescription>Most recently updated engagements</CardDescription>
              </CardHeader>
              <CardContent>
                {engagements.length === 0 ? (
                  <div className="text-center py-4">
                    <p className="text-muted-foreground">No engagements yet</p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() => setLocation("/engagements")}
                    >
                      Create Engagement
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {[...engagements]
                      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
                      .slice(0, 5)
                      .map((e) => (
                        <div
                          key={e.id}
                          className="flex items-center justify-between p-3 border rounded-md cursor-pointer hover-elevate"
                          onClick={() => setLocation(`/engagements/${e.id}`)}
                          data-testid={`engagement-recent-${e.id}`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`h-3 w-3 rounded-full ${
                              e.rag === "GREEN" ? "bg-green-500" : e.rag === "AMBER" ? "bg-amber-500" : "bg-red-500"
                            }`} />
                            <div>
                              <p className="font-medium">{e.name}</p>
                              <p className="text-sm text-muted-foreground">
                                Updated {formatDistanceToNow(new Date(e.updatedAt), { addSuffix: true })}
                              </p>
                            </div>
                          </div>
                          <Badge variant={e.status === "ACTIVE" ? "default" : "secondary"}>{e.status}</Badge>
                        </div>
                      ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Executive Decisions Required"
          value={stats?.decisionsDueSoon || 0}
          icon={Clock}
          description="Decisions requiring leadership input in the next 14 days"
          onClick={() => setLocation("/decisions")}
        />
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <StatCard
                title="Red-Line Risks"
                value={stats?.topRisksCount || 0}
                icon={AlertTriangle}
                description="Risks where likelihood x impact >= 9 OR flagged as red-line"
              />
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>High severity risks that require immediate attention</p>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <StatCard
                title="Red Initiatives"
                value={stats?.redInitiatives || 0}
                icon={TrendingUp}
                description="Initiatives with RED status"
                onClick={() => setLocation("/portfolios")}
              />
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>Initiatives blocked by risk, dependency, or missing decision</p>
          </TooltipContent>
        </Tooltip>
        <StatCard
          title="Evaluations in Progress"
          value={`${stats?.activeEvaluations || 0}`}
          icon={ClipboardCheck}
          description={`Avg completion: ${phase0Stats?.evaluationsAvgCompletion || 0}%`}
          onClick={() => setLocation("/evaluations")}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card 
          className="overflow-visible cursor-pointer hover-elevate active-elevate-2"
          onClick={() => setLocation("/portfolios")}
          data-testid="card-portfolio-readiness"
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Portfolio Readiness Index
            </CardTitle>
            <div className="rounded-md bg-primary/10 p-2">
              <Gauge className="h-4 w-4 text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <span className="text-3xl font-bold tracking-tight">
                {phase0Stats?.portfolioReadinessIndex?.toFixed(1) || "0.0"}
              </span>
              <Badge variant={getReadinessColor(phase0Stats?.portfolioReadinessIndex || 0)}>
                {getReadinessLabel(phase0Stats?.portfolioReadinessIndex || 0)}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Average readiness score (1-5) across initiatives
            </p>
          </CardContent>
        </Card>

        <Card 
          className="overflow-visible cursor-pointer hover-elevate active-elevate-2"
          onClick={() => setLocation("/portfolios")}
          data-testid="card-initiatives-awaiting"
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Initiatives Awaiting Decision
            </CardTitle>
            <div className="rounded-md bg-primary/10 p-2">
              <Target className="h-4 w-4 text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tracking-tight">
              {phase0Stats?.initiativesAwaitingDecision || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Initiatives pending executive review
            </p>
          </CardContent>
        </Card>

        <Card 
          className="overflow-visible"
          data-testid="card-risks-no-mitigation"
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Risks Without Mitigation
            </CardTitle>
            <div className="rounded-md bg-primary/10 p-2">
              <ShieldAlert className="h-4 w-4 text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tracking-tight">
              {phase0Stats?.risksWithoutMitigation || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Governance gaps requiring attention
            </p>
          </CardContent>
        </Card>

        <Card 
          className="overflow-visible"
          data-testid="card-phase0-progress"
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Phase 0 Progress
            </CardTitle>
            <div className="rounded-md bg-primary/10 p-2">
              <TrendingUp className="h-4 w-4 text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-3xl font-bold tracking-tight">
                {phase0Stats?.phase0Progress || 0}%
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Based on evaluations, risks, decisions, and snapshots
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" data-testid="card-advisory-focus">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-amber-500" />
              This Week's Advisory Focus
            </CardTitle>
            <CardDescription>Auto-populated insights requiring attention</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {focusLoading ? (
              <div className="space-y-3">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-16" />
                ))}
              </div>
            ) : (
              <>
                {advisoryFocus?.topRisks && advisoryFocus.topRisks.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Top Risks by Severity</h4>
                    <div className="space-y-2">
                      {advisoryFocus.topRisks.map((risk) => (
                        <div key={risk.id} className="flex items-center justify-between gap-4 p-3 rounded-md bg-muted/50" data-testid={`focus-risk-${risk.id}`}>
                          <div className="flex-1 min-w-0">
                            <span className="font-mono text-xs text-muted-foreground mr-2">{risk.code}</span>
                            <span className="text-sm font-medium line-clamp-1">{risk.risk}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">
                              Severity: {risk.likelihood * risk.impact}
                            </Badge>
                            <RagBadge status={risk.rag} size="sm" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {advisoryFocus?.oldestOpenDecision && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Oldest Open Decision</h4>
                    <div className="flex items-center justify-between gap-4 p-3 rounded-md bg-muted/50" data-testid="focus-oldest-decision">
                      <div className="flex-1 min-w-0">
                        <span className="font-mono text-xs text-muted-foreground mr-2">
                          {advisoryFocus.oldestOpenDecision.code}
                        </span>
                        <span className="text-sm font-medium line-clamp-1">
                          {advisoryFocus.oldestOpenDecision.decisionNeeded}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        {formatDistanceToNow(new Date(advisoryFocus.oldestOpenDecision.createdAt), { addSuffix: true })}
                      </div>
                    </div>
                  </div>
                )}

                {advisoryFocus?.lowestReadinessInitiative && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Initiative with Lowest Readiness</h4>
                    <div className="flex items-center justify-between gap-4 p-3 rounded-md bg-muted/50" data-testid="focus-lowest-readiness">
                      <div className="flex-1 min-w-0">
                        <span className="font-mono text-xs text-muted-foreground mr-2">
                          {advisoryFocus.lowestReadinessInitiative.code}
                        </span>
                        <span className="text-sm font-medium line-clamp-1">
                          {advisoryFocus.lowestReadinessInitiative.title}
                        </span>
                      </div>
                      <Badge variant="outline">
                        Readiness: {advisoryFocus.lowestReadinessInitiative.readiness}/5
                      </Badge>
                    </div>
                  </div>
                )}

                {advisoryFocus?.highestDisagreementEvaluation && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">Evaluation with Reviewer Disagreement</h4>
                    <div className="flex items-center justify-between gap-4 p-3 rounded-md bg-muted/50" data-testid="focus-disagreement-eval">
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-medium line-clamp-1">
                          {advisoryFocus.highestDisagreementEvaluation.title}
                        </span>
                        {advisoryFocus.highestDisagreementEvaluation.disagreementSummary && (
                          <p className="text-xs text-muted-foreground line-clamp-1 mt-1">
                            {advisoryFocus.highestDisagreementEvaluation.disagreementSummary}
                          </p>
                        )}
                      </div>
                      <Badge variant="secondary">
                        <Users className="h-3 w-3 mr-1" />
                        Disagreement
                      </Badge>
                    </div>
                  </div>
                )}

                {!advisoryFocus?.topRisks?.length && 
                 !advisoryFocus?.oldestOpenDecision && 
                 !advisoryFocus?.lowestReadinessInitiative && 
                 !advisoryFocus?.highestDisagreementEvaluation && (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <CheckCircle2 className="h-12 w-12 text-emerald-500 mb-3" />
                    <p className="text-muted-foreground">No immediate items requiring attention</p>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-latest-snapshot">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Latest Weekly Snapshot
            </CardTitle>
            <CardDescription>Audit trail and weekly status</CardDescription>
          </CardHeader>
          <CardContent>
            {snapshotLoading ? (
              <Skeleton className="h-32" />
            ) : latestSnapshot ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    <span>
                      {format(new Date(latestSnapshot.weekStart), "dd MMM")} - {format(new Date(latestSnapshot.weekEnd), "dd MMM yyyy")}
                    </span>
                  </div>
                  {latestSnapshot.headline && (
                    <h4 className="font-medium">{latestSnapshot.headline}</h4>
                  )}
                  {latestSnapshot.summary && (
                    <p className="text-sm text-muted-foreground line-clamp-3">
                      {latestSnapshot.summary}
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="w-full"
                    onClick={() => setLocation(`/portfolios/${latestSnapshot.portfolioId}`)}
                    data-testid="button-view-snapshot"
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    View in Portfolio
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center space-y-4">
                <FileText className="h-12 w-12 text-muted-foreground/50" />
                <p className="text-muted-foreground">No snapshots created yet</p>
                {isAdmin && (
                  <Button 
                    variant="default" 
                    size="sm"
                    onClick={() => setLocation("/portfolios")}
                    data-testid="button-create-first-snapshot"
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Go to Portfolios
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Executive Decisions Required</CardTitle>
              <CardDescription>Decisions requiring leadership input in the next 14 days</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setLocation("/decisions")} data-testid="button-view-all-decisions">
              View all
              <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            {decisionsLoading ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-12" />
                ))}
              </div>
            ) : decisionsDue && decisionsDue.length > 0 ? (
              <DataTable
                data={decisionsDue.slice(0, 5)}
                columns={decisionColumns}
                emptyMessage="No decisions due soon"
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <CheckCircle2 className="h-12 w-12 text-emerald-500 mb-3" />
                <p className="text-muted-foreground">No pending decisions due soon</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Red-Line Risks</CardTitle>
              <CardDescription>Highest severity risks across portfolios</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setLocation("/risks")} data-testid="button-view-all-risks">
              View all
              <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            {risksLoading ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-12" />
                ))}
              </div>
            ) : redlineRisks && redlineRisks.length > 0 ? (
              <DataTable
                data={redlineRisks.slice(0, 5)}
                columns={riskColumns}
                emptyMessage="No high severity risks"
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <CheckCircle2 className="h-12 w-12 text-emerald-500 mb-3" />
                <p className="text-muted-foreground">No high severity risks identified</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
        </>
      )}
    </div>
  );
}
