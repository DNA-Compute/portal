import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ getStripe: vi.fn(), sendEmailDirect: vi.fn() }));
vi.mock("@/lib/stripe", () => ({ getStripe: mocks.getStripe }));
vi.mock("@/lib/email/client", () => ({ sendEmailDirect: mocks.sendEmailDirect, sendEmail: vi.fn() }));
vi.mock("@/lib/email/template-loader", () => ({
  loadTemplate: async (_key: string, _vars: unknown, fallback: unknown) => fallback,
}));

import { verifyTurnstile } from "@/lib/turnstile";
import { sendContactEmail } from "@/lib/email/templates/contact";
import { getSupportEmail } from "@/lib/branding";
import { POST as signIn } from "@/app/api/account/route";
import { POST as signUp } from "@/app/api/account/signup/route";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret");
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "test-site");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("verifyTurnstile", () => {
  it("is off unless both keys are set", async () => {
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
    expect(await verifyTurnstile(undefined)).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a missing token, a refused token and an unreachable Cloudflare", async () => {
    expect(await verifyTurnstile(undefined)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
    fetchMock.mockResolvedValueOnce(Response.json({ success: false, "error-codes": ["timeout-or-duplicate"] }));
    expect(await verifyTurnstile("used")).toBe(false);
    fetchMock.mockRejectedValueOnce(new Error("down"));
    expect(await verifyTurnstile("token")).toBe(false);
  });

  it("accepts a token Cloudflare confirms", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ success: true }));
    expect(await verifyTurnstile("good")).toBe(true);
    expect(String(fetchMock.mock.calls[0][1].body)).toBe("secret=test-secret&response=good");
  });
});

it.each([["sign-in", signIn], ["signup", signUp]])("%s without a captcha token never reaches Stripe", async (_name, post) => {
  const res = await post(new NextRequest("http://localhost/api/account", {
    method: "POST",
    body: JSON.stringify({ email: "a@example.com", termsAccepted: true }),
  }));
  expect(res.status).toBe(403);
  expect(mocks.getStripe).not.toHaveBeenCalled();
});

it("sends contact messages to our support inbox only", async () => {
  await sendContactEmail({ name: "A", email: "a@example.com", message: "hello" });
  expect(mocks.sendEmailDirect).toHaveBeenCalledWith(expect.objectContaining({ to: getSupportEmail() }));
});
