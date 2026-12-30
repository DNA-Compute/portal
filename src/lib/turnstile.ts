const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export const TURNSTILE_ERROR = "Security check failed. Please try again.";

/**
 * Check a Cloudflare Turnstile token from a public form.
 *
 * Off unless both keys are set: a secret without a site key would render no
 * widget and lock everyone out. Once on, any failure to verify rejects.
 */
export async function verifyTurnstile(token: unknown): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) return true;
  if (typeof token !== "string" || !token || token.length > 2048) return false;

  try {
    const response = await fetch(VERIFY_URL, {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(10_000),
    });
    const result = (await response.json()) as { success?: boolean; "error-codes"?: string[] };
    if (result.success === true) return true;
    console.warn("[Turnstile] Rejected:", result["error-codes"]);
  } catch (error) {
    console.error("[Turnstile] Verification failed:", error);
  }
  return false;
}
