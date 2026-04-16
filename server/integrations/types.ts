export type IntegrationProvider = "MICROSOFT" | "GOOGLE" | "SLACK" | "OTTER";

export interface IntegrationScope {
  calendar: boolean;
  email: boolean;
  messaging: boolean;
  transcription: boolean;
}

export interface ConnectorConfig {
  provider: IntegrationProvider;
  clientId?: string;
  clientSecret?: string;
  tenantId?: string;
  redirectUri?: string;
  scopes: string[];
}

export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: Date;
  tokenType: string;
}

export interface CalendarEvent {
  id?: string;
  externalId?: string;
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  attendees: Array<{
    email: string;
    name?: string;
    responseStatus?: "accepted" | "declined" | "tentative" | "needsAction";
  }>;
  location?: string;
  meetingLink?: string;
  recurrence?: string;
}

export interface EmailMessage {
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  isHtml?: boolean;
  attachments?: Array<{
    filename: string;
    content: Buffer;
    contentType: string;
  }>;
}

export interface SlackMessage {
  channel: string;
  text: string;
  blocks?: any[];
  threadTs?: string;
}

export interface TranscriptData {
  externalId: string;
  title: string;
  content: string;
  duration: number;
  speakers?: Array<{ name: string; speakerId: string }>;
  segments?: Array<{
    speakerId: string;
    text: string;
    startTime: number;
    endTime: number;
  }>;
}

export interface IntegrationAdapter {
  provider: IntegrationProvider;
  
  authenticate(authCode: string): Promise<AuthTokens>;
  refreshTokens(refreshToken: string): Promise<AuthTokens>;
  revokeAccess(accessToken: string): Promise<void>;
  
  testConnection(accessToken: string): Promise<boolean>;
  getScopes(): string[];
}

export interface CalendarAdapter extends IntegrationAdapter {
  createEvent(accessToken: string, event: CalendarEvent): Promise<CalendarEvent>;
  updateEvent(accessToken: string, eventId: string, event: Partial<CalendarEvent>): Promise<CalendarEvent>;
  deleteEvent(accessToken: string, eventId: string): Promise<void>;
  getEvent(accessToken: string, eventId: string): Promise<CalendarEvent | null>;
  listEvents(accessToken: string, startDate: Date, endDate: Date): Promise<CalendarEvent[]>;
}

export interface EmailAdapter extends IntegrationAdapter {
  sendEmail(accessToken: string, message: EmailMessage): Promise<{ messageId: string }>;
}

export interface MessagingAdapter extends IntegrationAdapter {
  sendMessage(accessToken: string, message: SlackMessage): Promise<{ messageTs: string }>;
  listChannels(accessToken: string): Promise<Array<{ id: string; name: string }>>;
}

export interface TranscriptionAdapter extends IntegrationAdapter {
  getTranscript(accessToken: string, transcriptId: string): Promise<TranscriptData>;
  listTranscripts(accessToken: string, limit?: number): Promise<Array<{ id: string; title: string; date: Date }>>;
}
