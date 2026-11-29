"use client";
import { useEffect, useState } from "react";
import { IMAGE_MODEL, VIDEO_MODEL, estimateVideoUsd, formatUsd } from "@/config/models";

interface Props {
  serverKey: boolean;
  localKey: string;
  onSave(key: string): void;
  onClear(): void;
  onClose(): void;
}

/**
 * Paste your own Gemini key. It stays in this browser (localStorage) and is sent
 * only to this app's own /api routes, which use it for one call and forget it.
 */
export function SettingsSheet({ serverKey, localKey, onSave, onClear, onClose }: Props) {
  const [value, setValue] = useState(localKey);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h3 id="settings-title">Gemini key</h3>
        {serverKey ? (
          <p>
            <span className="pill on">Booth key on</span> This booth has its own key set on the server, so you don&apos;t need one. Any key you paste here is ignored.
          </p>
        ) : (
          <p className="text-[15px]">
            Paste a key from{" "}
            <a className="underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
              Google AI Studio
            </a>
            . It is saved only in this browser and sent only to this app&apos;s own server for each request. The server never logs or stores it.
          </p>
        )}
        <label className="mt-3 block font-[family-name:var(--font-pixel)]" htmlFor="gk">
          API key
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="gk"
            type={show ? "text" : "password"}
            autoComplete="off"
            spellCheck={false}
            placeholder="AIza..."
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={serverKey}
          />
          <button className="btn small" type="button" onClick={() => setShow((s) => !s)} disabled={serverKey}>
            {show ? "Hide" : "Show"}
          </button>
        </div>
        <p className="warn">
          Image and video generation need a key on a Google Cloud project with <b>billing turned on</b>. A photo costs about {formatUsd(IMAGE_MODEL.usdPerImage)}. A {VIDEO_MODEL.defaultSeconds}s video costs about {formatUsd(estimateVideoUsd(VIDEO_MODEL.defaultSeconds))}. Without a key you still get the free pixel preview.
        </p>
        <div className="actions">
          {localKey && !serverKey && (
            <button className="btn ghost" type="button" onClick={() => { onClear(); setValue(""); }}>
              Remove key
            </button>
          )}
          <button className="btn" type="button" onClick={onClose}>
            Close
          </button>
          {!serverKey && (
            <button className="btn primary" type="button" disabled={!value.trim()} onClick={() => { onSave(value); onClose(); }}>
              Save key
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
