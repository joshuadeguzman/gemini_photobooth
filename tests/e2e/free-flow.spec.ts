import { expect, test } from "@playwright/test";

// A 4x4 PNG so we exercise the real upload + face crop path.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAHUlEQVR4nGP4z8Dwn4GBgYGB4T8DAwMDAwMDAwMAPvAH+Rb2bVgAAAAASUVORK5CYII=",
  "base64",
);

test("free mode: face -> place -> video -> print -> save", async ({ page }) => {
  const geminiCalls: string[] = [];
  // Mock every Gemini route. Free mode must never call them.
  await page.route("**/api/config", (r) => r.fulfill({ json: { serverKey: false } }));
  for (const p of ["**/api/image", "**/api/video", "**/api/video/**"]) {
    await page.route(p, (r) => {
      geminiCalls.push(r.request().url());
      return r.fulfill({ status: 500, json: { error: "server", message: "mocked" } });
    });
  }

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Be the star of Cebu" })).toBeVisible();
  await expect(page.getByTestId("booth")).toBeVisible();
  await page.getByRole("button", { name: "Step inside" }).click();

  // 1. face
  await expect(page.getByRole("heading", { name: "First, your face" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
  await page.getByTestId("file").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByText("That's you!")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // 2. place
  await expect(page.getByRole("heading", { name: "Where in Cebu?" })).toBeVisible();
  await expect(page.locator(".scene")).toHaveCount(6);
  await page.getByTestId("scene-moalboal").click();
  await expect(page.getByTestId("scene-moalboal")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // 3. output and style
  await expect(page.getByText("You at Moalboal")).toBeVisible();
  // Video is the only output for now (OUTPUTS in src/config/models.ts), so there is no Photo/Video picker.
  await expect(page.getByRole("heading", { name: "Make your video" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Output" })).toHaveCount(0);
  await page.getByRole("group", { name: "Length" }).getByRole("button", { name: "4s" }).click();
  await page.getByRole("group", { name: "Style" }).getByRole("button", { name: "Comic" }).click();
  // Gemini needs a key; without one we stay in free mode.
  await expect(page.getByRole("group", { name: "Made by" }).getByRole("button", { name: "Free preview" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Roll it!" }).click();

  // 4. print
  await expect(page.getByRole("heading", { name: "Your Cebu clip is ready!" })).toBeVisible({ timeout: 25_000 });
  await expect(page.getByTestId("print")).toHaveClass(/out/);
  await expect(page.getByTestId("print")).toContainText("MOALBOAL");
  await page.getByText("The prompt for Gemini").click();
  const prompt = page.getByTestId("prompt");
  await expect(prompt).toContainText("A 4-second vertical 9:16 video. Start from the face");
  await expect(prompt).toContainText("sardines");
  await expect(prompt).toContainText("comic panel");

  const dl = page.waitForEvent("download", { timeout: 20_000 });
  await page.getByRole("button", { name: "Save video" }).click();
  const file = await dl;
  expect(file.suggestedFilename()).toMatch(/^pixel-booth-moalboal-comic\.(webm|mp4)$/);

  // Back to another place keeps the face.
  await page.getByRole("button", { name: "Try another place" }).click();
  await expect(page.getByRole("heading", { name: "Where in Cebu?" })).toBeVisible();

  expect(geminiCalls).toEqual([]);
  // No horizontal scroll at 400px.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
