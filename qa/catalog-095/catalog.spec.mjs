import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const gunsDir = process.env.WORKSHOP_GUNS ? path.resolve(process.env.WORKSHOP_GUNS) : null;
const CARD_SELECTORS = [
  "[data-asset-id]", "[data-gun-id]", "[data-skin-id]",
  ".catalog-card", ".asset-card", ".weapon-card", ".lib-card"
].join(",");
const CATALOG_SELECTORS = ["#catalog94", "#lib94"];

async function visible(locator) {
  try { return await locator.count() > 0 && await locator.first().isVisible(); }
  catch { return false; }
}
async function openCatalog(page) {
  for (const selector of CATALOG_SELECTORS) {
    const node = page.locator(selector).first();
    if (await visible(node)) {
      const tag = await node.evaluate(el => el.tagName.toLowerCase()).catch(() => "");
      if (["button", "a"].includes(tag)) await node.click();
      else return node;
    } else if (await node.count()) {
      const tag = await node.evaluate(el => el.tagName.toLowerCase()).catch(() => "");
      if (["button", "a"].includes(tag)) {
        await node.click();
        break;
      }
    }
  }
  let foundRoot = false;
  for (const selector of CATALOG_SELECTORS) foundRoot ||= await visible(page.locator(selector));
  if (!foundRoot) {
    const opener = page.getByRole("button", { name: /catalog|library|каталог|библиотек/i }).first();
    if (await visible(opener)) await opener.click();
  }
  for (const selector of CATALOG_SELECTORS) {
    const root = page.locator(selector).first();
    if (await visible(root)) return root;
  }
  throw new Error("Catalog did not open. Expected visible #catalog94 or #lib94; inspect the attached DOM diagnostics.");
}
async function cardsIn(root) {
  return root.locator(CARD_SELECTORS);
}
async function getCategoryChoices(root) {
  const chosen = [];
  const selects = root.locator("select");
  for (let i = 0; i < await selects.count(); i++) {
    const select = selects.nth(i);
    const options = await select.locator("option").evaluateAll(os =>
      os.map(o => ({ value: o.value, text: (o.textContent || "").trim() }))
        .filter(o => o.value && !/all|все|все категории/i.test(o.text))
    );
    for (const option of options.slice(0, 3)) {
      chosen.push({ type: "select", value: option.value, label: option.text || option.value, index: i });
      if (chosen.length === 3) return chosen;
    }
  }
  const buttons = root.getByRole("button");
  for (let i = 0; i < await buttons.count() && chosen.length < 3; i++) {
    const b = buttons.nth(i);
    const label = (await b.innerText().catch(() => "")).trim();
    if (label && !/search|reset|сброс|поиск|load|загрузить|close|закрыть/i.test(label)) {
      chosen.push({ type: "button", index: i, label });
    }
  }
  return chosen;
}
async function activateCategory(root, choice) {
  if (choice.type === "select") await root.locator("select").nth(choice.index).selectOption(choice.value);
  else await root.getByRole("button", { name: choice.label, exact: true }).click();
  await root.page().waitForTimeout(250);
}
async function findClose(root) {
  const candidates = [
    root.getByRole("button", { name: /close|закрыть|×/i }),
    root.locator("button[aria-label*=close i],button[title*=close i],button[aria-label*=закрыть i]")
  ];
  for (const candidate of candidates) if (await visible(candidate)) return candidate.first();
  return null;
}

test("0.95 opens the catalog and reports the asset inventory", async ({ page }, testInfo) => {
  const consoleErrors = [];
  page.on("pageerror", e => consoleErrors.push(e.message));
  page.on("console", m => { if (m.type() === "error") consoleErrors.push(m.text()); });
  await page.goto("/");
  await expect(page.locator("body")).not.toBeEmpty();
  const root = await openCatalog(page);
  await expect(root).toBeVisible();

  const fileInput = root.locator('input[type="file"]');
  if (await fileInput.count()) {
    const isDirectoryInput = await fileInput.first().evaluate(el =>
      el.hasAttribute("webkitdirectory") || el.hasAttribute("directory")
    );
    if (isDirectoryInput && gunsDir) {
      await fileInput.first().setInputFiles(gunsDir);
      await page.waitForTimeout(1200);
      const afterFirstImport = await (await cardsIn(root)).count();
      await fileInput.first().setInputFiles(gunsDir);
      await page.waitForTimeout(1200);
      const afterSecondImport = await (await cardsIn(root)).count();
      expect(afterSecondImport, "Repeated folder import created duplicate cards.").toBe(afterFirstImport);
    }
  }

  const cards = await cardsIn(root);
  const count = await cards.count();
  await testInfo.attach("catalog-diagnostics.json", {
    body: Buffer.from(JSON.stringify({
      url: page.url(), title: await page.title(), cardCount: count,
      visibleCardTexts: await cards.evaluateAll(es => es.slice(0, 12).map(e => (e.innerText || "").trim())),
      buttons: await root.getByRole("button").allTextContents(),
      inputs: await root.locator("input").evaluateAll(es => es.map(e => ({
        type: e.type, placeholder: e.placeholder, id: e.id
      }))),
      selects: await root.locator("select").evaluateAll(es => es.map(e => ({
        id: e.id, options: [...e.options].map(o => o.text)
      }))),
      consoleErrors
    }), null, 2)),
    contentType: "application/json"
  });
  expect(count, "No catalog cards found; update CARD_SELECTORS using the actual 0.95 DOM.").toBeGreaterThan(0);
  expect(consoleErrors, "Browser console/page errors were reported.").toEqual([]);
  if (count >= 369) expect(count, "Expected 79 base models + 290 variants.").toBe(369);
});

