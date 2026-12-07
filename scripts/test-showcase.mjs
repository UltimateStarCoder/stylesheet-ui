import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import path from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";

// Run after `expo export --platform web`. Serve the actual exported files to
// Chromium via Playwright so the test needs no running server or external site.
const exportDir = path.resolve(process.argv[2] ?? "apps/docs-app/dist");
const origin = "http://showcase.test";
let browser;
let page;

before(async () => {
  await access(path.join(exportDir, "components/checkbox.html"));
  browser = await chromium.launch();
  page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const name = decodeURIComponent(url.pathname);
    const file = path.resolve(exportDir, "." + (path.extname(name) ? name : name + ".html"));
    if (!file.startsWith(exportDir + path.sep)) return route.abort();
    try {
      await route.fulfill({ path: file });
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      await route.fulfill({ status: 404, body: "" });
    }
  });
});
after(async () => { await browser?.close(); });

const demo = (name) => page.goto(origin + "/components/" + name, { waitUntil: "networkidle" });
const control = (id) => page.getByTestId(id);
const hasState = (id, key, value) => control(id).and(page.locator(`[aria-${key}="${value}"]`)).waitFor();

test("checkbox supports Space, Enter, and pointer input", async () => {
  await demo("checkbox");
  const id = "checkbox-accept-terms";
  await hasState(id, "checked", true);
  await page.getByRole("checkbox", { name: "I accept the terms", exact: true }).press("Space");
  await hasState(id, "checked", false);
  await control(id).press("Enter");
  await hasState(id, "checked", true);
  await control(id).click();
  await hasState(id, "checked", false);
  await hasState("checkbox-checked-disabled", "disabled", true);
  await control("checkbox-checked-disabled").press("Space");
  await hasState("checkbox-checked-disabled", "checked", true);
});

test("radio arrows move selection and focus within the group", async () => {
  await demo("radio");
  await hasState("radio-plan-pro", "checked", true);
  await control("radio-plan-pro").press("ArrowRight");
  await hasState("radio-plan-team", "checked", true);
  await hasState("radio-plan-pro", "checked", false);
  await page.keyboard.press("ArrowDown");
  await hasState("radio-plan-free", "checked", true);
  await hasState("radio-size-md", "checked", true);
  await control("radio-plan-pro").press("Space");
  await hasState("radio-plan-pro", "checked", true);
  await page.keyboard.press("Tab");
  await control("radio-size-md").and(page.locator(":focus")).waitFor();
});

test("a group stays reachable when its selection is cleared or disabled", async () => {
  await demo("radio");
  const pro = control("radio-plan-pro");
  const free = control("radio-plan-free");
  const following = control("radio-size-md");
  // Exercise the same DOM changes a consumer causes by updating checked and
  // disabled props while the group remains mounted.
  await pro.evaluate((node) => node.setAttribute("aria-checked", "false"));
  await following.focus();
  await page.keyboard.press("Shift+Tab");
  await free.and(page.locator(":focus")).waitFor();
  await page.keyboard.press("Tab");
  await following.and(page.locator(":focus")).waitFor();

  await free.evaluate((node) => {
    node.setAttribute("aria-checked", "true");
    node.setAttribute("aria-disabled", "true");
  });
  await page.keyboard.press("Shift+Tab");
  await pro.and(page.locator(":focus")).waitFor();
  await page.keyboard.press("Tab");
  await following.and(page.locator(":focus")).waitFor();
});

test("tab selection follows keyboard navigation and matches the displayed panel", async () => {
  await demo("tabs");
  await hasState("tabs-trigger-account", "selected", true);
  await control("tabs-trigger-account").press("ArrowRight");
  await hasState("tabs-trigger-password", "selected", true);
  await control("tabs-content-password").waitFor();
  await page.keyboard.press("End");
  await control("tabs-content-api").waitFor();
  await page.keyboard.press("Home");
  await control("tabs-content-account").waitFor();
  await page.keyboard.press("Tab");
  await control("tabs-trigger-preview").and(page.locator(":focus")).waitFor();
  await control("tabs-trigger-code").press("Space");
  await hasState("tabs-trigger-code", "selected", true);
  await control("tabs-content-code").waitFor();
});

test("accordion buttons expose expansion as panels open and close", async () => {
  await demo("accordion");
  await hasState("accordion-trigger-shipping", "expanded", true);
  await page.getByRole("button", { name: "Returns", exact: true }).press("Space");
  await hasState("accordion-trigger-shipping", "expanded", false);
  await hasState("accordion-trigger-returns", "expanded", true);
  await control("accordion-content-returns").waitFor();
});

test("Select exposes expansion, the chosen option, and disabled options", async () => {
  await demo("select");
  const id = "select-plan";
  await hasState(id, "expanded", false);
  await page.getByRole("combobox", { name: "Choose a plan", exact: true }).press("ArrowDown");
  await hasState(id, "expanded", true);
  await hasState("select-option-pro", "selected", true);
  await hasState("select-option-ent", "disabled", true);
  await control("select-option-pro").and(page.locator(":focus")).waitFor();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await hasState(id, "expanded", false);
  assert.match(await control(id).innerText(), /Free/);
  await control(id).press("Enter");
  await hasState("select-option-free", "selected", true);
  await page.keyboard.press("Escape");
  await hasState(id, "expanded", false);
});

test("only determinate progress bars expose a numeric value", async () => {
  await demo("progress");
  const id = "progress-height-4";
  await control(id).and(page.getByRole("progressbar", { name: "Progress", exact: true })).waitFor();
  await hasState(id, "valuemin", 0);
  await hasState(id, "valuemax", 100);
  await hasState(id, "valuenow", 40);
  assert.equal(await control("progress-indeterminate").getAttribute("aria-valuenow"), null);
});
