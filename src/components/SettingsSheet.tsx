"use client";
import { useEffect, useState } from "react";
import { IMAGE_MODEL, VIDEO_MODEL, estimateVideoUsd, formatUsd } from "@/config/models";
import type { FreeInfo } from "@/lib/client/api";

interface Props {
  /** The booth's free films, if it gives any. */
  free: FreeInfo | null;
  localKey: string;
  onSave(key: string): void;
  onClear(): void;
  onClose(): void;
}

/**
 * Paste your own Gemini key. It stays in this browser (localStorage) and is sent
 * only to this app's own /api routes, which use it for one call and forget it.
 */
export function SettingsSheet({ free, localKey, onSave, onClear, onClose }: Props) {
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
        {free?.on && (
          <p>
            <span className={`pill ${free.left > 0 ? "on" : ""}`}>{free.left > 0 ? `${free.left} of ${free.limit} free films left` : "Free films all gone"}</span>{" "}
            The booth pays for the first {free.limit} films, one per guest, {free.seconds} seconds each. For more, paste your own key below. Your key is always used first.
          </p>
        )}
        <p className="text-[15px]">
          Paste a key from{" "}
          <a className="underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
            Google AI Studio
          </a>
          . It is saved only in this browser and sent only to this app&apos;s own server for each request. The server never logs or stores it.
        </p>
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
          />
          <button className="btn small" type="button" onClick={() => setShow((s) => !s)}>
            {show ? "Hide" : "Show"}
          </button>
        </div>
        <p className="warn">
          Image and video generation need a key on a Google Cloud project with <b>billing turned on</b>. A photo costs about {formatUsd(IMAGE_MODEL.usdPerImage)}. A {VIDEO_MODEL.defaultSeconds}s video costs about {formatUsd(estimateVideoUsd(VIDEO_MODEL.defaultSeconds))}. Without a key you still get the free pixel preview.
        </p>
        <div className="actions">
          {localKey && (
            <button className="btn ghost" type="button" onClick={() => { onClear(); setValue(""); }}>
              Remove key
            </button>
          )}
          <button className="btn" type="button" onClick={onClose}>
            Close
          </button>
          <button className="btn primary" type="button" disabled={!value.trim()} onClick={() => { onSave(value); onClose(); }}>
            Save key
          </button>
        </div>
      </div>
    </div>
  );
}
