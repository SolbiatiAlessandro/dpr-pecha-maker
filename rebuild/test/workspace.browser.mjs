import assert from "node:assert/strict";
import { chromium } from "playwright";
import fs from "node:fs/promises";
const base = process.env.BASE_URL || "http://127.0.0.1:8766/rebuild/";
const out = new URL("../test-output/modern/", import.meta.url);
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) =>
  d.type() === "beforeunload" ? d.accept() : d.dismiss(),
);
const menu = async (name, item) => {
  await page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("menuitem", { name: item, exact: true }).click();
};
const text = () =>
  page
    .locator(".page-editor")
    .allTextContents()
    .then((a) => a.join(""));
const save = async (
  button = page.getByRole("button", { name: "Save document", exact: true }),
) => {
  const promise = page.waitForEvent("download");
  await button.click();
  const file = await promise;
  return {
    name: file.suggestedFilename(),
    data: JSON.parse(await fs.readFile(await file.path())),
  };
};
try {
  await page.goto(base + "?fixture=formatting");
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator("#font-size").inputValue(), "20");
  assert.equal(
    await page
      .locator(".page-editor")
      .first()
      .evaluate((e) => getComputedStyle(e).color),
    "rgb(0, 0, 0)",
  );
  await page.screenshot({ path: new URL("workspace.png", out).pathname });
  await page.getByRole("button", { name: "Pecha layout", exact: true }).click();
  await page.getByRole("tab", { name: "Body", exact: true }).click();
  await page.screenshot({ path: new URL("layout.png", out).pathname });
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  // Rename followed immediately by Save: focus must commit the name, and saved content must survive.
  await page
    .getByRole("textbox", { name: "Document name", exact: true })
    .fill("Practice text");
  let result = await save();
  assert.equal(result.name, "Practice text.pecha-web");
  assert.equal(result.data.name, "Practice text");
  assert(result.data.html.includes("Bold text"));
  // Save As chooses a new filename; cancelling preserves the current name.
  await menu("File", "Save As...");
  await page
    .getByRole("textbox", { name: "Save as name", exact: true })
    .fill("Renamed copy");
  result = await save(
    page.getByRole("button", { name: "Download copy", exact: true }),
  );
  assert.equal(result.name, "Renamed copy.pecha-web");
  await menu("File", "Save As...");
  await page
    .getByRole("textbox", { name: "Save as name", exact: true })
    .fill("Do not keep");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  assert.equal(
    await page.locator("#window-title").inputValue(),
    "Renamed copy",
  );
  // Ctrl+S from the name field commits its pending change and downloads, rather than saving the HTML page.
  await page
    .getByRole("textbox", { name: "Document name", exact: true })
    .fill("Keyboard save");
  const keyboardDownload = page.waitForEvent("download");
  await page.keyboard.press("Control+s");
  assert.equal(
    (await keyboardDownload).suggestedFilename(),
    "Keyboard save.pecha-web",
  );
  // Toolbar formatting preserves a real selection through pointer focus and can be undone/redone.
  await menu("File", "New");
  await page.getByRole("textbox", { name: "Page 1 text", exact: true }).click();
  await page.keyboard.insertText("Keep this text.");
  await menu("Edit", "Select All");
  await page
    .getByRole("button", { name: "Bold (Ctrl+B)", exact: true })
    .click();
  assert(
    await page
      .locator(".page-editor")
      .evaluate((e) =>
        [...e.querySelectorAll("b,strong,span")].some(
          (n) => getComputedStyle(n).fontWeight === "700",
        ),
      ),
  );
  await page
    .getByRole("button", { name: "Undo (Ctrl+Z)", exact: true })
    .click();
  assert.equal(await text(), "Keep this text.");
  assert.equal(
    await page.locator(".page-editor b,.page-editor strong").count(),
    0,
  );
  await page
    .getByRole("button", { name: "Redo (Ctrl+Shift+Z)", exact: true })
    .click();
  assert(
    await page
      .locator(".page-editor")
      .evaluate((e) =>
        [...e.querySelectorAll("b,strong,span")].some(
          (n) => getComputedStyle(n).fontWeight === "700",
        ),
      ),
  );
  // New → cancel preserves text; New → save downloads before replacing.
  let unloadPrompted = false;
  const denyUnload = async (d) => {
    unloadPrompted = d.type() === "beforeunload";
    await d.dismiss();
  };
  page.removeAllListeners("dialog");
  page.on("dialog", denyUnload);
  await page.reload({ timeout: 3000 }).catch((e) => {
    if (!e.message.includes("ERR_ABORTED") && !e.message.includes("Timeout"))
      throw e;
  });
  assert(unloadPrompted);
  assert.equal(await text(), "Keep this text.");
  page.removeAllListeners("dialog");
  page.on("dialog", (d) =>
    d.type() === "beforeunload" ? d.accept() : d.dismiss(),
  );
  await menu("File", "New");
  assert(await page.locator("#confirm-replace").isVisible());
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  assert.equal(await text(), "Keep this text.");
  await menu("File", "New");
  result = await save(page.locator('#confirm-replace button[value="save"]'));
  assert(result.data.html.includes("Keep this text."));
  await page.waitForFunction(
    () => !document.querySelector(".page-editor").textContent,
  );
  // Opening an existing document is also guarded, including cancelled and invalid uploads.
  await page.getByRole("textbox", { name: "Page 1 text", exact: true }).click();
  await page.keyboard.insertText("Unsaved Tibetan བོད་");
  await page
    .locator("#open-file")
    .setInputFiles({
      name: "test.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Replacement"),
    });
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  assert.equal(await text(), "Unsaved Tibetan བོད་");
  await page
    .locator("#open-file")
    .setInputFiles({
      name: "invalid.pecha-web",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
  await page.waitForFunction(() =>
    document.querySelector("#status").textContent.includes("Native PXP"),
  );
  assert.equal(await text(), "Unsaved Tibetan བོད་");
  await page
    .locator("#open-file")
    .setInputFiles({
      name: "test.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Replacement"),
    });
  await page
    .getByRole("button", { name: "Discard changes", exact: true })
    .click();
  await page.waitForFunction(
    () => document.querySelector(".page-editor").textContent === "Replacement",
  );
  // Even a layout-only edit must prompt; Escape preserves the document and changes.
  await page.getByRole("button", { name: "Page setup", exact: true }).click();
  await page
    .getByRole("spinbutton", { name: "Width (inches)", exact: true })
    .fill("9");
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await menu("File", "New");
  assert(await page.locator("#confirm-replace").isVisible());
  await page.keyboard.press("Escape");
  assert.equal(await text(), "Replacement");
  result = await save();
  assert.equal(result.data.paper.width, 9);
  // Revert restores the last downloaded version and remains undoable.
  await page.getByRole("textbox", { name: "Page 1 text", exact: true }).click();
  await page.keyboard.press("Control+End");
  await page.keyboard.insertText(" Changed");
  await menu("File", "Revert to Saved File");
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  assert((await text()).includes("Changed"));
  await menu("File", "Revert to Saved File");
  await page
    .getByRole("button", { name: "Revert to saved", exact: true })
    .click();
  assert.equal(await text(), "Replacement");
  await page
    .getByRole("button", { name: "Undo (Ctrl+Z)", exact: true })
    .click();
  assert((await text()).includes("Changed"));
  await page
    .getByRole("button", { name: "Redo (Ctrl+Shift+Z)", exact: true })
    .click();
  assert.equal(await text(), "Replacement");
  // Small-screen menus and dialogs remain reachable while document paper retains physical size.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: new URL("mobile-workspace.png", out).pathname,
  });
  assert(
    await page
      .getByRole("button", { name: "Print or save PDF", exact: true })
      .isVisible(),
  );
  await page.getByRole("button", { name: "File", exact: true }).click();
  const bounds = await page.locator(".menu").boundingBox();
  assert(
    bounds.x >= 0 &&
      bounds.x + bounds.width <= 390 &&
      bounds.y + bounds.height <= 844,
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Pecha layout", exact: true }).click();
  await page.getByRole("tab", { name: "Body", exact: true }).click();
  const dialog = await page.locator("#dialog").boundingBox();
  assert(
    dialog.x >= 0 && dialog.x + dialog.width <= 390 && dialog.height <= 820,
  );
  assert(
    await page
      .locator("#dialog")
      .evaluate((d) => d.scrollWidth <= d.clientWidth),
  );
  await page.screenshot({ path: new URL("mobile-layout.png", out).pathname });
  assert.deepEqual(errors, []);
  console.log(
    "PASS: rename/save-as/keyboard-save, formatting/undo/redo, revert, reload protection, save/discard/cancel replacement, invalid open preservation, layout-only guard, mobile menus/dialogs.",
  );
} finally {
  await browser.close();
}
