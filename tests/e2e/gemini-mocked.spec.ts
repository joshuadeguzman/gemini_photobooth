import { expect, test } from "@playwright/test";

const PNG_B64 = "iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAHUlEQVR4nGP4z8Dwn4GBgYGB4T8DAwMDAwMDAwMAPvAH+Rb2bVgAAAAASUVORK5CYII=";
const KEY = "AIzaTEST_not_a_real_key_000000000000";

test("gemini mode (mocked): consent, key header, photo, then video with cost confirm and polling", async ({ page }) => {
  await page.addInitScript((k) => localStorage.setItem("pbc.geminiKey", k), KEY);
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
  await page.getByTestId("scene-leah").click();
  await page.getByRole("button", { name: "Next", exact: true }).click();

  await page.getByRole("group", { name: "Made by" }).getByRole("button", { name: "Gemini" }).click();
  await expect(page.getByText("Estimated cost on your key")).toBeVisible();
  const snap = page.getByRole("button", { name: "Snap it!" });
  await expect(snap).toBeDisabled();
  await page.getByTestId("consent").check();
  await snap.click();

  await expect(page.getByRole("heading", { name: "Your Cebu photo is ready!" })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("print").locator("img")).toBeVisible();
  expect(seen[0]!.key).toBe(KEY);
  expect(seen[0]!.body).toMatchObject({ sceneId: "leah", style: "pixel", consent: true });
  expect(String(seen[0]!.body.face)).toMatch(/^data:image\/jpeg;base64,/);

  // Video: needs a cost confirmation first.
  await page.getByRole("button", { name: "Try another place" }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("group", { name: "Output" }).getByRole("button", { name: "Video" }).click();
  await page.getByRole("button", { name: "Roll it!" }).click();
  const dialog = page.getByRole("dialog", { name: "Make this video?" });
  await expect(dialog).toContainText("$0.28");
  await dialog.getByRole("button", { name: "Make it" }).click();

  await expect(page.getByRole("heading", { name: "Your Cebu clip is ready!" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("print").locator("video")).toHaveCount(1);
  expect(seen[1]!.body).toMatchObject({ seconds: 4, costConfirmed: true, consent: true });
  expect(polls).toBe(2);
  expect(await page.evaluate(() => localStorage.getItem("pbc.activeVideo"))).toBeNull();
});
