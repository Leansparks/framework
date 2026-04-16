export * from "./types";
export * from "./baseAdapter";
export * from "./microsoftAdapter";

import { storage } from "../storage";
import { MicrosoftAdapter } from "./microsoftAdapter";
import type { IntegrationProvider, IntegrationAdapter, CalendarAdapter, EmailAdapter } from "./types";

type AdapterType = IntegrationAdapter | CalendarAdapter | EmailAdapter;

export async function getAdapterForProvider(provider: IntegrationProvider): Promise<AdapterType | null> {
  const connector = await storage.getConnectorByProvider(provider);
  
  if (!connector || connector.status !== "CONNECTED") {
    return null;
  }

  switch (provider) {
    case "MICROSOFT":
      return new MicrosoftAdapter({
        clientId: process.env.MICROSOFT_CLIENT_ID || "",
        clientSecret: process.env.MICROSOFT_CLIENT_SECRET || "",
        tenantId: process.env.MICROSOFT_TENANT_ID,
        redirectUri: `${process.env.REPLIT_DEV_DOMAIN || "http://localhost:5000"}/api/integrations/microsoft/callback`,
      });
    case "GOOGLE":
      console.log("Google adapter not yet implemented");
      return null;
    case "SLACK":
      console.log("Slack adapter not yet implemented");
      return null;
    case "OTTER":
      console.log("Otter adapter not yet implemented");
      return null;
    default:
      return null;
  }
}

export async function initializeConnector(
  provider: IntegrationProvider,
  userId: string
): Promise<{ authUrl: string; connectorId: string }> {
  let connector = await storage.getConnectorByProvider(provider);
  
  if (!connector) {
    connector = await storage.createConnector({
      provider,
      status: "DISCONNECTED",
      scopes: { calendar: true, email: true, messaging: false, transcription: false },
      lastSyncAt: null,
      tokenEncrypted: null,
      refreshTokenEncrypted: null,
      tokenExpiresAt: null,
      connectedBy: null,
    });
  }

  let authUrl = "";
  
  switch (provider) {
    case "MICROSOFT": {
      const adapter = new MicrosoftAdapter({
        clientId: process.env.MICROSOFT_CLIENT_ID || "",
        clientSecret: process.env.MICROSOFT_CLIENT_SECRET || "",
        tenantId: process.env.MICROSOFT_TENANT_ID,
        redirectUri: `${process.env.REPLIT_DEV_DOMAIN || "http://localhost:5000"}/api/integrations/microsoft/callback`,
      });
      authUrl = adapter.getAuthorizationUrl(connector.id);
      break;
    }
    default:
      throw new Error(`Provider ${provider} not yet supported`);
  }

  return { authUrl, connectorId: connector.id };
}

export async function completeOAuthFlow(
  provider: IntegrationProvider,
  connectorId: string,
  authCode: string,
  userId: string
): Promise<void> {
  const adapter = getAdapterForProviderDirect(provider);
  
  if (!adapter) {
    throw new Error(`Adapter not available for provider ${provider}`);
  }

  const tokens = await adapter.authenticate(authCode);
  
  await storage.updateConnector(connectorId, {
    status: "CONNECTED",
    tokenEncrypted: tokens.accessToken,
    refreshTokenEncrypted: tokens.refreshToken || null,
    tokenExpiresAt: tokens.expiresAt,
    connectedBy: userId,
    lastSyncAt: new Date(),
  });
}

export async function disconnectConnector(connectorId: string): Promise<void> {
  await storage.updateConnector(connectorId, {
    status: "DISCONNECTED",
    tokenEncrypted: null,
    refreshTokenEncrypted: null,
    tokenExpiresAt: null,
    connectedBy: null,
  });
}

export async function getConnectorTokens(connectorId: string): Promise<{ accessToken: string; refreshToken?: string } | null> {
  const connector = await storage.getConnector(connectorId);
  if (!connector || !connector.tokenEncrypted) {
    return null;
  }
  
  return {
    accessToken: connector.tokenEncrypted,
    refreshToken: connector.refreshTokenEncrypted || undefined,
  };
}

function getAdapterForProviderDirect(provider: IntegrationProvider): IntegrationAdapter | null {
  switch (provider) {
    case "MICROSOFT":
      return new MicrosoftAdapter({
        clientId: process.env.MICROSOFT_CLIENT_ID || "",
        clientSecret: process.env.MICROSOFT_CLIENT_SECRET || "",
        tenantId: process.env.MICROSOFT_TENANT_ID,
        redirectUri: `${process.env.REPLIT_DEV_DOMAIN || "http://localhost:5000"}/api/integrations/microsoft/callback`,
      });
    default:
      return null;
  }
}
