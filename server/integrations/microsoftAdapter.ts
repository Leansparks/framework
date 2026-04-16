import { BaseAdapter } from "./baseAdapter";
import type {
  IntegrationProvider,
  AuthTokens,
  CalendarAdapter,
  EmailAdapter,
  CalendarEvent,
  EmailMessage,
} from "./types";

export class MicrosoftAdapter extends BaseAdapter implements CalendarAdapter, EmailAdapter {
  provider: IntegrationProvider = "MICROSOFT";
  private tenantId: string;

  private static readonly DEFAULT_SCOPES = [
    "offline_access",
    "User.Read",
    "Calendars.ReadWrite",
    "Mail.Send",
    "Mail.ReadWrite",
  ];

  constructor(config: {
    clientId: string;
    clientSecret: string;
    tenantId?: string;
    redirectUri: string;
    scopes?: string[];
  }) {
    super({
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      redirectUri: config.redirectUri,
      scopes: config.scopes || MicrosoftAdapter.DEFAULT_SCOPES,
    });
    this.tenantId = config.tenantId || "common";
  }

  getAuthorizationUrl(state?: string): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      response_type: "code",
      redirect_uri: this.redirectUri,
      scope: this.scopes.join(" "),
      response_mode: "query",
      ...(state && { state }),
    });

    return `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/authorize?${params.toString()}`;
  }

  async authenticate(authCode: string): Promise<AuthTokens> {
    const tokenUrl = `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`;

    const response = await fetch(tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code: authCode,
        redirect_uri: this.redirectUri,
        grant_type: "authorization_code",
        scope: this.scopes.join(" "),
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Microsoft authentication failed: ${error}`);
    }

    const data = await response.json();
    return this.parseTokenResponse(data);
  }

  async refreshTokens(refreshToken: string): Promise<AuthTokens> {
    const tokenUrl = `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`;

    const response = await fetch(tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
        scope: this.scopes.join(" "),
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Microsoft token refresh failed: ${error}`);
    }

    const data = await response.json();
    return this.parseTokenResponse(data);
  }

  async revokeAccess(accessToken: string): Promise<void> {
    console.log("Microsoft does not support programmatic token revocation");
  }

  async testConnection(accessToken: string): Promise<boolean> {
    try {
      const response = await fetch("https://graph.microsoft.com/v1.0/me", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  async createEvent(accessToken: string, event: CalendarEvent): Promise<CalendarEvent> {
    const graphEvent = this.toGraphEvent(event);

    const response = await fetch("https://graph.microsoft.com/v1.0/me/events", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(graphEvent),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to create calendar event: ${error}`);
    }

    const data = await response.json();
    return this.fromGraphEvent(data);
  }

  async updateEvent(accessToken: string, eventId: string, event: Partial<CalendarEvent>): Promise<CalendarEvent> {
    const graphEvent = this.toGraphEvent(event as CalendarEvent);

    const response = await fetch(`https://graph.microsoft.com/v1.0/me/events/${eventId}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(graphEvent),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to update calendar event: ${error}`);
    }

    const data = await response.json();
    return this.fromGraphEvent(data);
  }

  async deleteEvent(accessToken: string, eventId: string): Promise<void> {
    const response = await fetch(`https://graph.microsoft.com/v1.0/me/events/${eventId}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to delete calendar event: ${error}`);
    }
  }

  async getEvent(accessToken: string, eventId: string): Promise<CalendarEvent | null> {
    const response = await fetch(`https://graph.microsoft.com/v1.0/me/events/${eventId}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get calendar event: ${error}`);
    }

    const data = await response.json();
    return this.fromGraphEvent(data);
  }

  async listEvents(accessToken: string, startDate: Date, endDate: Date): Promise<CalendarEvent[]> {
    const params = new URLSearchParams({
      $filter: `start/dateTime ge '${startDate.toISOString()}' and end/dateTime le '${endDate.toISOString()}'`,
      $orderby: "start/dateTime",
      $top: "100",
    });

    const response = await fetch(
      `https://graph.microsoft.com/v1.0/me/events?${params.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to list calendar events: ${error}`);
    }

    const data = await response.json();
    return (data.value || []).map((e: any) => this.fromGraphEvent(e));
  }

  async sendEmail(accessToken: string, message: EmailMessage): Promise<{ messageId: string }> {
    const graphMessage = {
      message: {
        subject: message.subject,
        body: {
          contentType: message.isHtml ? "HTML" : "Text",
          content: message.body,
        },
        toRecipients: message.to.map((email) => ({
          emailAddress: { address: email },
        })),
        ccRecipients: (message.cc || []).map((email) => ({
          emailAddress: { address: email },
        })),
        bccRecipients: (message.bcc || []).map((email) => ({
          emailAddress: { address: email },
        })),
      },
      saveToSentItems: true,
    };

    const response = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(graphMessage),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to send email: ${error}`);
    }

    return { messageId: `ms-${Date.now()}` };
  }

  private toGraphEvent(event: CalendarEvent): any {
    return {
      subject: event.title,
      body: {
        contentType: "HTML",
        content: event.description || "",
      },
      start: {
        dateTime: event.startTime.toISOString(),
        timeZone: "UTC",
      },
      end: {
        dateTime: event.endTime.toISOString(),
        timeZone: "UTC",
      },
      attendees: event.attendees.map((a) => ({
        emailAddress: {
          address: a.email,
          name: a.name,
        },
        type: "required",
      })),
      location: event.location ? { displayName: event.location } : undefined,
      isOnlineMeeting: true,
      onlineMeetingProvider: "teamsForBusiness",
    };
  }

  private fromGraphEvent(data: any): CalendarEvent {
    return {
      id: data.id,
      externalId: data.id,
      title: data.subject,
      description: data.body?.content,
      startTime: new Date(data.start?.dateTime),
      endTime: new Date(data.end?.dateTime),
      attendees: (data.attendees || []).map((a: any) => ({
        email: a.emailAddress?.address,
        name: a.emailAddress?.name,
        responseStatus: this.mapResponseStatus(a.status?.response),
      })),
      location: data.location?.displayName,
      meetingLink: data.onlineMeeting?.joinUrl,
    };
  }

  private mapResponseStatus(status: string): "accepted" | "declined" | "tentative" | "needsAction" {
    switch (status) {
      case "accepted":
        return "accepted";
      case "declined":
        return "declined";
      case "tentativelyAccepted":
        return "tentative";
      default:
        return "needsAction";
    }
  }
}
