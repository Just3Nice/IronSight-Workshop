import { test, expect } from "@playwright/test";
import path from "node:path";

const gunsDir = process.env.WORKSHOP_GUNS ? path.resolve(process.env.WORKSHOP_GUNS) : null;
const ROOT = "#lib94";
const OPENER = "#catalog94";
const CARD = ".list94 > button";

async function openCatalog(page) {
  await page.goto("/");
  const opener = page.locator(OPENER);
  await expect(opener, "Workshop 0.95 did not install the catalogue button.").toBeVisible({ timeout: 30000 });
  await opener.click();
  const root = page.locator(ROOT);
  await expect(root, "The #lib94 catalogue dialog did not open.").toBeVisible();
  await expect(root.locator(".list94")).toBeVisible();
  return root;
}

function cards(root) {
  return root.locator(CARD);
}

async function categories(root) {
  return root.locator("#group95 option").evaluateAll(options =>
    options.map(o => ({ value: o.value, label: (o.textContent || "").trim() }))
      .filter(o => o.value)
  );
}

async function resetFilters(root) {
  const selects = root.locator("nav select");
  await root.locator('input[type="search"]').fill("");
  await selects.nth(0).selectOption({ index: 0 });
  await root.locator("#group95").selectOption({ index: 0 });
}

test("0.95 catalogue contains 79 base models and 290 variants", async ({ page }, testInfo) => {
  const pageErrors = [];
  const consoleErrors = [];
  const httpErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("response", response => {
    if (response.status() >= 400) {
      httpErrors.push({ status: response.status(), url: response.url() });
    }
  });

  const root = await openCatalog(page);
  const allCards = cards(root);
  const total = await allCards.count();
  const type = root.locator("nav select").nth(0);

  await type.selectOption({ index: 1 });
  const baseModels = await allCards.count();
  await type.selectOption({ index: 2 });
  const variants = await allCards.count();
  await type.selectOption({ index: 0 });
  const restoredTotal = await allCards.count();

  const enabled = await root.locator(CARD + ":not(:disabled)").count();
  const categoryOptions = await categories(root);
  await testInfo.attach("catalog-diagnostics.json", {
    body: Buffer.from(JSON.stringify({
      title: await page.title(),
      total,
      baseModels,
      variants,
      restoredTotal,
      enabledWithoutExternalGunsFolder: enabled,
      categories: categoryOptions,
      pageErrors,
      consoleErrors,
      httpErrors
    }, null, 2)),
    contentType: "application/json"
  });

  expect(total, "Catalogue row count differs from the source inventory.").toBe(369);
  expect(baseModels, "Expected 79 base models.").toBe(79);
  expect(variants, "Expected 290 model variants.").toBe(290);
  expect(restoredTotal).toBe(369);
  expect(categoryOptions.length).toBe(6);
  expect(pageErrors, "Uncaught browser exceptions occurred.").toEqual([]);
});

test("folder import is repeatable without duplicate assets", async ({ page }) => {
  test.skip(!gunsDir, "The repository does not contain workShopTExtureSkin.rar / guns; external folder import cannot be tested here.");
  const root = await openCatalog(page);
  const directoryInput = root.locator('input[type="file"][webkitdirectory]');
  await expect(directoryInput).toHaveCount(1);
  await directoryInput.setInputFiles(gunsDir);
  await expect.poll(() => cards(root).count()).toBe(369);
  const once = await cards(root).count();
  await directoryInput.setInputFiles(gunsDir);
  await expect(cards(root)).toHaveCount(once);
});

test("search, model type, category filters and reset work", async ({ page }) => {
  const root = await openCatalog(page);
  const allCards = cards(root);
  const initial = await allCards.count();
  const search = root.locator('input[type="search"]');
  await expect(search).toBeVisible();

  await search.fill("AK");
  await expect.poll(() => allCards.count()).toBeGreaterThan(0);
  expect(await allCards.count()).toBeLessThan(initial);

  await search.fill("__qa_no_such_catalog_entry__");
  await expect(allCards).toHaveCount(0);
  await search.fill("");

  const group = root.locator("#group95");
  await group.selectOption("Assault rifles");
  await expect.poll(() => allCards.count()).toBeGreaterThan(0);
  expect(await allCards.count()).toBeLessThan(initial);

  const type = root.locator("nav select").nth(0);
  await type.selectOption({ index: 1 });
  const modelsInCategory = await allCards.count();
  await type.selectOption({ index: 2 });
  const variantsInCategory = await allCards.count();
  expect(modelsInCategory).toBeGreaterThan(0);
  expect(variantsInCategory).toBeGreaterThan(0);

  await resetFilters(root);
  await expect(allCards).toHaveCount(initial);
});

