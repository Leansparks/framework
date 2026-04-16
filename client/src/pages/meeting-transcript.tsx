import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import {
  ArrowLeft,
  FileText,
  Zap,
  Loader2,
  CheckCircle,
  ListTodo,
  ParkingCircle,
  Save,
  Upload,
  Mic,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";

interface ExtractedContent {
  decisions: Array<{
    title: string;
    description?: string;
    rationale?: string;
    outcome?: string;
    decidedBy?: string;
  }>;
  actionItems: Array<{
    description: string;
    assignee?: string;
    dueDate?: string;
    priority?: string;
  }>;
  parkingLotItems: Array<{
    topic: string;
    raisedBy?: string;
    notes?: string;
  }>;
  summary?: string;
  keyPoints?: string[];
}

interface Meeting {
  id: string;
  title: string;
  meetingType: string;
  purpose: string;
  status: string;
}

export default function MeetingTranscriptPage() {
  const params = useParams<{ id: string }>();
  const { toast } = useToast();
  const [transcriptText, setTranscriptText] = useState("");
  const [extractedContent, setExtractedContent] = useState<ExtractedContent | null>(null);

  const { data: meeting, isLoading: loadingMeeting } = useQuery<Meeting>({
    queryKey: ["/api/meetings", params.id],
    queryFn: async () => {
      const response = await fetch(`/api/meetings/${params.id}`);
      if (!response.ok) throw new Error("Failed to fetch meeting");
      return response.json();
    },
    enabled: !!params.id,
  });

  const extractMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest(
        "POST",
        `/api/meetings/${params.id}/ai/extract-from-transcript`,
        { transcriptText }
      );
      return response.json();
    },
    onSuccess: (data) => {
      setExtractedContent(data);
      toast({ title: "Content extracted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to extract content", variant: "destructive" });
    },
  });

  const saveDecisionsMutation = useMutation({
    mutationFn: async () => {
      if (!extractedContent) return;
      const promises = extractedContent.decisions.map((d) =>
        apiRequest("POST", `/api/meetings/${params.id}/decisions`, {
          decisionText: d.title,
          context: d.rationale || d.description || null,
          accountableOwner: d.decidedBy || null,
          status: d.outcome === "APPROVED" ? "APPROVED" : d.outcome === "REJECTED" ? "REJECTED" : d.outcome === "DEFERRED" ? "DEFERRED" : "PENDING",
          isAiExtracted: true,
        })
      );
      await Promise.all(promises);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/meetings", params.id] });
      toast({ title: "Decisions saved" });
    },
  });

  const saveActionItemsMutation = useMutation({
    mutationFn: async () => {
      if (!extractedContent) return;
      const promises = extractedContent.actionItems.map((a) =>
        apiRequest("POST", `/api/meetings/${params.id}/action-items`, {
          description: a.description,
          owner: a.assignee || null,
          dueDate: a.dueDate ? new Date(a.dueDate).toISOString() : null,
          status: "PENDING",
          isAiExtracted: true,
        })
      );
      await Promise.all(promises);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/meetings", params.id] });
      toast({ title: "Action items saved" });
    },
  });

  const saveParkingLotMutation = useMutation({
    mutationFn: async () => {
      if (!extractedContent) return;
      const promises = extractedContent.parkingLotItems.map((p) =>
        apiRequest("POST", `/api/meetings/${params.id}/parking-lot`, {
          topic: p.topic,
          raisedBy: p.raisedBy || null,
          status: "OPEN",
        })
      );
      await Promise.all(promises);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/meetings", params.id] });
      toast({ title: "Parking lot items saved" });
    },
  });

  const saveTranscriptMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/meetings/${params.id}/transcripts`, {
        source: "MANUAL",
        rawText: transcriptText,
        status: "PROCESSED",
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/meetings", params.id] });
      toast({ title: "Transcript saved" });
    },
  });

  if (loadingMeeting) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!meeting) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-xl font-medium">Meeting not found</h2>
        <Link href="/meetings">
          <Button className="mt-4">Back to Meetings</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/meetings/${params.id}`}>
          <Button variant="ghost" size="icon" data-testid="btn-back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Transcript & Notes
          </h1>
          <p className="text-muted-foreground mt-1">{meeting.title}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Meeting Notes / Transcript
            </CardTitle>
            <CardDescription>
              Paste meeting notes, transcript from Otter, or type directly
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              value={transcriptText}
              onChange={(e) => setTranscriptText(e.target.value)}
              placeholder="Paste your meeting transcript or notes here...&#10;&#10;The AI will extract decisions, action items, and parking lot topics."
              rows={20}
              className="font-mono text-sm"
              data-testid="textarea-transcript"
            />
            <div className="flex gap-2">
              <Button
                onClick={() => saveTranscriptMutation.mutate()}
                variant="outline"
                disabled={!transcriptText.trim() || saveTranscriptMutation.isPending}
                data-testid="btn-save-transcript"
              >
                {saveTranscriptMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Save Transcript
              </Button>
              <Button
                onClick={() => extractMutation.mutate()}
                disabled={!transcriptText.trim() || extractMutation.isPending}
                data-testid="btn-extract"
              >
                {extractMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Zap className="h-4 w-4 mr-2" />
                )}
                Extract with AI
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-primary" />
              AI Extracted Content
            </CardTitle>
            <CardDescription>
              Review and save extracted decisions, actions, and parking lot items
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!extractedContent ? (
              <div className="text-center py-12">
                <Mic className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  Paste your transcript and click "Extract with AI"
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  The AI will identify decisions, action items, and parking lot topics
                </p>
              </div>
            ) : (
              <Tabs defaultValue="decisions">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="decisions" data-testid="tab-extracted-decisions">
                    Decisions ({extractedContent.decisions.length})
                  </TabsTrigger>
                  <TabsTrigger value="actions" data-testid="tab-extracted-actions">
                    Actions ({extractedContent.actionItems.length})
                  </TabsTrigger>
                  <TabsTrigger value="parking" data-testid="tab-extracted-parking">
                    Parking ({extractedContent.parkingLotItems.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="decisions" className="mt-4 space-y-4">
                  {extractedContent.decisions.length === 0 ? (
                    <p className="text-muted-foreground text-center py-4">
                      No decisions found in transcript
                    </p>
                  ) : (
                    <>
                      <div className="space-y-2 max-h-80 overflow-y-auto">
                        {extractedContent.decisions.map((d, i) => (
                          <div
                            key={i}
                            className="p-3 rounded-md border bg-card"
                            data-testid={`extracted-decision-${i}`}
                          >
                            <p className="font-medium">{d.title}</p>
                            {(d.rationale || d.description) && (
                              <p className="text-sm text-muted-foreground mt-1">
                                {d.rationale || d.description}
                              </p>
                            )}
                            <div className="flex gap-2 mt-2">
                              {d.decidedBy && (
                                <Badge variant="outline">
                                  Decided by: {d.decidedBy}
                                </Badge>
                              )}
                              {d.outcome && (
                                <Badge variant="secondary">
                                  {d.outcome}
                                </Badge>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                      <Button
                        onClick={() => saveDecisionsMutation.mutate()}
                        disabled={saveDecisionsMutation.isPending}
                        className="w-full"
                        data-testid="btn-save-decisions"
                      >
                        {saveDecisionsMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <CheckCircle className="h-4 w-4 mr-2" />
                        )}
                        Save All Decisions
                      </Button>
                    </>
                  )}
                </TabsContent>

                <TabsContent value="actions" className="mt-4 space-y-4">
                  {extractedContent.actionItems.length === 0 ? (
                    <p className="text-muted-foreground text-center py-4">
                      No action items found in transcript
                    </p>
                  ) : (
                    <>
                      <div className="space-y-2 max-h-80 overflow-y-auto">
                        {extractedContent.actionItems.map((a, i) => (
                          <div
                            key={i}
                            className="p-3 rounded-md border bg-card"
                            data-testid={`extracted-action-${i}`}
                          >
                            <p className="font-medium">{a.description}</p>
                            <div className="flex gap-2 mt-2">
                              {a.assignee && (
                                <Badge variant="outline">Assignee: {a.assignee}</Badge>
                              )}
                              {a.dueDate && (
                                <Badge variant="secondary">Due: {a.dueDate}</Badge>
                              )}
                              {a.priority && (
                                <Badge variant="outline">{a.priority}</Badge>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                      <Button
                        onClick={() => saveActionItemsMutation.mutate()}
                        disabled={saveActionItemsMutation.isPending}
                        className="w-full"
                        data-testid="btn-save-actions"
                      >
                        {saveActionItemsMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <ListTodo className="h-4 w-4 mr-2" />
                        )}
                        Save All Action Items
                      </Button>
                    </>
                  )}
                </TabsContent>

                <TabsContent value="parking" className="mt-4 space-y-4">
                  {extractedContent.parkingLotItems.length === 0 ? (
                    <p className="text-muted-foreground text-center py-4">
                      No parking lot items found in transcript
                    </p>
                  ) : (
                    <>
                      <div className="space-y-2 max-h-80 overflow-y-auto">
                        {extractedContent.parkingLotItems.map((p, i) => (
                          <div
                            key={i}
                            className="p-3 rounded-md border bg-card"
                            data-testid={`extracted-parking-${i}`}
                          >
                            <p className="font-medium">{p.topic}</p>
                            {p.raisedBy && (
                              <Badge variant="outline" className="mt-2">
                                Raised by: {p.raisedBy}
                              </Badge>
                            )}
                          </div>
                        ))}
                      </div>
                      <Button
                        onClick={() => saveParkingLotMutation.mutate()}
                        disabled={saveParkingLotMutation.isPending}
                        className="w-full"
                        data-testid="btn-save-parking"
                      >
                        {saveParkingLotMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <ParkingCircle className="h-4 w-4 mr-2" />
                        )}
                        Save All Parking Lot Items
                      </Button>
                    </>
                  )}
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
