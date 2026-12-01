"use client";
import { useState } from "react";
import { BRAND } from "@/config/brand";

/** The passcode screen. Shown once per browser when BOOTH_PASSCODE is set. */
export default function UnlockPage() {
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!value || busy) return;
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch("/api/unlock", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ passcode: value }) });
      if (r.ok) {
        const next = new URLSearchParams(location.search).get("next") ?? "/";
        // Only same-site paths: no "//host", "/\\host" or "javascript:" tricks.
        location.replace(/^\/(?![\/\\])[^\s\\]*$/.test(next) ? next : "/");
        return;
      }
      const b = (await r.json().catch(() => ({}))) as { message?: string };
      setMsg(b.message ?? "That passcode is not right.");
    } catch {
      setMsg("Couldn't reach the booth. Try again.");
    }
    setBusy(false);
  };

  return (
    <div className="wrap">
      <main className="main">
        <form className="panel unlock" onSubmit={submit}>
          <p className="brand">
            {BRAND.logo[0]} <span>{BRAND.logo[1]}</span>
          </p>
          <h2>Booth passcode</h2>
          <p className="lede">Ask the booth crew for the passcode. You only need it once on this device.</p>
          <input
            type="password"
            autoFocus
            autoComplete="current-password"
            aria-label="Passcode"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="unlock-input"
          />
          <div className="actions">
            <button className="btn primary big" type="submit" disabled={!value || busy}>
              {busy ? "Checking..." : "Step inside"}
            </button>
          </div>
          <p className="toast" role="status" style={{ color: "var(--color-pink)" }}>
            {msg}
          </p>
        </form>
      </main>
    </div>
  );
}