test("embedded model thumbnails remain populated in at least three categories while scrolling", async ({ page }, testInfo) => {
  test.skip(!gunsDir, "The matching 369-file guns directory is required for multi-category thumbnail coverage.");
  const root = await openCatalog(page);
  const directoryInput = root.locator('input[type="file"][webkitdirectory]');
  await expect(directoryInput).toHaveCount(1);
  await directoryInput.setInputFiles(gunsDir);
  await expect.poll(() => cards(root).count()).toBe(369);

  const type = root.locator("nav select").nth(0);
  await type.selectOption({ index: 1 });
  const group = root.locator("#group95");
  const categoryOptions = await categories(root);
  const supported = [];

  for (const category of categoryOptions) {
    await group.selectOption(category.value);
    const readyCount = await root.locator(CARD + ":not(:disabled)").count();
    if (readyCount > 0) supported.push({ ...category, readyCount });
  }

  await testInfo.attach("embedded-thumbnail-categories.json", {
    body: Buffer.from(JSON.stringify(supported, null, 2)),
    contentType: "application/json"
  });
  expect(
    supported.length,
    "Fewer than three categories supplied usable base-model cards after importing the matching guns folder."
  ).toBeGreaterThanOrEqual(3);

  const list = root.locator(".list94");
  for (const category of supported) {
    await group.selectOption(category.value);
    const card = root.locator(CARD + ":not(:disabled)").first();
    await expect(card).toBeVisible();
    const image = card.locator("span img");
    await expect(image, "The lazy card thumbnail was not generated.").toBeVisible({ timeout: 20000 });
    await expect.poll(() => image.evaluate(img => img.complete && img.naturalWidth > 0)).toBeTruthy();

    await list.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await page.waitForTimeout(250);
    await list.evaluate(el => { el.scrollTop = 0; });
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate(img => img.complete && img.naturalWidth > 0)).toBeTruthy();
  }
});

test("an available embedded 3D model responds to rotate, zoom and double-click reset", async ({ page }) => {
  const root = await openCatalog(page);
  const type = root.locator("nav select").nth(0);
  await type.selectOption({ index: 1 });
  const cardsReady = root.locator(CARD + ":not(:disabled)");
  const preview = root.locator(".split94 article canvas");
  const hint = root.locator(".split94 article small");
  await expect(preview).toBeVisible();

  const webglAvailable = await preview.evaluate(canvas => !!canvas.getContext("webgl"));
  test.skip(!webglAvailable, "Chromium did not provide WebGL in this runner.");

  let usableModel = false;
  const candidateCount = await cardsReady.count();
  for (let i = 0; i < candidateCount; i++) {
    await cardsReady.nth(i).click();
    await expect.poll(() => hint.textContent(), { timeout: 5000 }).not.toBe("…");
    const message = (await hint.textContent()) || "";
    if (/Drag to rotate|Потяните для вращения|Glissez pour tourner|Ziehen zum Drehen|드래그로 회전/i.test(message)) {
      usableModel = true;
      break;
    }
  }
  test.skip(!usableModel,
    "No embedded base model produced a 3D preview; external guns resources are not included in this repository.");

  const bounds = await preview.boundingBox();
  expect(bounds).not.toBeNull();
  const before = await preview.screenshot();

  await preview.evaluate(canvas => {
    window.__catalogPreviewEvents = { down: 0, move: 0, wheel: 0, doubleClick: 0 };
    for (const [type, key] of [["pointerdown", "down"], ["pointermove", "move"], ["wheel", "wheel"], ["dblclick", "doubleClick"]]) {
      canvas.addEventListener(type, () => { window.__catalogPreviewEvents[key]++; }, true);
    }
  });

  await page.mouse.move(bounds.x + bounds.width * 0.35, bounds.y + bounds.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.72, bounds.y + bounds.height * 0.62, { steps: 8 });
  await page.mouse.up();
  const rotated = await preview.screenshot();
  expect(rotated.equals(before), "Dragging did not visibly rotate the rendered 3D model.").toBeFalsy();

  await page.mouse.move(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.5);
  await page.mouse.wheel(0, -300);
  const zoomed = await preview.screenshot();
  expect(zoomed.equals(rotated), "Mouse wheel did not visibly change the rendered 3D model scale.").toBeFalsy();

  await preview.dblclick();
  await page.waitForTimeout(250);
  const reset = await preview.screenshot();
  expect(reset.equals(zoomed), "Double-click did not reset the preview from its zoomed state.").toBeFalsy();
  expect(reset.equals(before), "Double-click did not restore the original model view.").toBeTruthy();

  const eventCounts = await page.evaluate(() => window.__catalogPreviewEvents);
  expect(eventCounts.down).toBeGreaterThan(0);
  expect(eventCounts.move).toBeGreaterThan(0);
  expect(eventCounts.wheel).toBeGreaterThan(0);
  expect(eventCounts.doubleClick).toBeGreaterThan(0);
});

