"use client";
/**
 * The Cebu Films gallery: a grid of 9:16 film cards.
 *   - Cards play silently while on screen and pause when they scroll away.
 *   - Click a card to open it big, with sound. Arrow keys step through, Esc closes.
 *   - With reduced motion, nothing autoplays.
 */
import Link from "next/link";
import { fetchInPieces } from "@/lib/client/api";
import { downloadBlob } from "@/lib/client/exporter";
import { useCallback, useEffect, useRef, useState } from "react";

export interface Film {
  file: string;
  url: string;
  place: string;
  move: string;
  style: string;
  addedAt: number;
}

function useReducedMotion(): boolean {
  const [r, setR] = useState(false);
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)");
    setR(q.matches);
    const on = () => setR(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return r;
}

/** Save a film to the device. Fetches it in pieces, so any size works. */
async function downloadFilm(film: Film): Promise<void> {
  const blob = await fetchInPieces(film.url);
  // Friendly name without the storage suffix: pixel-booth-kawasan-pixel.mp4
  const name = film.file.replace(/-[A-Za-z0-9]{16,}(\.mp4)$/, "$1").replace(/-\d{8}-\d{4,6}(\.mp4)$/, "$1");
  downloadBlob(blob, name);
}

function DownloadButton({ film, className }: { film: Film; className: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      aria-label={`Download the ${film.place} film`}
      onClick={async (e) => {
        e.stopPropagation();
        setBusy(true);
        try { await downloadFilm(film); } finally { setBusy(false); }
      }}
    >
      {busy ? "Saving..." : "⬇ Download"}
    </button>
  );
}

function FilmCard({ film, index, onOpen, still }: { film: Film; index: number; onOpen: () => void; still: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || still) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) void v.play().catch(() => undefined);
        else v.pause();
      },
      { threshold: 0.35 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [still]);

  return (
    <li className="film" style={{ animationDelay: `${Math.min(index, 12) * 60}ms` }}>
      <div className="film-frame" onClick={onOpen}>
        <video ref={ref} src={`${film.url}#t=0.6`} muted loop playsInline preload="metadata" aria-hidden="true" />
        {/* Appear on hover (always shown on touch screens). */}
        <span className="film-actions">
          <button type="button" className="btn small primary" aria-label={`Play the ${film.place} film with sound`} onClick={(e) => { e.stopPropagation(); onOpen(); }}>
            ▶ Play
          </button>
          <DownloadButton film={film} className="btn small" />
        </span>
      </div>
      <div className="film-cap">
        <b>{film.place}</b>
        <small>
          {film.move}
          {film.style && <> · {film.style}</>}
        </small>
      </div>
    </li>
  );
}

export function Gallery({ films }: { films: Film[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const still = useReducedMotion();
  const close = useCallback(() => setOpen(null), []);
  const step = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + films.length) % films.length)), [films.length]);

  useEffect(() => {
    if (open === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    addEventListener("keydown", key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", key);
      document.body.style.overflow = prev;
    };
  }, [open, close, step]);

  const cur = open === null ? null : films[open];

  return (
    <div className="gallery">
      <header className="gal-top">
        <Link className="brand" href="/">
          PIXEL BOOTH <span>CEBU</span>
        </Link>
        <Link className="btn primary small" href="/">
          Make yours
        </Link>
      </header>

      <section className="gal-hero">
        <p className="eyebrow">The Cebu films</p>
        <h1 className="made">Made in DevFest Cebu.</h1>
        <p className="gal-sub">
          {films.length === 0
            ? "No films yet. Be the first one in the booth."
            : `${films.length} ${films.length === 1 ? "film" : "films"} from the Pixel Booth, made with Gemini Omni. Tap one to watch it with sound.`}
        </p>
      </section>

      {films.length === 0 ? (
        <div className="actions">
          <Link className="btn primary big" href="/">
            Step inside
          </Link>
        </div>
      ) : (
        <ul className="gal-grid" data-count={films.length}>
          {films.map((f, i) => (
            <FilmCard key={f.file} film={f} index={i} still={still} onOpen={() => setOpen(i)} />
          ))}
        </ul>
      )}

      {cur && open !== null && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={`${cur.place} film`} onClick={close}>
          <div className="lb-inner" onClick={(e) => e.stopPropagation()}>
            <video key={cur.file} src={cur.url} autoPlay loop playsInline controls />
            <div className="lb-cap">
              <p className="eyebrow">Made in DevFest Cebu.</p>
              <b>{cur.place}</b>
              <small>
                {cur.move}
                {cur.style && <> · {cur.style}</>}
              </small>
              <DownloadButton film={cur} className="btn small lb-dl" />
            </div>
          </div>
          {films.length > 1 && (
            <>
              <button className="lb-nav prev btn small" type="button" aria-label="Previous film" onClick={(e) => { e.stopPropagation(); step(-1); }}>
                ‹
              </button>
              <button className="lb-nav next btn small" type="button" aria-label="Next film" onClick={(e) => { e.stopPropagation(); step(1); }}>
                ›
              </button>
            </>
          )}
          <button className="lb-close btn small" type="button" onClick={close} aria-label="Close">
            Close
          </button>
        </div>
      )}
    </div>
  );
}
