"use client";
/**
 * The films gallery: a grid of 9:16 film cards.
 *   - Cards play silently while on screen and pause when they scroll away.
 *   - Click a card to open it big, with sound. Arrow keys step through, Esc closes.
 *   - With reduced motion, nothing autoplays.
 */
import Link from "next/link";
import { BRAND } from "@/config/brand";
import { fetchInPieces } from "@/lib/client/api";
import { downloadBlob } from "@/lib/client/exporter";
import { splitBlurhash } from "@/lib/filmName";
import { decode } from "blurhash";
import { useCallback, useEffect, useRef, useState } from "react";

export interface Film {
  file: string;
  /** Blurry preview shown instantly while the film loads. */
  blurhash: string | null;
  url: string;
  place: string;
  move: string;
  style: string;
  /** Event the film was made at, without the #. */
  tag: string;
  addedAt: number;
}

/** One gallery tab: an event, with the films made there. */
export interface GalleryTab {
  id: string;
  label: string;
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

/**
 * Turn a BlurHash into a small image for the video's poster. Decoded after the
 * page mounts: the server has no canvas, and React keeps server-rendered
 * attributes as they are, so it must not be computed during the first render.
 */
function usePoster(blurhash: string | null): string | undefined {
  const [url, setUrl] = useState<string | undefined>();
  useEffect(() => {
    setUrl(undefined); // never show the previous film's preview
    if (!blurhash) return;
    try {
      const w = 27, h = 48;
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d")!;
      const img = g.createImageData(w, h);
      img.data.set(decode(blurhash, w, h));
      g.putImageData(img, 0, 0);
      setUrl(c.toDataURL("image/png"));
    } catch {
      /* no preview */
    }
  }, [blurhash]);
  return url;
}

/** Save a film to the device. Fetches it in pieces, so any size works. */
async function downloadFilm(film: Film): Promise<void> {
  const blob = await fetchInPieces(film.url);
  // Friendly name without the storage suffix or time: gemini-photobooth-kawasan-pixel-cebu.mp4
  const plain = splitBlurhash(film.file.replace(/(-bh[A-Za-z0-9_-]{38})-[A-Za-z0-9]{16,}(\.mp4)$/, "$1$2")).name;
  const name = plain.replace(/-[A-Za-z0-9]{16,}(\.mp4)$/, "$1").replace(/-\d{8}-\d{4,6}(\.mp4)$/, "$1");
  downloadBlob(blob, name);
}

function DownloadButton({ film, className }: { film: Film; className: string }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      aria-label={`Download the ${film.place} film`}
      onClick={async (e) => {
        e.stopPropagation();
        setBusy(true);
        setFailed(false);
        try { await downloadFilm(film); } catch { setFailed(true); } finally { setBusy(false); }
      }}
    >
      {busy ? "Saving..." : failed ? "Try again" : "↓ Download"}
    </button>
  );
}

function FilmCard({ film, index, onOpen, still }: { film: Film; index: number; onOpen: () => void; still: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const poster = usePoster(film.blurhash);
  const [ready, setReady] = useState(false);
  // A film can finish loading before the page is interactive, so its "loadeddata"
  // event is missed. Check on mount too, or it would stay hidden under the preview.
  useEffect(() => {
    const v = ref.current;
    if (v && v.readyState >= 2) setReady(true);
  }, []);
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
      <div
        className="film-frame"
        role="button"
        tabIndex={0}
        aria-label={`Play the ${film.place} film with sound`}
        onClick={onOpen}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }}
      >
        {/* The blurry preview shows at once; the film fades in over it when its first frame is ready. */}
        <span className="film-blur" style={poster ? { backgroundImage: `url(${poster})` } : undefined} aria-hidden="true" />
        <video
          ref={ref}
          src={`${film.url}#t=0.6`}
          poster={poster}
          className={ready ? "ready" : ""}
          onLoadedData={() => setReady(true)}
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
        />
        <span className="film-made">{BRAND.filmHeadline}</span>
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

export function Gallery({ films: all, tabs, firstTab }: { films: Film[]; tabs: GalleryTab[]; firstTab: string }) {
  const [open, setOpen] = useState<number | null>(null);
  // One tab per event. The page picks the first tab (from ?tag=cebu when there is one).
  const [tab, setTab] = useState<string>(firstTab);
  const pick = (t: string) => {
    setTab(t);
    setOpen(null);
    try {
      const u = new URL(location.href);
      u.searchParams.set("tag", t);
      history.replaceState(null, "", u);
    } catch { /* keep the tab without the link */ }
  };
  const films = all.filter((f) => f.tag === tab);
  const current = tabs.find((x) => x.id === tab);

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
  const curPoster = usePoster(cur?.blurhash ?? null);

  return (
    <div className="gallery">
      <header className="gal-top">
        <Link className="brand" href="/">
          {BRAND.logo[0]} <span>{BRAND.logo[1]}</span>
        </Link>
        <Link className="btn primary small" href="/">
          Make yours
        </Link>
      </header>

      <section className="gal-hero">
        <p className="eyebrow">{BRAND.galleryEyebrow}</p>
        <h1 className="made">{BRAND.filmHeadline}</h1>
        <p className="gal-sub">
          {all.length === 0
            ? "No films yet. Be the first one in the booth."
            : `${all.length} ${all.length === 1 ? "film" : "films"} from the booth, made with Gemini Omni. Tap one to watch it with sound.`}
        </p>
        {tabs.length > 1 && (
          <div className="gal-tags" role="tablist" aria-label="Events">
            {tabs.map((t, i) => {
              const n = all.filter((f) => f.tag === t.id).length;
              return (
                <button
                  key={t.id}
                  id={`tab-${t.id}`}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  aria-controls="gal-panel"
                  aria-label={`${t.label}, ${n} ${n === 1 ? "film" : "films"}`}
                  tabIndex={tab === t.id ? 0 : -1}
                  className={`gal-chip${tab === t.id ? " on" : ""}`}
                  onClick={() => pick(t.id)}
                  onKeyDown={(e) => {
                    // Arrow keys move between tabs, as in any tab list.
                    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                    if (!d) return;
                    e.preventDefault();
                    const next = tabs[(i + d + tabs.length) % tabs.length]!;
                    pick(next.id);
                    document.getElementById(`tab-${next.id}`)?.focus();
                  }}
                >
                  {t.label}
                  <small aria-hidden="true">{n}</small>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section id="gal-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="gal-group">
        {films.length === 0 ? (
          <div className="gal-empty">
            <p>No films from {current?.label ?? "this event"} yet. Be the first one in the booth.</p>
            <Link className="btn primary big" href="/">
              Step inside
            </Link>
          </div>
        ) : (
          <ul className="gal-grid" data-count={films.length} key={tab}>
            {films.map((f, i) => (
              <FilmCard key={f.file} film={f} index={i} still={still} onOpen={() => setOpen(i)} />
            ))}
          </ul>
        )}
      </section>

      {cur && open !== null && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={`${cur.place} film`} onClick={close}>
          <div className="lb-inner" onClick={(e) => e.stopPropagation()}>
            <video key={cur.file} src={cur.url} poster={curPoster} autoPlay loop playsInline controls />
            <div className="lb-cap">
              <p className="eyebrow">{BRAND.filmHeadline}</p>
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