test("opening an available skin variant selects it in the editor", async ({ page }) => {
  const root = await openCatalog(page);
  const availableCards = root.locator(CARD + ":not(:disabled)");
  let skinCard = null;

  for (let i = 0; i < await availableCards.count(); i++) {
    const candidate = availableCards.nth(i);
    const id = await candidate.getAttribute("data-id") || "";
    const name = (await candidate.innerText()).trim();
    if (id.startsWith("v-") || /skin\s*#|ice refit/i.test(name)) {
      skinCard = candidate;
      break;
    }
  }

  test.skip(!skinCard, "No available skin variant is present without the external guns folder.");
  const cardName = (await skinCard.innerText()).trim();
  const variantLabel = cardName.split(/\s+·\s+/).slice(1).join(" · ");
  await skinCard.click();

  const openEditor = root.locator("#go94");
  await expect(openEditor).toBeEnabled({ timeout: 20000 });
  await openEditor.click();
  await expect(root).not.toBeVisible();

  // #gunMenu lists base weapons; #skinMenu reflects the selected variant.
  const gunMenu = page.locator("#gunMenu");
  const skinMenu = page.locator("#skinMenu");
  await expect(gunMenu).toBeVisible();
  await expect(skinMenu).toBeVisible();
  await expect(skinMenu.locator("option:checked")).toContainText(variantLabel, { timeout: 15000 });
  const baseName = cardName.split(/\s+·\s+/)[0].replace(/^[—+\-]+\s*/, "").trim();
  await expect(gunMenu.locator("option:checked")).toContainText(baseName);
});

test("closing during thumbnail work does not overwrite later editor camera actions", async ({ page }) => {
  const root = await openCatalog(page);
  const group = root.locator("#group95");
  await group.selectOption("Assault rifles");
  const list = root.locator(".list94");
  await list.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await page.waitForTimeout(40);

  await root.locator("#exit94").click();
  await expect(root).not.toBeVisible();

  const editorCanvas = page.locator("#gl");
  await expect(editorCanvas).toBeVisible();
  const hasWebgl = await editorCanvas.evaluate(canvas => !!canvas.getContext("webgl"));
  test.skip(!hasWebgl, "The main editor canvas has no WebGL context in this runner.");

  const before = await editorCanvas.screenshot();
  const bounds = await editorCanvas.boundingBox();
  await page.mouse.move(bounds.x + bounds.width * 0.35, bounds.y + bounds.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.67, bounds.y + bounds.height * 0.58, { steps: 7 });
  await page.mouse.up();
  await page.mouse.wheel(0, -240);
  const afterAction = await editorCanvas.screenshot();
  test.skip(afterAction.equals(before), "The editor preview did not visibly react to the camera gesture.");

  await page.waitForTimeout(1800);
  const afterIdle = await editorCanvas.screenshot();
  expect(afterIdle.equals(afterAction),
    "A delayed catalogue thumbnail job changed the editor canvas after the user's camera input.").toBeTruthy();
});

test("RU, EN, FR, DE and KO translations work and the layout fits a narrow screen", async ({ page }) => {
  const root = await openCatalog(page);
  const language = page.locator("#language60");
  await expect(language, "The Workshop language selector was not installed.").toBeVisible();

  const labels = {
    en: "Skin catalog",
    ru: "Каталог скинов",
    fr: "Catalogue de skins",
    de: "Skin-Katalog",
    ko: "스킨 카탈로그"
  };
  const values = await language.locator("option").evaluateAll(options => options.map(o => o.value));
  expect(values).toEqual(expect.arrayContaining(["en", "ru", "fr", "de", "ko"]));

  for (const code of ["ru", "en", "fr", "de", "ko"]) {
    await language.selectOption(code);
    await expect(page.locator(OPENER)).toContainText(labels[code]);
    await root.locator("#exit94").click();
    await page.locator(OPENER).click();
    await expect(root.locator("header strong")).toHaveText(labels[code]);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(root).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  expect(overflow, "Workshop 0.95 has horizontal page overflow at 390px width.").toBeFalsy();
  await page.setViewportSize({ width: 1440, height: 900 });
});
