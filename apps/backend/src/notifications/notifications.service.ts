import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

interface ExpoPushTicket {
  status: "ok" | "error";
  message?: string;
  details?: { error?: string };
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  registerToken(userId: string, token: string) {
    // A token can migrate to a different user (device passed on, app
    // reinstalled under another account) — upsert on the token itself,
    // not (userId, token), so the old owner stops receiving pushes meant
    // for whoever holds the device now.
    return this.prisma.pushToken.upsert({
      where: { token },
      create: { userId, token },
      update: { userId },
    });
  }

  async unregisterToken(token: string) {
    await this.prisma.pushToken.deleteMany({ where: { token } });
  }

  /**
   * Fire-and-forget by design — callers should never let a push failure
   * affect the actual state change that triggered it. Errors are logged,
   * not thrown.
   */
  async sendToUser(
    userId: string,
    notification: { title: string; body: string; data?: Record<string, string> },
  ): Promise<void> {
    try {
      const tokens = await this.prisma.pushToken.findMany({ where: { userId } });
      if (tokens.length === 0) return;

      const messages = tokens.map((t) => ({
        to: t.token,
        title: notification.title,
        body: notification.body,
        data: notification.data,
      }));

      const res = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(messages),
      });
      if (!res.ok) {
        this.logger.warn(`Expo push API responded ${res.status}`);
        return;
      }

      const body: { data?: ExpoPushTicket[] } = await res.json();
      const staleTokens = (body.data ?? [])
        .map((ticket, i) => (ticket.details?.error === "DeviceNotRegistered" ? tokens[i]?.token : null))
        .filter((t): t is string => t != null);
      if (staleTokens.length > 0) {
        await this.prisma.pushToken.deleteMany({ where: { token: { in: staleTokens } } });
      }
    } catch (error) {
      this.logger.warn(`Failed to send push notification: ${error instanceof Error ? error.message : error}`);
    }
  }

  /**
   * Same SMSEthiopia provider and API the Supabase "send SMS" auth hook
   * (supabase/functions/send-sms-hook) uses for OTP codes — this is the only
   * other place the backend needs to reach a phone directly instead of
   * through push. Fire-and-forget, same as sendToUser: a failed SMS should
   * never fail the state change (e.g. an approval) that triggered it.
   */
  async sendSms(phone: string, text: string): Promise<void> {
    try {
      const apiKey = process.env.SMSETHIOPIA_API_KEY;
      // SMSEthiopia expects msisdn without a leading "+" (e.g. 251999039901).
      const msisdn = phone.replace(/^\+/, "");
      const res = await fetch("https://smsethiopia.com/api/sms/send", {
        method: "POST",
        headers: { KEY: apiKey ?? "", "Content-Type": "application/json" },
        body: JSON.stringify({ msisdn, text }),
      });
      const body: { sent?: boolean } = await res.json();
      if (!res.ok || !body.sent) {
        this.logger.warn(`SMSEthiopia responded ${res.status}: ${JSON.stringify(body)}`);
      }
    } catch (error) {
      this.logger.warn(`Failed to send SMS: ${error instanceof Error ? error.message : error}`);
    }
  }
}
