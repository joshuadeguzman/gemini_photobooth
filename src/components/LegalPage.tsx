import Link from "next/link";
import { BRAND } from "@/config/brand";

/** Shared frame for the Terms and Privacy pages. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="legal">
      <header className="gal-top">
        <Link className="brand" href="/">
          {BRAND.logo[0]} <span>{BRAND.logo[1]}</span>
        </Link>
        <Link className="btn primary small" href="/">
          Back to the booth
        </Link>
      </header>
      <article>
        <h1>{title}</h1>
        <p className="updated">Last updated {updated}</p>
        {children}
        <p className="legal-links">
          <Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link> ·{" "}
          <a href="https://github.com/joshuadeguzman/gemini_photobooth/issues" target="_blank" rel="noreferrer">
            Contact us
          </a>
        </p>
      </article>
    </div>
  );
}
