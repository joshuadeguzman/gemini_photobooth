import { expect, test } from "@playwright/test";

const PNG_B64 = "iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAHUlEQVR4nGP4z8Dwn4GBgYGB4T8DAwMDAwMDAwMAPvAH+Rb2bVgAAAAASUVORK5CYII=";
const KEY = "test-gemini-key-not-real-0000000000000";

test("gemini mode (mocked): consent, key header, video with cost confirm and polling", async ({ page }) => {
  await page.addInitScript((k) => localStorage.setItem("gpb.geminiKey", k), KEY);
  await page.route("**/api/config", (r) => r.fulfill({ json: { serverKey: false } }));

  const seen: { url: string; key: string | null; body: Record<string, unknown> }[] = [];
  await page.route("**/api/image", async (r) => {
    seen.push({ url: r.request().url(), key: r.request().headers()["x-gemini-key"] ?? null, body: r.request().postDataJSON() });
    await r.fulfill({ json: { image: `data:image/png;base64,${PNG_B64}`, prompt: "mocked" } });
  });
  let polls = 0;
  await page.route("**/api/video", async (r) => {
    seen.push({ url: r.request().url(), key: r.request().headers()["x-gemini-key"] ?? null, body: r.request().postDataJSON() });
    await r.fulfill({ status: 202, json: { id: "00000000-0000-4000-8000-000000000000", prompt: "mocked" } });
  });
  await page.route("**/api/video/status**", (r) => r.fulfill({ json: { status: ++polls >= 2 ? "done" : "running", elapsedMs: polls * 3000 } }));
  await page.route("**/api/video/file**", (r) => r.fulfill({ body: Buffer.from([0, 0, 0, 24]), contentType: "video/mp4" }));

  await page.goto("/");
  await page.getByRole("button", { name: "Step inside" }).click();
  await page.getByTestId("file").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: Buffer.from(PNG_B64, "base64") });
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByTestId("agree-check").check();
  await page.getByTestId("agree").click();
  await page.getByTestId("event-cebu").click(); // the booth opens on Zamboanga
  await page.getByTestId("scene-leah").click();
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // Gemini is the only way to make a film.
  await expect(page.getByRole("group", { name: "Made by" })).toHaveCount(0);
  await expect(page.getByText("Estimated cost on your key")).toBeVisible();
  const roll = page.getByRole("button", { name: "Roll it!" });
  await expect(roll).toBeDisabled();
  await page.getByTestId("consent").check();

  // Video needs a cost confirmation first.
  await roll.click();
  const dialog = page.getByRole("dialog", { name: "Make this video?" });
  await expect(dialog).toContainText("$0.28");
  await dialog.getByRole("button", { name: "Make it" }).click();

  // While Gemini works: a clear "keep this tab open" notice.
  await expect(page.getByRole("alert").filter({ hasText: "Please keep this tab open" })).toBeVisible({ timeout: 10_000 });

  await expect(page.getByRole("heading", { name: "Your film is ready!" })).toBeVisible({ timeout: 35_000 });
  await expect(page.getByTestId("print").locator("video")).toHaveCount(1);
  // Their own Gemini film: invite them to post it with the event hashtags.
  await expect(page.getByTestId("share-tags")).toHaveText("#geminiphotobooth #devfest2026");
  await expect(page.getByTestId("share")).toContainText("Post only your own film");
  await expect(page.getByRole("button", { name: "Share my film" })).toBeVisible();
  expect(seen).toHaveLength(1);
  expect(seen[0]!.url).toContain("/api/video");
  expect(seen[0]!.key).toBe(KEY);
  expect(seen[0]!.body).toMatchObject({ sceneId: "leah", style: "pixel", seconds: 4, costConfirmed: true, consent: true });
  expect(String(seen[0]!.body.face)).toMatch(/^data:image\/jpeg;base64,/);
  expect(polls).toBe(2);
  expect(await page.evaluate(() => localStorage.getItem("gpb.activeVideo"))).toBeNull();
});
