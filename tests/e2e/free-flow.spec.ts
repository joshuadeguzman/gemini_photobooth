import { expect, test } from "@playwright/test";

// A 4x4 PNG so we exercise the real upload + face crop path.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAHUlEQVR4nGP4z8Dwn4GBgYGB4T8DAwMDAwMDAwMAPvAH+Rb2bVgAAAAASUVORK5CYII=",
  "base64",
);

test("no key and no free films: Roll it asks for a key; a Gemini failure falls back to the pixel preview", async ({ page }) => {
  const geminiCalls: string[] = [];
  // Mock every Gemini route to fail, so the booth falls back to the pixel preview.
  await page.route("**/api/config", (r) => r.fulfill({ json: { serverKey: false } }));
  for (const p of ["**/api/image", "**/api/video", "**/api/video/**"]) {
    await page.route(p, (r) => {
      geminiCalls.push(r.request().url());
      return r.fulfill({ status: 500, json: { error: "server", message: "mocked" } });
    });
  }

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Be the star of your own film" })).toBeVisible();
  await expect(page.getByTestId("booth")).toBeVisible();
  await page.getByRole("button", { name: "Step inside" }).click();

  // 1. face
  await expect(page.getByRole("heading", { name: "First, your face" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
  await page.getByTestId("file").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByText("That's you!")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // The disclaimer: "I agree" stays off until Terms and Privacy are ticked.
  const agree = page.getByTestId("agree-dialog");
  await expect(agree).toContainText("Your film may be shared");
  await expect(agree).toContainText("We don't sell your data");
  await expect(agree.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
  await expect(agree.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
  await expect(page.getByTestId("agree")).toBeDisabled();
  await page.getByTestId("agree-check").check();
  await page.getByTestId("agree").click();

  // 2. place
  await expect(page.getByRole("heading", { name: "Pick a place" })).toBeVisible();
  await expect(page.locator(".scene")).toHaveCount(6);
  await page.getByTestId("event-cebu").click(); // the booth opens on George Town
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
  // Gemini is the only way to make a film: there is no "Free preview" choice.
  await expect(page.getByRole("group", { name: "Made by" })).toHaveCount(0);
  // No free films and no key: Roll it says so and asks for a key.
  await page.getByRole("button", { name: "Roll it!" }).click();
  await expect(page.getByRole("heading", { name: "We just ran out of free videos" })).toBeVisible();
  await expect(page.getByTestId("out-of-free")).toContainText("paste your own Gemini API key");
  // The guest pastes a key; Gemini then fails (mocked), so they get the pixel preview instead.
  await page.locator("#gk").fill("test-gemini-key-not-real-0000000000000");
  await page.getByRole("button", { name: "Save key" }).click();
  await page.getByTestId("consent").check();
  await page.getByRole("button", { name: "Roll it!" }).click();
  await page.getByRole("button", { name: "Make it" }).click();

  // 4. print
  await expect(page.getByRole("heading", { name: "Your film is ready!" })).toBeVisible({ timeout: 25_000 });
  await expect(page.getByTestId("print")).toHaveClass(/out/);
  await expect(page.getByTestId("print")).toContainText("MOALBOAL");
  // A pixel preview is not a film to post: no share invite.
  await expect(page.getByTestId("share")).toHaveCount(0);
  await page.getByText("The prompt for Gemini").click();
  const prompt = page.getByTestId("prompt");
  await expect(prompt).toContainText("A 4-second vertical 9:16 video. Start from the face");
  await expect(prompt).toContainText("sardines");
  await expect(prompt).toContainText("comic panel");

  const dl = page.waitForEvent("download", { timeout: 20_000 });
  await page.getByRole("button", { name: "Save video" }).click();
  const file = await dl;
  expect(file.suggestedFilename()).toMatch(/^gemini-photobooth-moalboal-comic\.(webm|mp4)$/);

  // Back to another place keeps the face.
  await page.getByRole("button", { name: "Try another place" }).click();
  await expect(page.getByRole("heading", { name: "Pick a place" })).toBeVisible();

  expect(geminiCalls.length).toBeGreaterThan(0); // it tried Gemini first
  // No horizontal scroll at 400px.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
