import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface RagBadgeProps {
  status: "RED" | "AMBER" | "GREEN";
  showLabel?: boolean;
  size?: "sm" | "default";
  className?: string;
}

export function RagBadge({ status, showLabel = true, size = "default", className }: RagBadgeProps) {
  const colors = {
    RED: "bg-red-500 dark:bg-red-600",
    AMBER: "bg-amber-500 dark:bg-amber-600",
    GREEN: "bg-emerald-500 dark:bg-emerald-600",
  };

  const labels = {
    RED: "Red",
    AMBER: "Amber",
    GREEN: "Green",
  };

  const dotSize = size === "sm" ? "h-2 w-2" : "h-2.5 w-2.5";

  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 font-normal",
        size === "sm" && "text-xs px-2 py-0.5",
        className
      )}
      data-testid={`rag-badge-${status.toLowerCase()}`}
    >
      <span className={cn("rounded-full", dotSize, colors[status])} />
      {showLabel && <span>{labels[status]}</span>}
    </Badge>
  );
}

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    NOT_STARTED: { label: "Not Started", variant: "secondary" },
    IN_PROGRESS: { label: "In Progress", variant: "default" },
    ON_HOLD: { label: "On Hold", variant: "outline" },
    COMPLETED: { label: "Completed", variant: "secondary" },
    CANCELLED: { label: "Cancelled", variant: "destructive" },
    PENDING: { label: "Pending", variant: "outline" },
    APPROVED: { label: "Approved", variant: "secondary" },
    REJECTED: { label: "Rejected", variant: "destructive" },
    DEFERRED: { label: "Deferred", variant: "outline" },
    DRAFT: { label: "Draft", variant: "secondary" },
    SCORING: { label: "Scoring", variant: "default" },
    UNVALIDATED: { label: "Unvalidated", variant: "outline" },
    VALIDATED: { label: "Validated", variant: "secondary" },
    INVALIDATED: { label: "Invalidated", variant: "destructive" },
    HIGH: { label: "High", variant: "destructive" },
    MEDIUM: { label: "Medium", variant: "outline" },
    LOW: { label: "Low", variant: "secondary" },
  };

  const config = statusConfig[status] || { label: status, variant: "outline" as const };

  return (
    <Badge variant={config.variant} className={className} data-testid={`status-badge-${status.toLowerCase()}`}>
      {config.label}
    </Badge>
  );
}

interface PriorityBadgeProps {
  priority: number;
  className?: string;
}

export function PriorityBadge({ priority, className }: PriorityBadgeProps) {
  const priorityConfig: Record<number, { label: string; color: string }> = {
    1: { label: "P1 - Critical", color: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" },
    2: { label: "P2 - High", color: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200" },
    3: { label: "P3 - Medium", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200" },
    4: { label: "P4 - Low", color: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
    5: { label: "P5 - Minimal", color: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200" },
  };

  const config = priorityConfig[priority] || priorityConfig[3];

  return (
    <Badge className={cn("border-0", config.color, className)} data-testid={`priority-badge-${priority}`}>
      {config.label}
    </Badge>
  );
}

interface ReadinessBadgeProps {
  readiness: number;
  className?: string;
}

export function ReadinessBadge({ readiness, className }: ReadinessBadgeProps) {
  const readinessConfig: Record<number, { label: string; color: string }> = {
    1: { label: "1 - Not Ready", color: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" },
    2: { label: "2 - Early Stage", color: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200" },
    3: { label: "3 - Developing", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200" },
    4: { label: "4 - Advanced", color: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
    5: { label: "5 - Ready", color: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
  };

  const config = readinessConfig[readiness] || readinessConfig[1];

  return (
    <Badge className={cn("border-0", config.color, className)} data-testid={`readiness-badge-${readiness}`}>
      {config.label}
    </Badge>
  );
}
