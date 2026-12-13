// Independent Surface-layer retention and storage QA for Workshop 0.104.
// Uses the real 4K canvas, native browser Blob/File/IndexedDB APIs, and temporary QA-only data.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

const repoHtml = path.resolve('../Workshop_104.html');
const source = fs.readFileSync(repoHtml, 'utf8');
const marker = 'installWorkspace100();install101();initCaps();';
const deskMarker = 'desk104={refresh,retained,';
if (!source.includes(marker) || !source.includes(deskMarker)) {
  throw new Error('Workshop 0.104 QA instrumentation markers not found');
}
const instrumented = source
  .replace(deskMarker, 'desk104={get current(){return current},get docs(){return docs},refresh,retained,')
  .replace(marker, marker +
    'window.layerQA104={startPaint,currentSurface,strokeStart,strokeEnd,paint,captureProject,' +
    'get dirty(){return projectDirty},get docs(){return desk104?.docs||[]},get current(){return desk104?.current||null},' +
    'closeDraftDB(){if(draftDB)draftDB.close()},clearDraftTimer(){clearTimeout(projectTimer)}};');
if (instrumented === source) throw new Error('QA instrumentation did not modify the temporary copy');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'workshop104-surface-qa-'));
const htmlPath = path.join(tempDir, 'Workshop_104_surface_QA.html');
const profilePath = tempDir + '-profile';
fs.writeFileSync(htmlPath, instrumented);

const browserChannel = process.env.WORKSHOP_BROWSER || 'chrome';
const findings = [];
let context;
let page;
let downloads = 0;

