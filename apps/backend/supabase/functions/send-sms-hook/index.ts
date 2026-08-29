import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

interface HookPayload {
  user: { phone: string };
  sms: { otp: string };
}

interface AfroMessageResponse {
  acknowledge: "success" | "error";
  response: unknown;
}

Deno.serve(async (req) => {
  const payload = await req.text();
  const headers = Object.fromEntries(req.headers);

  const secret = (Deno.env.get("SEND_SMS_HOOK_SECRET") ?? "").replace("v1,whsec_", "");
  const wh = new Webhook(secret);

  let user: HookPayload["user"];
  let sms: HookPayload["sms"];
  try {
    const verified = wh.verify(payload, headers) as HookPayload;
    user = verified.user;
    sms = verified.sms;
  } catch (error) {
    console.error("send-sms-hook: webhook signature verification failed:", error);
    return new Response(
      JSON.stringify({ error: { http_code: 401, message: `Invalid webhook signature: ${error}` } }),
      { status: 401, headers: { "Content-Type": "application/json" } },
    );
  }

  const afroToken = Deno.env.get("AFROMESSAGE_API_TOKEN");
  const sender = Deno.env.get("AFROMESSAGE_SENDER_NAME");
  console.log("send-sms-hook: sending to", user.phone, "token present:", !!afroToken, "sender:", sender ?? "(none)");

  const params = new URLSearchParams({
    to: user.phone,
    message: `Your Runnr verification code is ${sms.otp}`,
  });
  if (sender) params.set("sender", sender);

  try {
    const res = await fetch(`https://api.afromessage.com/api/send?${params.toString()}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${afroToken}`,
        "Content-Type": "application/json",
      },
    });
    const rawBody = await res.text();
    console.log("send-sms-hook: AfroMessage responded", res.status, rawBody);
    const data = JSON.parse(rawBody) as AfroMessageResponse;
    if (data.acknowledge !== "success") {
      throw new Error(JSON.stringify(data.response));
    }
  } catch (error) {
    console.error("send-sms-hook: failed to send sms:", error);
    return new Response(
      JSON.stringify({ error: { http_code: 500, message: `Failed to send sms: ${error}` } }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  return new Response(JSON.stringify({}), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
