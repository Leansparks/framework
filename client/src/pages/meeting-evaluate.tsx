import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  ArrowLeft,
  HelpCircle,
  Users,
  Zap,
  MessageSquare,
  Video,
  Clock,
  CheckCircle,
  XCircle,
  Loader2,
  ArrowRight,
  Lightbulb,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";

interface EvaluationResult {
  recommendation: "MEETING" | "ASYNC";
  confidence: number;
  reasoning: string;
  suggestedFormat?: string;
  alternativeApproach?: string;
}

export default function MeetingEvaluatePage() {
  const [, navigate] = useLocation();
  const [topic, setTopic] = useState("");
  const [purpose, setPurpose] = useState("");
  const [urgency, setUrgency] = useState<"LOW" | "MEDIUM" | "HIGH" | "CRITICAL">("MEDIUM");
  const [stakeholderCount, setStakeholderCount] = useState(3);
  const [complexityLevel, setComplexityLevel] = useState<"LOW" | "MEDIUM" | "HIGH">("MEDIUM");
  const [requiresRealTime, setRequiresRealTime] = useState(false);
  const [hasPredefinedOptions, setHasPredefinedOptions] = useState(false);
  const [result, setResult] = useState<EvaluationResult | null>(null);

  const evaluateMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/meetings/ai/evaluate-necessity", {
        topic,
        purpose,
        urgency,
        stakeholderCount,
        complexityLevel,
        requiresRealTimeCollaboration: requiresRealTime,
        hasPredefinedOptions,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setResult(data);
    },
  });

  const handleEvaluate = () => {
    if (!topic.trim() || !purpose.trim()) return;
    evaluateMutation.mutate();
  };

  const handleProceedToMeeting = () => {
    navigate(`/meetings/new?topic=${encodeURIComponent(topic)}&purpose=${encodeURIComponent(purpose)}`);
  };

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/meetings">
          <Button variant="ghost" size="icon" data-testid="btn-back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Quick Evaluation
          </h1>
          <p className="text-muted-foreground mt-1">
            Should this be a meeting or handled asynchronously?
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-primary" />
            Describe Your Need
          </CardTitle>
          <CardDescription>
            Our AI will evaluate whether a meeting is the best approach
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="topic">Topic / Subject</Label>
            <Input
              id="topic"
              placeholder="e.g., Review Q2 clinical trial results"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              data-testid="input-topic"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="purpose">Purpose / Goal</Label>
            <Textarea
              id="purpose"
              placeholder="What do you want to achieve? e.g., Get alignment on next steps for the trial based on preliminary results"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              rows={3}
              data-testid="input-purpose"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>Urgency Level</Label>
              <RadioGroup
                value={urgency}
                onValueChange={(v) => setUrgency(v as typeof urgency)}
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="LOW" id="urgency-low" />
                  <Label htmlFor="urgency-low" className="font-normal">
                    Low - Can wait a week
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="MEDIUM" id="urgency-medium" />
                  <Label htmlFor="urgency-medium" className="font-normal">
                    Medium - Within a few days
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="HIGH" id="urgency-high" />
                  <Label htmlFor="urgency-high" className="font-normal">
                    High - Needs attention today
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="CRITICAL" id="urgency-critical" />
                  <Label htmlFor="urgency-critical" className="font-normal">
                    Critical - Immediate action required
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label>Complexity Level</Label>
              <RadioGroup
                value={complexityLevel}
                onValueChange={(v) => setComplexityLevel(v as typeof complexityLevel)}
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="LOW" id="complexity-low" />
                  <Label htmlFor="complexity-low" className="font-normal">
                    Low - Straightforward decision
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="MEDIUM" id="complexity-medium" />
                  <Label htmlFor="complexity-medium" className="font-normal">
                    Medium - Some nuance involved
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="HIGH" id="complexity-high" />
                  <Label htmlFor="complexity-high" className="font-normal">
                    High - Complex trade-offs
                  </Label>
                </div>
              </RadioGroup>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Number of Stakeholders: {stakeholderCount}</Label>
              <Slider
                value={[stakeholderCount]}
                onValueChange={([v]) => setStakeholderCount(v)}
                min={1}
                max={15}
                step={1}
                className="w-full"
                data-testid="slider-stakeholders"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>1</span>
                <span>15+</span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="realtime" className="text-base">
                  Requires Real-time Collaboration
                </Label>
                <p className="text-sm text-muted-foreground">
                  Do you need live discussion, debate, or brainstorming?
                </p>
              </div>
              <Switch
                id="realtime"
                checked={requiresRealTime}
                onCheckedChange={setRequiresRealTime}
                data-testid="switch-realtime"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="predefined" className="text-base">
                  Has Predefined Options
                </Label>
                <p className="text-sm text-muted-foreground">
                  Are there clear options to choose between?
                </p>
              </div>
              <Switch
                id="predefined"
                checked={hasPredefinedOptions}
                onCheckedChange={setHasPredefinedOptions}
                data-testid="switch-predefined"
              />
            </div>
          </div>

          <Button
            onClick={handleEvaluate}
            disabled={!topic.trim() || !purpose.trim() || evaluateMutation.isPending}
            className="w-full"
            size="lg"
            data-testid="btn-evaluate"
          >
            {evaluateMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Evaluating...
              </>
            ) : (
              <>
                <Zap className="h-4 w-4 mr-2" />
                Evaluate with AI
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {result && (
        <Card
          className={
            result.recommendation === "MEETING"
              ? "border-blue-500 bg-blue-50/50 dark:bg-blue-950/20"
              : "border-green-500 bg-green-50/50 dark:bg-green-950/20"
          }
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {result.recommendation === "MEETING" ? (
                <>
                  <Video className="h-5 w-5 text-blue-600" />
                  <span>Meeting Recommended</span>
                </>
              ) : (
                <>
                  <MessageSquare className="h-5 w-5 text-green-600" />
                  <span>Async Approach Recommended</span>
                </>
              )}
            </CardTitle>
            <CardDescription>
              Confidence: {Math.round(result.confidence * 100)}%
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Reasoning</Label>
              <p className="text-sm text-muted-foreground">{result.reasoning}</p>
            </div>

            {result.recommendation === "MEETING" && result.suggestedFormat && (
              <div className="space-y-2">
                <Label className="text-sm font-medium flex items-center gap-2">
                  <Lightbulb className="h-4 w-4" />
                  Suggested Meeting Format
                </Label>
                <p className="text-sm text-muted-foreground">
                  {result.suggestedFormat}
                </p>
              </div>
            )}

            {result.recommendation === "ASYNC" && result.alternativeApproach && (
              <div className="space-y-2">
                <Label className="text-sm font-medium flex items-center gap-2">
                  <Lightbulb className="h-4 w-4" />
                  Alternative Approach
                </Label>
                <p className="text-sm text-muted-foreground">
                  {result.alternativeApproach}
                </p>
              </div>
            )}

            <div className="flex gap-3 pt-4">
              {result.recommendation === "MEETING" ? (
                <Button
                  onClick={handleProceedToMeeting}
                  className="flex-1"
                  data-testid="btn-proceed-meeting"
                >
                  <ArrowRight className="h-4 w-4 mr-2" />
                  Proceed to Create Meeting
                </Button>
              ) : (
                <>
                  <Button
                    variant="outline"
                    onClick={handleProceedToMeeting}
                    className="flex-1"
                    data-testid="btn-create-anyway"
                  >
                    Create Meeting Anyway
                  </Button>
                  <Button
                    onClick={() => navigate("/meetings")}
                    className="flex-1"
                    data-testid="btn-back-to-list"
                  >
                    Back to Meetings
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
