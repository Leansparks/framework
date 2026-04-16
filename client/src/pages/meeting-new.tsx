import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation, useSearch } from "wouter";
import { Link } from "wouter";
import {
  ArrowLeft,
  Save,
  Loader2,
  Calendar,
  Clock,
  Users,
  FileText,
  Target,
  CheckCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";

const meetingTypes = [
  { value: "DECISION_GATE", label: "Decision Gate", description: "Formal go/no-go decision point" },
  { value: "EVALUATION_REVIEW", label: "Evaluation Review", description: "Review and score options" },
  { value: "RISK_REVIEW", label: "Risk Review", description: "Assess and prioritize risks" },
  { value: "INITIATIVE_KICKOFF", label: "Initiative Kickoff", description: "Launch new initiative" },
  { value: "INITIATIVE_STATUS", label: "Initiative Status", description: "Progress update meeting" },
  { value: "STAKEHOLDER_ALIGNMENT", label: "Stakeholder Alignment", description: "Build consensus" },
  { value: "WORKING_SESSION", label: "Working Session", description: "Collaborative work" },
  { value: "EXECUTIVE_BRIEFING", label: "Executive Briefing", description: "Leadership update" },
  { value: "AD_HOC", label: "Ad Hoc", description: "Unscheduled discussion" },
];

interface Portfolio {
  id: string;
  name: string;
}

interface Initiative {
  id: string;
  title: string;
  portfolioId: string;
}

export default function MeetingNewPage() {
  const [, navigate] = useLocation();
  const searchParams = new URLSearchParams(useSearch());
  const { toast } = useToast();

  const [title, setTitle] = useState("");
  const [meetingType, setMeetingType] = useState<string>("AD_HOC");
  const [purpose, setPurpose] = useState(searchParams.get("purpose") || "");
  const [successCriteria, setSuccessCriteria] = useState("");
  const [duration, setDuration] = useState(60);
  const [portfolioId, setPortfolioId] = useState<string>("");
  const [initiativeId, setInitiativeId] = useState<string>("");

  useEffect(() => {
    const topicParam = searchParams.get("topic");
    if (topicParam) {
      setTitle(topicParam);
    }
  }, [searchParams]);

  const { data: portfolios = [] } = useQuery<Portfolio[]>({
    queryKey: ["/api/portfolios"],
  });

  const { data: initiatives = [] } = useQuery<Initiative[]>({
    queryKey: ["/api/initiatives"],
  });

  const filteredInitiatives = portfolioId
    ? initiatives.filter((i) => i.portfolioId === portfolioId)
    : initiatives;

  const createMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/meetings", {
        topic: title,
        title,
        meetingType,
        purpose,
        successCriteria: successCriteria || null,
        duration,
        portfolioId: portfolioId || null,
        initiativeId: initiativeId || null,
        status: "DRAFT",
      });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/meetings"] });
      toast({
        title: "Meeting created",
        description: "Your meeting has been created as a draft",
      });
      navigate(`/meetings/${data.id}`);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create meeting",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !purpose.trim()) return;
    createMutation.mutate();
  };

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/meetings">
          <Button variant="ghost" size="icon" data-testid="btn-back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">New Meeting</h1>
          <p className="text-muted-foreground mt-1">
            Create a structured meeting with clear purpose
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Meeting Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Meeting Title *</Label>
              <Input
                id="title"
                placeholder="e.g., Q2 Clinical Trial Results Review"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                data-testid="input-title"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="type">Meeting Type *</Label>
              <Select value={meetingType} onValueChange={setMeetingType}>
                <SelectTrigger data-testid="select-meeting-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {meetingTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      <div>
                        <span className="font-medium">{type.label}</span>
                        <span className="text-muted-foreground ml-2 text-sm">
                          - {type.description}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="purpose">Purpose / Objective *</Label>
              <Textarea
                id="purpose"
                placeholder="What should this meeting accomplish?"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                rows={3}
                required
                data-testid="input-purpose"
              />
              <p className="text-xs text-muted-foreground">
                A clear purpose is required. This helps participants prepare and
                keeps the meeting focused.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="successCriteria">Success Criteria</Label>
              <Textarea
                id="successCriteria"
                placeholder="How will we know this meeting was successful?"
                value={successCriteria}
                onChange={(e) => setSuccessCriteria(e.target.value)}
                rows={2}
                data-testid="input-success-criteria"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              Duration & Scheduling
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="duration">Duration (minutes)</Label>
              <Select
                value={duration.toString()}
                onValueChange={(v) => setDuration(parseInt(v))}
              >
                <SelectTrigger data-testid="select-duration">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="15">15 minutes</SelectItem>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="45">45 minutes</SelectItem>
                  <SelectItem value="60">1 hour</SelectItem>
                  <SelectItem value="90">1.5 hours</SelectItem>
                  <SelectItem value="120">2 hours</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-primary" />
              Link to Portfolio/Initiative
            </CardTitle>
            <CardDescription>
              Optionally link this meeting to a portfolio or initiative
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="portfolio">Portfolio</Label>
                <Select value={portfolioId || "none"} onValueChange={(v) => {
                  const newPortfolioId = v === "none" ? "" : v;
                  setPortfolioId(newPortfolioId);
                  setInitiativeId("");
                }}>
                  <SelectTrigger data-testid="select-portfolio">
                    <SelectValue placeholder="Select portfolio..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {portfolios.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="initiative">Initiative</Label>
                <Select
                  value={initiativeId || "none"}
                  onValueChange={(v) => setInitiativeId(v === "none" ? "" : v)}
                >
                  <SelectTrigger data-testid="select-initiative">
                    <SelectValue placeholder={filteredInitiatives.length === 0 ? (portfolioId ? "No initiatives in this portfolio" : "Select portfolio first") : "Select initiative..."} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {filteredInitiatives.map((i) => (
                      <SelectItem key={i.id} value={i.id}>
                        {i.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Link href="/meetings">
            <Button variant="outline" type="button" data-testid="btn-cancel">
              Cancel
            </Button>
          </Link>
          <Button
            type="submit"
            disabled={!title.trim() || !purpose.trim() || createMutation.isPending}
            data-testid="btn-create"
          >
            {createMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Create Meeting
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
