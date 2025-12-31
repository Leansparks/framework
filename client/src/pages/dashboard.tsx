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
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { RagBadge, StatusBadge } from "@/components/ui/rag-badge";
import { DataTable, type Column } from "@/components/ui/data-table";
import { useRequireAuth } from "@/lib/auth";
import { format, formatDistanceToNow } from "date-fns";
import type { Decision, Risk } from "@shared/schema";

export default function DashboardPage() {
  const { user } = useRequireAuth();
  const [, setLocation] = useLocation();

  const { data: stats, isLoading: statsLoading } = useQuery<{
    decisionsDueSoon: number;
    topRisksCount: number;
    redInitiatives: number;
    activeEvaluations: number;
  }>({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: decisionsDue, isLoading: decisionsLoading } = useQuery<Decision[]>({
    queryKey: ["/api/dashboard/decisions-due"],
  });

  const { data: topRisks, isLoading: risksLoading } = useQuery<Risk[]>({
    queryKey: ["/api/dashboard/top-risks"],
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
      header: "Decision Needed",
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

  if (statsLoading) {
    return (
      <div className="p-8 space-y-8">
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
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          Welcome back, {user?.fullName}. Here's your organization overview.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Decisions Due (14 days)"
          value={stats?.decisionsDueSoon || 0}
          icon={Clock}
          description="Pending decisions requiring action"
          onClick={() => setLocation("/decisions")}
        />
        <StatCard
          title="High Severity Risks"
          value={stats?.topRisksCount || 0}
          icon={AlertTriangle}
          description="Risks with severity >= 9"
        />
        <StatCard
          title="Red Initiatives"
          value={stats?.redInitiatives || 0}
          icon={TrendingUp}
          description="Initiatives with RED status"
          onClick={() => setLocation("/portfolios")}
        />
        <StatCard
          title="Active Evaluations"
          value={stats?.activeEvaluations || 0}
          icon={ClipboardCheck}
          description="Evaluations in progress"
          onClick={() => setLocation("/evaluations")}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Decisions Due Soon</CardTitle>
              <CardDescription>Pending decisions in the next 14 days</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setLocation("/decisions")}>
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
              <CardTitle className="text-lg">Top Risks by Severity</CardTitle>
              <CardDescription>Highest impact risks across portfolios</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setLocation("/risks")}>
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
            ) : topRisks && topRisks.length > 0 ? (
              <DataTable
                data={topRisks.slice(0, 5)}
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
    </div>
  );
}
