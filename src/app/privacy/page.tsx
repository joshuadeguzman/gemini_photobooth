import type { Metadata } from "next";
import { BRAND } from "@/config/brand";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: `Privacy · ${BRAND.name}` };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="December 1, 2026">
      <p>
        {BRAND.name} is a free, open-source photo booth. This page explains what happens to your photo, your film and your key. The short version: we keep as
        little as we can, and <b>we never sell your data, use it for ads, or use it to train AI.</b>
      </p>

      <h2>Your photo</h2>
      <ul>
        <li>If Gemini can&apos;t make your film, the <b>pixel preview</b> you get instead is drawn in your browser, without sending your photo anywhere.</li>
        <li>
          When you make a <b>Gemini film</b>, your photo is sent to our server and on to Google&apos;s Gemini API to make the film. Our server passes it along
          and does not save it.
        </li>
        <li>Google processes it under the Gemini API terms (see below), and may keep it for a limited time as those terms describe.</li>
      </ul>

      <h2>Your film</h2>
      <ul>
        <li>A finished film is kept for <b>up to one day</b> so you can watch and download it. Then it is deleted automatically.</li>
        <li>
          If you tap <b>Add to gallery</b> and confirm, your film is published on the public <a href="/gallery">gallery</a>. It may be played on screens at
          the event and shared by people who see it. Gallery films stay until they are removed.
        </li>
        <li>
          To have a gallery film taken down, <a href="https://github.com/joshuadeguzman/gemini_photobooth/issues" target="_blank" rel="noreferrer">contact us</a>{" "}
          with the place and time it was made. We will remove it.
        </li>
      </ul>

      <h2>Your Gemini key</h2>
      <ul>
        <li>If you paste your own key, it is saved only in your browser (local storage).</li>
        <li>It is sent with each request to our server, which uses it for that one call to Google. The server never logs or stores it.</li>
        <li>You can remove it any time from the Key button.</li>
      </ul>

      <h2>Other things we keep</h2>
      <ul>
        <li>
          A <b>random device id</b> in your browser. It lets you pick up a video after a reload and limits free films to one per device. If you get a free
          film, the id is kept with that free film&apos;s record. It does not say who you are.
        </li>
        <li>
          Our host keeps standard request logs, such as IP addresses, for security and to stop abuse. We use IP addresses for rate limits only.
        </li>
        <li>No tracking cookies, no analytics and no advertising.</li>
      </ul>

      <h2>Who else is involved</h2>
      <ul>
        <li>
          <b>Google</b>, to make Gemini films:{" "}
          <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">Gemini API terms</a> and{" "}
          <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Google Privacy Policy</a>.
        </li>
        <li>
          <b>Vercel</b>, which hosts the booth and stores films:{" "}
          <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noreferrer">Vercel Privacy Policy</a>.
        </li>
        <li>Nobody else. We don&apos;t sell or share your data.</li>
      </ul>

      <h2>Children</h2>
      <p>If you are under 18, ask a parent or guardian before using the booth.</p>

      <h2>Changes</h2>
      <p>If this policy changes, we will update this page and the date at the top.</p>
    </LegalPage>
  );
}
