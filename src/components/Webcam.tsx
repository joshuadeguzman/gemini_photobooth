"use client";
import { useEffect, useRef, useState } from "react";

interface Props {
  /** Called with a canvas holding the captured frame. */
  onShot(frame: HTMLCanvasElement): void;
  /** Called when there is no camera or permission is denied, so the parent can open the file picker. */
  onUnavailable(): void;
}

/** Take a selfie with getUserMedia. Falls back to upload when there is no camera. */
export function Webcam({ onShot, onUnavailable }: Props) {
  const [on, setOn] = useState(false);
  const [msg, setMsg] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true; // also re-set when React mounts twice in development
    return () => { mounted.current = false; };
  }, []);

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setOn(false);
  };
  useEffect(() => stop, []);

  const start = async () => {
    setMsg("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setMsg("This browser has no camera access. Upload a photo instead.");
      onUnavailable();
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
      if (!mounted.current) {
        // The guest left this step while the permission prompt was open: turn the camera off.
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = s;
      setOn(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          void videoRef.current.play().catch(() => undefined);
        }
      });
    } catch {
      setMsg("We couldn't open the camera. Upload a photo instead.");
      onUnavailable();
    }
  };

  const shoot = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const g = c.getContext("2d")!;
    // Mirror it like the preview, so it looks like what you saw.
    g.translate(c.width, 0);
    g.scale(-1, 1);
    g.drawImage(v, 0, 0);
    stop();
    onShot(c);
  };

  return (
    <>
      {on ? (
        <>
          <div className="cam">
            <video ref={videoRef} playsInline muted />
            <div className="ring" />
          </div>
          <div className="actions">
            <button className="btn" type="button" onClick={stop}>Cancel</button>
            <button className="btn primary" type="button" onClick={shoot}>Take photo</button>
          </div>
        </>
      ) : (
        <div className="actions">
          <button className="btn" type="button" onClick={() => void start()}>Use webcam</button>
        </div>
      )}
      {msg && <p className="note" role="status">{msg}</p>}
    </>
  );
}
