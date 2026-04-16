import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Plus, Search, GraduationCap, Calendar, User, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { insertEngagementSchema } from "@shared/schema";
import type { Engagement } from "@shared/schema";
import { format } from "date-fns";

const createEngagementSchema = insertEngagementSchema.pick({
  name: true,
  objective: true,
  sponsorName: true,
  sponsorEmail: true,
  startDate: true,
  endDate: true,
  status: true,
}).extend({
  name: z.string().min(1, "Name is required"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

type CreateEngagementForm = z.infer<typeof createEngagementSchema>;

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

export default function EngagementsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { toast } = useToast();

  const { data: engagements = [], isLoading } = useQuery<Engagement[]>({
    queryKey: ["/api/engagements"],
  });

  const form = useForm<CreateEngagementForm>({
    resolver: zodResolver(createEngagementSchema),
    defaultValues: {
      name: "",
      objective: "",
      sponsorName: "",
      sponsorEmail: "",
      startDate: "",
      endDate: "",
      status: "ACTIVE",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: CreateEngagementForm) => {
      const payload = {
        ...data,
        startDate: data.startDate ? new Date(data.startDate).toISOString() : null,
        endDate: data.endDate ? new Date(data.endDate).toISOString() : null,
        sponsorEmail: data.sponsorEmail || null,
      };
      return apiRequest("/api/engagements", { method: "POST", body: JSON.stringify(payload) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/engagements"] });
      setIsDialogOpen(false);
      form.reset();
      toast({ title: "Engagement created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create engagement", variant: "destructive" });
    },
  });

  const filteredEngagements = engagements.filter(
    (e) =>
      e.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.sponsorName?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeCount = engagements.filter((e) => e.status === "ACTIVE").length;
  const pausedCount = engagements.filter((e) => e.status === "PAUSED").length;
  const closedCount = engagements.filter((e) => e.status === "CLOSED").length;

  return (
    <div className="flex-1 overflow-auto p-6">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Engagements</h1>
          <p className="text-muted-foreground">
            Manage engagements
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-new-engagement">
              <Plus className="mr-2 h-4 w-4" />
              New Engagement
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <Form {...form}>
              <form onSubmit={form.handleSubmit((data) => createMutation.mutate(data))}>
                <DialogHeader>
                  <DialogTitle>Create New Engagement</DialogTitle>
                  <DialogDescription>
                    Create a new client engagement for training or consulting services.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Engagement Name</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., Acme Corp AI Training Program"
                            data-testid="input-engagement-name"
                            {...field}
                          />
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
                          <Textarea
                            placeholder="Describe the engagement objectives..."
                            data-testid="input-engagement-objective"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="sponsorName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Sponsor Name</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Client sponsor"
                              data-testid="input-sponsor-name"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="sponsorEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Sponsor Email</FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              placeholder="sponsor@company.com"
                              data-testid="input-sponsor-email"
                              {...field}
                            />
                          </FormControl>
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
                            <Input type="date" data-testid="input-start-date" {...field} />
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
                            <Input type="date" data-testid="input-end-date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Status</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-status">
                              <SelectValue placeholder="Select status" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="ACTIVE">Active</SelectItem>
                            <SelectItem value="PAUSED">Paused</SelectItem>
                            <SelectItem value="CLOSED">Closed</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsDialogOpen(false)}
                    data-testid="button-cancel"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={createMutation.isPending}
                    data-testid="button-create-engagement"
                  >
                    {createMutation.isPending ? "Creating..." : "Create Engagement"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Engagements</CardTitle>
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-count">
              {engagements.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <div className="h-3 w-3 rounded-full bg-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-active-count">
              {activeCount}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Paused</CardTitle>
            <div className="h-3 w-3 rounded-full bg-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-paused-count">
              {pausedCount}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Closed</CardTitle>
            <div className="h-3 w-3 rounded-full bg-gray-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-closed-count">
              {closedCount}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>All Engagements</CardTitle>
          <div className="relative w-64">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search engagements..."
              className="pl-8"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              data-testid="input-search"
            />
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex h-32 items-center justify-center">
              <p className="text-muted-foreground">Loading engagements...</p>
            </div>
          ) : filteredEngagements.length === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center gap-2">
              <GraduationCap className="h-8 w-8 text-muted-foreground" />
              <p className="text-muted-foreground">
                {searchQuery ? "No engagements match your search" : "No engagements yet"}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Sponsor</TableHead>
                  <TableHead>Timeframe</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>RAG</TableHead>
                  <TableHead>Last Updated</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEngagements.map((engagement) => (
                  <TableRow
                    key={engagement.id}
                    className="cursor-pointer hover-elevate"
                    data-testid={`row-engagement-${engagement.id}`}
                  >
                    <TableCell className="font-mono text-sm">{engagement.code}</TableCell>
                    <TableCell className="font-medium">{engagement.name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <User className="h-3 w-3 text-muted-foreground" />
                        <span>{engagement.sponsorName || "-"}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <Calendar className="h-3 w-3 text-muted-foreground" />
                        {engagement.startDate && engagement.endDate ? (
                          <span>
                            {format(new Date(engagement.startDate), "MMM d")} -{" "}
                            {format(new Date(engagement.endDate), "MMM d, yyyy")}
                          </span>
                        ) : engagement.startDate ? (
                          <span>From {format(new Date(engagement.startDate), "MMM d, yyyy")}</span>
                        ) : (
                          <span className="text-muted-foreground">Not set</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusBadgeVariant(engagement.status)}>
                        {engagement.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div
                        className={`h-3 w-3 rounded-full ${getRagColor(engagement.rag)}`}
                        title={engagement.rag}
                      />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(new Date(engagement.updatedAt), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell>
                      <Link href={`/engagements/${engagement.id}`}>
                        <Button variant="ghost" size="icon" data-testid="button-view-engagement">
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
