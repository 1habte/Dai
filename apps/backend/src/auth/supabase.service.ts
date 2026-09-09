import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { createRemoteJWKSet, jwtVerify } from "jose";

// The full @supabase/supabase-js User type carries many fields (app_metadata,
// user_metadata, created_at, ...) that nothing in this backend reads — every
// controller only ever touches .id, and ensureProfile only needs .phone/.email
// on top of that. Verifying the JWT locally (see getUserFromToken) only gives
// us what's actually encoded in the token's claims, so this is what's real.
export interface AuthUser {
  id: string;
  phone: string | null;
  email: string | null;
}

const CHAT_MEDIA_BUCKET = "chat-media";

@Injectable()
export class SupabaseService implements OnModuleInit {
  private readonly logger = new Logger(SupabaseService.name);
  private readonly client: SupabaseClient;
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;
  private readonly issuer: string;

  constructor(private readonly config: ConfigService) {
    const supabaseUrl = this.config.getOrThrow<string>("SUPABASE_URL");
    this.client = createClient(supabaseUrl, this.config.getOrThrow<string>("SUPABASE_SERVICE_ROLE_KEY"));
    // This project's JWTs are signed with an asymmetric key (ES256), not a
    // shared secret — createRemoteJWKSet fetches the public key set once and
    // caches it in-process, so verifying a token is a local signature check
    // with no network call, instead of round-tripping to Supabase's Auth API
    // on every single authenticated request (which is what the previous
    // client.auth.getUser(token) implementation did).
    this.jwks = createRemoteJWKSet(new URL(`${supabaseUrl}/auth/v1/.well-known/jwks.json`));
    this.issuer = `${supabaseUrl}/auth/v1`;
  }

  /** Verifies an access token issued by Supabase Auth and returns the underlying user, or null. */
  async getUserFromToken(accessToken: string): Promise<AuthUser | null> {
    try {
      const { payload } = await jwtVerify(accessToken, this.jwks, { issuer: this.issuer });
      if (typeof payload.sub !== "string") return null;
      return {
        id: payload.sub,
        phone: typeof payload.phone === "string" && payload.phone ? payload.phone : null,
        email: typeof payload.email === "string" && payload.email ? payload.email : null,
      };
    } catch {
      return null;
    }
  }

  /** Permanently deletes the Supabase Auth user, revoking their ability to log in. */
  async deleteAuthUser(userId: string): Promise<void> {
    const { error } = await this.client.auth.admin.deleteUser(userId);
    if (error) throw error;
  }

  // Created once at boot rather than checked before every upload — the
  // bucket only needs to exist once, and checking on every request would be
  // a wasted round trip once it does.
  async onModuleInit() {
    const { data } = await this.client.storage.getBucket(CHAT_MEDIA_BUCKET);
    if (data) return;
    const { error } = await this.client.storage.createBucket(CHAT_MEDIA_BUCKET, { public: true });
    if (error) this.logger.warn(`Could not create "${CHAT_MEDIA_BUCKET}" storage bucket: ${error.message}`);
  }

  /** Uploads a chat attachment and returns its public URL. */
  async uploadChatMedia(path: string, buffer: Buffer, contentType: string): Promise<string> {
    const { error } = await this.client.storage
      .from(CHAT_MEDIA_BUCKET)
      .upload(path, buffer, { contentType, upsert: false });
    if (error) throw error;
    return this.client.storage.from(CHAT_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
  }
}