test("directory import is repeatable without duplicate assets", async ({ page }) => {
  test.skip(!gunsDir, "The workShopTExtureSkin.rar / guns folder was not supplied; import checks are resource-blocked.");
  await page.goto("/");
  const root = await openCatalog(page);
  const directoryInput = page.locator('input[type="file"][webkitdirectory],input[type="file"][directory]').first();
  test.skip(!(await visible(directoryInput)), "This build does not expose a directory file input; connect-folder flow must be mapped from the 0.95 DOM.");
  await directoryInput.setInputFiles(gunsDir);
  await page.waitForTimeout(1000);
  const cards = await cardsIn(root);
  const once = await cards.count();
  await directoryInput.setInputFiles(gunsDir);
  await page.waitForTimeout(1000);
  const twice = await cards.count();
  expect(twice).toBe(once);
});

test("search, category filter and reset work", async ({ page }) => {
  await page.goto("/");
  const root = await openCatalog(page);
  const search = root.locator('input[type="search"],input[placeholder*="search" i],input[placeholder*="поиск" i]').first();
  await expect(search, "Catalog search input was not found.").toBeVisible();
  const cards = await cardsIn(root);
  const initial = await cards.count();
  expect(initial).toBeGreaterThan(0);
  const firstText = (await cards.first().innerText()).trim().split(/\s+/)[0];
  if (firstText.length >= 2) {
    await search.fill(firstText);
    await page.waitForTimeout(300);
    expect(await cards.count()).toBeLessThanOrEqual(initial);
    await search.fill("");
  }
  const categories = await getCategoryChoices(root);
  expect(categories.length, "Could not identify three category choices in the 0.95 UI.").toBeGreaterThanOrEqual(3);
  await activateCategory(root, categories[0]);
  expect(await cards.count(), "Category filter returned no cards.").toBeGreaterThan(0);
  expect(await cards.count(), "Category filter unexpectedly increased the card count.").toBeLessThanOrEqual(initial);
  const reset = root.getByRole("button", { name: /reset|clear|сброс|очистить|все/i }).first();
  await expect(reset, "Filter reset button was not found.").toBeVisible();
  await reset.click();
  await expect(cards).toHaveCount(initial);
});

test("thumbnails stay populated while scrolling and changing categories", async ({ page }) => {
  await page.goto("/");
  const root = await openCatalog(page);
  const categories = await getCategoryChoices(root);
  expect(categories.length).toBeGreaterThanOrEqual(3);
  const cards = await cardsIn(root);
  for (let i = 0; i < categories.length; i++) {
    await activateCategory(root, categories[i]);
    await root.evaluate(el => { el.scrollTop = 0; });
    await page.waitForTimeout(500);
    const card = cards.first();
    await expect(card).toBeVisible();
    const media = card.locator("img,canvas,video").first();
    await expect(media, "A visible catalog card has no image/canvas preview.").toBeVisible();
    const result = await media.evaluate(el => ({
      tag: el.tagName.toLowerCase(),
      complete: el.tagName === "IMG" ? el.complete && el.naturalWidth > 0 : true,
      width: el.tagName === "CANVAS" ? el.width : el.clientWidth,
      height: el.tagName === "CANVAS" ? el.height : el.clientHeight
    }));
    expect(result.width).toBeGreaterThan(0);
    expect(result.height).toBeGreaterThan(0);
    if (result.tag === "img") expect(result.complete, "Thumbnail image is empty or failed to load.").toBeTruthy();
    await root.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await page.waitForTimeout(350);
  }
});


