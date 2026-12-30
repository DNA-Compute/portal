import { expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: { referralCode: { findUnique: async () => ({ stripeCustomerId: "cus_owner", claims: [] }) } },
}));
vi.mock("@/lib/stripe", () => ({
  getStripe: async () => ({ customers: { retrieve: async () => ({ id: "cus_owner", email: "owner@example.com" }) } }),
}));

import { validateReferralCode } from "@/lib/referral";

it("does not reveal who owns a referral code", async () => {
  expect(await validateReferralCode("cosmic-falcon")).toEqual({ valid: true });
});