function report(label, ok, detail) {
  const line = (ok ? 'PASS ' : 'FAIL ') + label + (detail ? ' :: ' + detail : '');
  console.log(line);
  if (!ok) findings.push(line);
}
function writeSizedFile(filePath, jsonText, targetBytes) {
  const payload = Buffer.from(jsonText, 'utf8');
  if (payload.length > targetBytes) throw new Error('JSON fixture exceeds requested file size');
  const fd = fs.openSync(filePath, 'w');
  try {
    let offset = 0;
    while (offset < payload.length) offset += fs.writeSync(fd, payload, offset, payload.length - offset);
    const padding = Buffer.alloc(1024 * 1024, 0x20);
    let remaining = targetBytes - payload.length;
    while (remaining > 0) {
      const block = padding.subarray(0, Math.min(remaining, padding.length));
      let written = 0;
      while (written < block.length) written += fs.writeSync(fd, block, written, block.length - written);
      remaining -= block.length;
    }
  } finally {
    fs.closeSync(fd);
  }
  assert.equal(fs.statSync(filePath).size, targetBytes);
}
function sameModel(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}
async function settle() {
  await page.waitForTimeout(100);
}
async function click(selector) {
  await page.locator(selector).click();
  await settle();
}
async function setControl(id, value, eventName) {
  await page.locator('#' + id).evaluate((el, args) => {
    if (el.type === 'checkbox') el.checked = !!args.value;
    else el.value = String(args.value);
    el.dispatchEvent(new Event(args.eventName, { bubbles: true }));
  }, { value, eventName: eventName || 'change' });
  await settle();
}
async function startPaint() {
  await page.evaluate(() => layerQA104.startPaint());
  await settle();
}
async function tab(id) {
  await page.locator('#desk104 [data-doc="' + id + '"]').click();
  await page.waitForFunction(id =>
    document.querySelector('#desk104 [data-doc="' + id + '"]')?.getAttribute('aria-selected') === 'true',
    id, { timeout: 30000 });
  await startPaint();
}
async function stroke(color, x, y) {
  await page.evaluate(args => {
    const q = layerQA104;
    q.strokeStart();
    if (!q.paint.c) throw new Error('strokeStart did not select a canvas');
    const ctx = q.paint.c.getContext('2d');
    ctx.fillStyle = args.color;
    ctx.fillRect(args.x, args.y, 8, 8);
    q.paint.box = [args.x, args.y, args.x + 8, args.y + 8];
    q.strokeEnd();
  }, { color, x, y });
  await settle();
}
async function readState() {
  return page.evaluate(() => {
    const surface = layerQA104.currentSurface();
    const points = [[52, 72], [152, 92], [202, 302], [402, 502]];
    const pixel = (canvas, point) => canvas ?
      Array.from(canvas.getContext('2d').getImageData(point[0], point[1], 1, 1).data) : null;
    return {
      selected: surface.selected,
      layers: surface.layers.map(layer => ({
        name: layer.name,
        visible: layer.visible,
        opacity: layer.opacity,
        pixels: points.map(point => pixel(layer.canvas, point)),
        maskPixels: layer.mask ? points.map(point => pixel(layer.mask, point)) : null,
        inverted: !!layer.inverted,
        bypass: !!layer.bypass
      }))
    };
  });
}
async function readHistory() {
  return page.evaluate(() => ({
    undo: layerQA104.paint.undo.length,
    redo: layerQA104.paint.redo.length,
    dirty: layerQA104.dirty
  }));
}
async function launch() {
  context = await chromium.launchPersistentContext(profilePath, {
    channel: browserChannel,
    headless: true,
    acceptDownloads: true,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  });
  page = context.pages()[0] || await context.newPage();
  page.setDefaultTimeout(90000);
  page.on('download', () => { downloads++; });
  page.on('dialog', dialog => { dialog.accept().catch(() => {}); });
  page.on('pageerror', error => findings.push('PAGE ERROR :: ' + error.message));
  await page.goto(pathToFileURL(htmlPath).href);
  await page.waitForSelector('#projects:not([inert])', { timeout: 90000 });
  await page.waitForSelector('#glLoading', { state: 'hidden', timeout: 90000 });
  console.log('BROWSER ' + browserChannel + ' :: ' + await page.evaluate(() => navigator.userAgent));
}
async function main() {
  await launch();

  // Create a second blank document so tab switching tests a real isolated session.
  await click('#desk104 [data-act="new"]');
  await page.waitForFunction(() => layerQA104.docs.length === 2, undefined, { timeout: 30000 });
  await tab('2');
  const otherTabBaseline = await readState();
  await tab('1');

  // Two distinct 4K Surface layers, plus a painted mask on the upper layer.
  await setControl('inkName', 'Sea');
  await stroke('rgb(62,42,57)', 48, 68);
  await click('#inkAdd');
  await setControl('inkName', 'Moon');
  await stroke('rgb(195,42,57)', 148, 88);
  await click('#pTool button[data-pt="hide"]');
  await stroke('rgb(255,42,57)', 198, 298);

  await setControl('maskInvert', true);
  await setControl('maskBypass', true);
  await setControl('inkVisible', false);
  await setControl('inkAlpha', 41, 'input');
  await setControl('inkAlpha', 41, 'change');

  const beforeMove = await readState();
  report('two Surface layers contain different real canvas pixels and an independent mask',
    beforeMove.selected === 1 &&
    beforeMove.layers.length === 2 &&
    beforeMove.layers[0].name === 'Sea' &&
    beforeMove.layers[1].name === 'Moon' &&
    beforeMove.layers[0].pixels[0].join(',') === '62,42,57,255' &&
    beforeMove.layers[1].pixels[1].join(',') === '195,42,57,255' &&
    beforeMove.layers[1].maskPixels?.[2]?.join(',') === '255,42,57,255',
    JSON.stringify({ selected: beforeMove.selected, names: beforeMove.layers.map(x => x.name),
      seaPixel: beforeMove.layers[0].pixels[0], moonPixel: beforeMove.layers[1].pixels[1],
      maskPixel: beforeMove.layers[1].maskPixels?.[2] }));

  report('visibility, opacity, inversion and bypass controls are reflected in the selected layer',
    beforeMove.layers[1].visible === false &&
    beforeMove.layers[1].opacity === 41 &&
    beforeMove.layers[1].inverted &&
    beforeMove.layers[1].bypass,
    JSON.stringify({ visible: beforeMove.layers[1].visible, opacity: beforeMove.layers[1].opacity,
      inverted: beforeMove.layers[1].inverted, bypass: beforeMove.layers[1].bypass }));

  // Escape during an active mask stroke must cancel the preview and preserve redo/history.
  // Temporarily re-enable masking: bypass is intentionally tested later as a retained layer setting.
  await setControl('maskBypass', false);
  const beforeEscapeState = await readState();
  const beforeEscapeHistory = await readHistory();
  await page.evaluate(() => {
    const q = layerQA104;
    q.strokeStart();
    const ctx = q.paint.c.getContext('2d');
    ctx.fillStyle = 'rgb(11,222,133)';
    ctx.fillRect(398, 498, 8, 8);
    q.paint.box = [398, 498, 406, 506];
  });
  await page.keyboard.press('Escape');
  await settle();
  report('Escape cancels an in-progress painted-mask stroke without consuming history',
    sameModel(await readState(), beforeEscapeState) &&
    sameModel(await readHistory(), beforeEscapeHistory),
    'preview on mask canvas → Escape; pixel state and Undo/Redo counts compared');
  await setControl('maskBypass', true);

  // Reorder via the editor control, then switch tabs before continuing.
  await click('#inkLower');
  const ordered = await readState();
  report('reorder preserves pixels, mask and per-layer settings while updating selection',
    ordered.selected === 0 &&
    ordered.layers.map(x => x.name).join('|') === 'Moon|Sea' &&
    ordered.layers[0].pixels[1].join(',') === '195,42,57,255' &&
    ordered.layers[0].maskPixels?.[2]?.join(',') === '255,42,57,255' &&
    ordered.layers[0].visible === false && ordered.layers[0].opacity === 41 &&
    ordered.layers[0].inverted && ordered.layers[0].bypass,
    JSON.stringify({ selected: ordered.selected, names: ordered.layers.map(x => x.name),
      top: ordered.layers[0] }));

  await click('#pUndo');
  const reorderUndone = await readState();
  report('Undo restores the pre-reorder layer order, pixels, mask and selected index',
    sameModel(reorderUndone, beforeMove),
    JSON.stringify({ selected: reorderUndone.selected, names: reorderUndone.layers.map(x => x.name) }));
  await click('#pRedo');
  const reorderRedone = await readState();
  report('Redo reapplies the reordered layer order, pixels, mask and selected index',
    sameModel(reorderRedone, ordered),
    JSON.stringify({ selected: reorderRedone.selected, names: reorderRedone.layers.map(x => x.name) }));

  await tab('2');
  report('second tab remains isolated after reorder', sameModel(await readState(), otherTabBaseline));
  await tab('1');
  report('reordered project survives switching away and back', sameModel(await readState(), ordered));

  // Delete the selected layer, switch tabs, Undo and Redo the structural change.
  await click('#inkDelete');
  const deleted = await readState();
  report('delete removes only the selected layer and leaves the remaining layer intact',
    deleted.selected === 0 && deleted.layers.length === 1 &&
    deleted.layers[0].name === 'Sea' &&
    deleted.layers[0].pixels[0].join(',') === '62,42,57,255',
    JSON.stringify({ selected: deleted.selected, names: deleted.layers.map(x => x.name) }));

  await tab('2');
  report('delete in one tab does not mutate another tab', sameModel(await readState(), otherTabBaseline));
  await tab('1');
  await click('#pUndo');
  const undone = await readState();
  report('Undo restores the removed layer with its pixels, mask, order and settings',
    sameModel(undone, ordered),
    JSON.stringify({ selected: undone.selected, names: undone.layers.map(x => x.name),
      restoredMask: undone.layers[0].maskPixels?.[2] }));

  await tab('2');
  report('Undo in one tab leaves the other tab unchanged', sameModel(await readState(), otherTabBaseline));
  await tab('1');
  await click('#pRedo');
  report('Redo reapplies the structural delete', sameModel(await readState(), deleted));
  await click('#pUndo');
  const saveExpected = await readState();
  report('final Undo restores the reordered two-layer project before export', sameModel(saveExpected, ordered));

  // Native download and real-file reopen. No Blob replacement is installed in this harness.
  const downloadPromise = page.waitForEvent('download', { timeout: 60000 });
  await click('#saveProject');
  const download = await downloadPromise;
  assert.match(download.suggestedFilename(), /\.workshop$/i);
  const downloadedPath = await download.path();
  assert(downloadedPath && fs.statSync(downloadedPath).size > 0);
  const countBeforeReopen = await page.evaluate(() => layerQA104.docs.length);
  await page.locator('#projectFile').setInputFiles(downloadedPath);
  await page.waitForFunction(n => layerQA104.docs.length === n + 1 &&
    document.querySelector('#projectStatus').textContent.includes('Открыт проект'),
    countBeforeReopen, { timeout: 120000 });
  await startPaint();
  const reopened = await readState();
  report('native .workshop export and reopen preserve 4K pixels, mask, order and selected index',
    sameModel(reopened, saveExpected),
    JSON.stringify({ selected: reopened.selected, names: reopened.layers.map(x => x.name) }));

  // Create actual filesystem fixtures at the inclusive limit and one byte over.
  const projectJson = await page.evaluate(() => JSON.stringify(layerQA104.captureProject()));
  const limit = 64 * 1024 * 1024;
  const exactPath = path.join(tempDir, 'exact-64MiB.workshop');
  const overPath = path.join(tempDir, 'over-64MiB.workshop');
  writeSizedFile(exactPath, projectJson, limit);
  writeSizedFile(overPath, projectJson, limit + 1);

  let countBefore = await page.evaluate(() => layerQA104.docs.length);
  await page.locator('#projectFile').setInputFiles(exactPath);
  await page.waitForFunction(n => layerQA104.docs.length === n + 1 &&
    document.querySelector('#projectStatus').textContent.includes('Открыт проект'),
    countBefore, { timeout: 180000 });
  await startPaint();
  report('real 64 MiB .workshop file imports and retains the layer state',
    fs.statSync(exactPath).size === limit && sameModel(await readState(), saveExpected),
    'actual filesystem file bytes=' + fs.statSync(exactPath).size);

  countBefore = await page.evaluate(() => layerQA104.docs.length);
  const activeBeforeOversize = await page.evaluate(() => String(layerQA104.current.id));
  await page.locator('#projectFile').setInputFiles(overPath);
  await page.waitForFunction(() => document.querySelector('#projectStatus').textContent.includes('размер файла .workshop'),
    undefined, { timeout: 60000 });
  const activeAfterOversize = await page.evaluate(() => String(layerQA104.current.id));
  const countAfterOversize = await page.evaluate(() => layerQA104.docs.length);
  report('real 64 MiB + 1 byte file is blocked without opening or switching projects',
    fs.statSync(overPath).size === limit + 1 &&
    countAfterOversize === countBefore &&
    activeAfterOversize === activeBeforeOversize,
    'actual file bytes=' + fs.statSync(overPath).size);

  // Establish a known good tab checkpoint, then force a native IndexedDB transaction failure.
  await startPaint();
  const savedCheckpoint = await readState();
  const savedDocsCount = await page.evaluate(() => layerQA104.docs.length);
  await click('#desk104 [data-act="save"]');
  await page.waitForFunction(() => !document.querySelector('#desk104 [data-act="restore"]').hidden,
    undefined, { timeout: 90000 });
  const downloadsBeforeFailure = downloads;

  await setControl('inkAlpha', 23, 'input');
  await setControl('inkAlpha', 23, 'change');
  const dirtyBeforeFailure = await page.evaluate(() => layerQA104.dirty);
  await page.evaluate(() => {
    layerQA104.clearDraftTimer();
    layerQA104.closeDraftDB();
  });
  await click('#desk104 [data-act="save"]');
  await page.waitForFunction(() => {
    const status = document.querySelector('#projectStatus').textContent;
    return status.includes('Could not complete') || status.includes('Не удалось выполнить');
  }, undefined, { timeout: 60000 });
  await page.evaluate(() => layerQA104.clearDraftTimer());
  const dirtyAfterFailure = await page.evaluate(() => layerQA104.dirty);
  report('IndexedDB failure preserves dirty state and produces no download',
    dirtyBeforeFailure && dirtyAfterFailure && downloads === downloadsBeforeFailure,
    'dirty ' + dirtyBeforeFailure + ' → ' + dirtyAfterFailure +
      '; downloads ' + downloadsBeforeFailure + ' → ' + downloads);

  // Reload opens a fresh IndexedDB connection. Restore must still load the earlier good checkpoint.
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('#projects:not([inert])', { timeout: 120000 });
  await page.waitForSelector('#glLoading', { state: 'hidden', timeout: 120000 });
  await page.waitForFunction(() => !document.querySelector('#desk104 [data-act="restore"]').hidden,
    undefined, { timeout: 90000 });
  await page.locator('#desk104 [data-act="restore"]').click();
  await page.waitForFunction(n => layerQA104.docs.length === n + 1,
    savedDocsCount, { timeout: 120000 });
  await startPaint();
  report('failed save did not overwrite the previous successful checkpoint',
    sameModel(await readState(), savedCheckpoint));

  console.log('NOT RUN physical GPU :: headless CI uses SwiftShader; no hardware GPU claim');
  console.log('QA SUMMARY ' + browserChannel + ' :: ' +
    (findings.length ? findings.length + ' finding(s)' : 'all checks passed'));
  for (const finding of findings) console.log('FINDING ' + finding);
}

main().catch(error => {
  console.error('LAYER RETENTION HARNESS ERROR', error && error.stack || error);
  findings.push('HARNESS ERROR :: ' + (error && error.message || String(error)));
}).finally(async () => {
  await context?.close().catch(() => {});
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
  try { fs.rmSync(profilePath, { recursive: true, force: true }); } catch {}
  process.exitCode = findings.length ? 1 : 0;
});
