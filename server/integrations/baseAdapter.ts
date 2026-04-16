import type {
  IntegrationProvider,
  IntegrationAdapter,
  AuthTokens,
} from "./types";

export abstract class BaseAdapter implements IntegrationAdapter {
  abstract provider: IntegrationProvider;
  
  protected clientId: string;
  protected clientSecret: string;
  protected redirectUri: string;
  protected scopes: string[];

  constructor(config: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
    scopes?: string[];
  }) {
    this.clientId = config.clientId;
    this.clientSecret = config.clientSecret;
    this.redirectUri = config.redirectUri;
    this.scopes = config.scopes || [];
  }

  abstract authenticate(authCode: string): Promise<AuthTokens>;
  abstract refreshTokens(refreshToken: string): Promise<AuthTokens>;
  abstract revokeAccess(accessToken: string): Promise<void>;
  abstract testConnection(accessToken: string): Promise<boolean>;

  getScopes(): string[] {
    return this.scopes;
  }

  getAuthorizationUrl(state?: string): string {
    throw new Error("getAuthorizationUrl must be implemented by subclass");
  }

  protected parseTokenResponse(data: any): AuthTokens {
    const expiresIn = data.expires_in || 3600;
    const expiresAt = new Date(Date.now() + expiresIn * 1000);

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt,
      tokenType: data.token_type || "Bearer",
    };
  }

  protected isTokenExpired(expiresAt: Date): boolean {
    const bufferMs = 5 * 60 * 1000;
    return new Date(Date.now() + bufferMs) >= expiresAt;
  }
}
