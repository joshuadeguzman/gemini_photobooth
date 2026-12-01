import type { Metadata } from "next";
import { BRAND } from "@/config/brand";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: `Terms · ${BRAND.name}` };

export default function TermsPage() {
  return (
    <LegalPage title="Terms" updated="December 1, 2026">
      <p>
        By using {BRAND.name}, you agree to these terms and to our <a href="/privacy">Privacy Policy</a>. If you don&apos;t agree, please don&apos;t use the
        booth.
      </p>

      <h2>Your photo</h2>
      <ul>
        <li>Only use a photo of yourself, or one you have permission to use.</li>
        <li>If you are under 18, ask a parent or guardian first.</li>
        <li>Don&apos;t make films that are sexual, hateful, harassing, violent, or that pretend to be someone else.</li>
        <li>
          Google&apos;s{" "}
          <a href="https://policies.google.com/terms/generative-ai/use-policy" target="_blank" rel="noreferrer">Generative AI Prohibited Use Policy</a> also
          applies to every Gemini film.
        </li>
      </ul>

      <h2>Sharing</h2>
      <ul>
        <li>
          When you add a film to the gallery, you let us show it publicly on this website and at events, and you understand that people who see it may share
          it.
        </li>
        <li>You can ask us to take a gallery film down at any time (see the Privacy Policy).</li>
        <li>We may remove any film from the gallery, for any reason.</li>
      </ul>

      <h2>Keys and costs</h2>
      <ul>
        <li>If you use your own Gemini key, Google charges your account for what you make. The booth shows an estimate first.</li>
        <li>Free films, when offered, are limited and may end at any time.</li>
      </ul>

      <h2>No warranty</h2>
      <ul>
        <li>Films are made by AI. They can look odd, or not look like you.</li>
        <li>
          The booth is open-source software, provided as is, without any warranty, under the{" "}
          <a href="https://github.com/joshuadeguzman/gemini_photobooth/blob/main/LICENSE" target="_blank" rel="noreferrer">MIT License</a>. It may be
          unavailable or change at any time.
        </li>
      </ul>
    </LegalPage>
  );
}
