"use client";
/**
 * "Scan me" sticker for the start screen: a pixel-art QR code in the booth's
 * colours, with pink finder squares and a tiny camera in the middle.
 *
 * It encodes this site's own address (or NEXT_PUBLIC_SHARE_URL if set), so on the
 * deployment people scan straight to the booth. It never includes the passcode:
 * scanners are asked for it like everyone else.
 */
import qrcode from "qrcode-generator";
import { useEffect, useRef, useState } from "react";

const INK = "#23212b";
const PINK = "#ef476f";
const CREAM = "#fffdf8";
const YELLOW = "#ffcf4a";
const BLUE = "#3a86ff";

/** Draw the QR at `px` pixels per module. Level H survives the camera in the middle. */
function drawQr(c: HTMLCanvasElement, url: string, px: number): void {
  const qr = qrcode(0, "H");
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  const quiet = 2;
  const size = (n + quiet * 2) * px;
  c.width = size;
  c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = CREAM;
  g.fillRect(0, 0, size, size);

  const inFinder = (r: number, col: number) =>
    (r < 7 && col < 7) || (r < 7 && col >= n - 7) || (r >= n - 7 && col < 7);
  // Leave the centre free for the camera (about 15% of the area, well within level H).
  const hole = Math.max(5, Math.round(n * 0.22)) | 1;
  const h0 = Math.floor((n - hole) / 2);
  const inHole = (r: number, col: number) => r >= h0 && r < h0 + hole && col >= h0 && col < h0 + hole;

  for (let r = 0; r < n; r++)
    for (let col = 0; col < n; col++) {
      if (!qr.isDark(r, col) || inHole(r, col)) continue;
      // Finder squares: ink frame, pink centre.
      if (inFinder(r, col)) {
        const fr = r < 7 ? r : r - (n - 7);
        const fc = col < 7 ? col : col - (n - 7);
        g.fillStyle = fr >= 2 && fr <= 4 && fc >= 2 && fc <= 4 ? PINK : INK;
      } else {
        g.fillStyle = INK;
      }
      g.fillRect((col + quiet) * px, (r + quiet) * px, px, px);
    }

  // The little camera in the middle (pixel art on the same grid).
  const ox = (h0 + quiet) * px;
  const oy = (h0 + quiet) * px;
  const u = (hole * px) / 9; // a 9x9 icon grid inside the hole
  const box = (x: number, y: number, w: number, hgt: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(Math.round(ox + x * u), Math.round(oy + y * u), Math.ceil(w * u), Math.ceil(hgt * u));
  };
  box(0, 0, 9, 9, CREAM);
  box(1, 2.5, 7, 5, YELLOW);
  box(3, 1.5, 3, 1, YELLOW);
  box(3, 3.5, 3, 3, INK);
  box(3.75, 4.25, 1.5, 1.5, BLUE);
  box(6.5, 3, 1, 0.75, PINK);
}

export function QrCard() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [url, setUrl] = useState("");

  useEffect(() => {
    const u = process.env.NEXT_PUBLIC_SHARE_URL || `${location.origin}/`;
    setUrl(u);
    if (ref.current) drawQr(ref.current, u, 8);
  }, []);

  return (
    <aside className="qrcard" aria-label="Scan to open the booth on your phone">
      <p className="qr-top">SCAN ME!</p>
      <canvas ref={ref} role="img" aria-label={url ? `QR code for ${url}` : "QR code"} />
      <p className="qr-cap">Make your own film on your phone</p>
    </aside>
  );
}