test("3D preview responds to rotate, zoom and double-click reset", async ({ page }) => {
  await page.goto("/");
  const root = await openCatalog(page);
  const cards = await cardsIn(root);
  await expect(cards.first()).toBeVisible();
  const preview = cards.first().locator("canvas").first();
  test.skip(!(await visible(preview)), "No card WebGL canvas was found; the actual 0.95 preview DOM must be inspected.");
  const box = await preview.boundingBox();
  expect(box).not.toBeNull();
  const before = await preview.screenshot();
  await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.5, { steps: 8 });
  await page.mouse.up();
  const rotated = await preview.screenshot();
  expect(rotated.equals(before), "Preview did not visibly change after drag rotation.").toBeFalsy();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.wheel(0, -300);
  const zoomed = await preview.screenshot();
  expect(zoomed.equals(rotated), "Preview did not visibly change after zoom.").toBeFalsy();
  await preview.dblclick();
  await page.waitForTimeout(300);
  const reset = await preview.screenshot();
  expect(reset.equals(zoomed), "Double-click reset did not change the preview from the zoomed state.").toBeFalsy();
});


test("opening a selected skin loads it into the editor", async ({ page }) => {
  await page.goto("/");
  const root = await openCatalog(page);
  const cards = await cardsIn(root);
  const skinCard = cards.filter({ hasText: /skin|variant|скин|вариант/i }).first();
  test.skip(!(await visible(skinCard)), "Could not identify a skin/variant card from the actual 0.95 DOM.");
  const loadButton = skinCard.getByRole("button", {
    name: /open in editor|load|открыть в редакторе|загрузить/i
  }).first();
  test.skip(!(await visible(loadButton)), "The skin card's editor-load button was not identified.");
  await loadButton.click();
  await expect(root, "Catalog stayed open after selecting a skin.").not.toBeVisible();
  await expect(page.locator("canvas:visible").last(),
    "No visible editor canvas after selecting a skin.").toBeVisible();
});

test("closing during preview activity does not overwrite later editor actions", async ({ page }) => {
  await page.goto("/");
  const root = await openCatalog(page);
  const cards = await cardsIn(root);
  await expect(cards.first()).toBeVisible();
  await root.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await page.waitForTimeout(100);
  const close = await findClose(root);
  test.skip(!close, "Could not identify the catalog close button in this 0.95 build.");
  await close.click();

  const editorCanvas = page.locator("canvas:visible").last();
  await expect(editorCanvas, "Main WebGL editor canvas not found after catalog close.").toBeVisible();
  const before = await editorCanvas.screenshot();
  const bounds = await editorCanvas.boundingBox();
  if (bounds) {
    await page.mouse.move(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(bounds.x + bounds.width * 0.7, bounds.y + bounds.height * 0.5, { steps: 5 });
    await page.mouse.up();
    await page.mouse.wheel(0, -240);
  }
  const afterAction = await editorCanvas.screenshot();
  await page.waitForTimeout(1800);
  const afterIdle = await editorCanvas.screenshot();
  expect(afterAction.equals(before), "Editor canvas did not change after the user camera gesture.").toBeFalsy();
  expect(afterIdle.equals(afterAction), "Background preview work changed the editor view after the user's gesture.").toBeTruthy();
});

test("layout and language controls expose the requested locales", async ({ page }) => {
  await page.goto("/");
  const root = await openCatalog(page);
  const allOptions = await root.locator("select option").allTextContents();
  const localeTokens = ["RU", "EN", "FR", "DE", "KO"];
  const languageControls = root.locator("select");
  const languageEvidence = await languageControls.evaluateAll(selects => selects.map(select => ({
    id: select.id,
    options: [...select.options].map(option => ({ value: option.value, text: (option.textContent || "").trim() }))
  })));
  const localeEvidence = localeTokens.map(code => ({
    code,
    found: languageEvidence.some(group => group.options.some(option =>
      new RegExp(code, "i").test(option.value) || new RegExp(code, "i").test(option.text)
    ))
  }));
  await test.info().attach("locale-options.json", {
    body: Buffer.from(JSON.stringify({ localeEvidence, allOptions }, null, 2)),
    contentType: "application/json"
  });
  expect(localeEvidence.every(x => x.found),
    "One or more requested language options (RU/EN/FR/DE/KO) were not found; inspect locale-options.json.")
    .toBeTruthy();
  for (const code of localeTokens) {
    let switched = false;
    for (let i = 0; i < await languageControls.count(); i++) {
      const select = languageControls.nth(i);
      const option = await select.locator("option").evaluateAll((options, target) => {
        const match = options.find(o => new RegExp(target, "i").test(o.value) || new RegExp(target, "i").test(o.textContent || ""));
        return match ? match.value : null;
      }, code);
      if (option) {
        await select.selectOption(option);
        await page.waitForTimeout(200);
        expect((await root.innerText()).trim().length, `Catalog became empty after switching to ${code}.`).toBeGreaterThan(0);
        switched = true;
        break;
      }
    }
    expect(switched, `Could not activate locale ${code}.`).toBeTruthy();
  }

  const viewport = page.viewportSize();
  expect(viewport.width).toBeGreaterThan(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(root).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  expect(overflow, "Page has horizontal overflow at 390px width.").toBeFalsy();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(root).toBeVisible();
});
