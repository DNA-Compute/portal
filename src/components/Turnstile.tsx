"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

type TurnstileApi = {
  render(element: HTMLElement, options: Record<string, unknown>): string;
  remove(id: string): void;
};

/** Cloudflare Turnstile. Tokens work once: change `key` to get a fresh one. */
export function Turnstile({ onToken }: { onToken: (token: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const api = (window as unknown as { turnstile?: TurnstileApi }).turnstile;
    if (!ready || !api || !box.current) return;
    const id = api.render(box.current, {
      sitekey: TURNSTILE_SITE_KEY,
      size: "flexible",
      theme: "dark",
      callback: (token: string) => { setFailed(false); onToken(token); },
      "expired-callback": () => onToken(""),
      "error-callback": () => { setFailed(true); onToken(""); },
    });
    return () => api.remove(id);
  }, [ready, onToken]);

  return (
    <div style={{ marginBottom: "16px" }}>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setReady(true)}
        onError={() => setFailed(true)}
      />
      <div ref={box} />
      {failed && (
        <p className="account-error" role="alert">
          The security check could not load. Turn off any ad blocker for this page and reload.
        </p>
      )}
    </div>
  );
}
