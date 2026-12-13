// Independent QA for Workshop 0.104 structural layer retention.
// Uses real browser APIs, native Blob/File, native IndexedDB and temporary QA-only data.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

const sourcePath = path.resolve('../Workshop_104.html');
const source = fs.readFileSync(sourcePath, 'utf8');
const hookMarker = 'installWorkspace100();install101();initCaps();';
const deskMarker = 'desk104={refresh,retained,';
if (!source.includes(hookMarker) || !source.includes(deskMarker)) {
  throw new Error('QA instrumentation markers were not found in Workshop_104.html');
}
const hook = [
  hookMarker,
  'window.layerQA104={',
  'get stacks(){return stacks},get active(){return act},get selected(){return stacks[act].sel},',
  'setStep,setActive,addLayer,moveLayer,delLayer,dupLayer,toggleVis,selectLayer,navigateHistory,',
  'rev,changed,flush,rebuildPaintMask,captureProject,',
  'setPixels(index,base,patch){',
  ' const Ly=stacks[act].layers[index];if(!Ly)throw Error("Missing QA layer "+index);',
  ' const c=Ly.sctx;c.globalCompositeOperation="source-over";c.globalAlpha=1;c.clearRect(0,0,N,N);',
  ' c.fillStyle=base;c.fillRect(0,0,N,N);c.fillStyle=patch;c.fillRect(32,32,96,96);c.clearRect(500,500,64,64);',
  ' Ly.origin="paint";Ly.recipe=null;Ly.srcRev=rev();Ly.outKey="";Ly.outC=null;Ly.octx=null;Ly.snapImg=null;',
  ' flush();changed();markProject();',
  '},',
  'setMaskStroke(index){',
  ' const Ly=stacks[act].layers[index];if(!Ly)throw Error("Missing mask QA layer "+index);',
  ' Ly.mask={kind:"paint",inv:false,cols:[],tol:25,soft:0,strokes:[[0,36,0,256,256,128,0]]};',
  ' Ly.holds=null;Ly.pmRev=rev();rebuildPaintMask(Ly);flush();changed();markProject();',
  '},',
  'get dirty(){return projectDirty},get docs(){return desk104?.docs||[]},get current(){return desk104?.current||null},',
  'closeDraftDB(){if(draftDB)draftDB.close()},clearDraftTimer(){clearTimeout(projectTimer)}',
  '};'
].join('');
const instrumented = source
  .replace(deskMarker, 'desk104={get current(){return current},get docs(){return docs},refresh,retained,')
  .replace(hookMarker, hook);
if (instrumented === source) throw new Error('QA instrumentation did not modify the test copy');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'workshop104-layer-qa-'));
const htmlPath = path.join(tempDir, 'Workshop_104_layer_QA.html');
fs.writeFileSync(htmlPath, instrumented);
const browserChannel = process.env.WORKSHOP_BROWSER || 'chrome';
const failures = [];
let context;
let page;
let downloads = 0;

function report(label, ok, detail) {
  const line = (ok ? 'PASS ' : 'FAIL ') + label + (detail ? ' :: ' + detail : '');
  console.log(line);
  if (!ok) failures.push(line);
}
function writeSizedFile(filePath, text, targetBytes) {
  const payload = Buffer.from(text, 'utf8');
  if (payload.length > targetBytes) throw new Error('Fixture payload already exceeds target size');
  const fd = fs.openSync(filePath, 'w');
  try {
    fs.writeSync(fd, payload);
    const spaces = Buffer.alloc(1024 * 1024, 0x20);
    let remaining = targetBytes - payload.length;
    while (remaining > 0) {
      const chunk = spaces.subarray(0, Math.min(remaining, spaces.length));
      fs.writeSync(fd, chunk);
      remaining -= chunk.length;
    }
  } finally {
    fs.closeSync(fd);
  }
  assert.equal(fs.statSync(filePath).size, targetBytes);
}
async function settle() {
  await page.waitForTimeout(120);
  await page.evaluate(() => layerQA104.flush());
}
async function getState() {
  return page.evaluate(() => {
    const S = layerQA104.stacks[0];
    const points = [[0, 0], [40, 40], [530, 530], [900, 900]];
    const pixel = (ctx, p) => Array.from(ctx.getImageData(p[0], p[1], 1, 1).data);
    const layers = S.layers.map(Ly => ({
      label: Ly.label101 || '',
      visible: Ly.vis,
      opacity: Ly.op,
      pixels: points.map(p => pixel(Ly.sctx, p)),
      mask: {
        kind: Ly.mask.kind,
        inverted: Ly.mask.inv,
        strokes: Ly.mask.strokes.map(s => s.slice()),
        alpha: Ly.mC ? [[256, 256], [800, 800]].map(p => Ly.mC.getContext('2d').getImageData(p[0], p[1], 1, 1).data[3]) : null
      }
    }));
    return {
      selected: S.sel,
      order: layers,
      composite: points.map(p => pixel(S.out.getContext('2d'), p))
    };
  });
}
async function switchTab(id) {
  await page.locator('#desk104 [data-doc="' + id + '"]').click();
  await page.waitForFunction(id =>
    document.querySelector('#desk104 [data-doc="' + id + '"]')?.getAttribute('aria-selected') === 'true', id,
    { timeout: 25000 });
  await settle();
}
async function setOpacity(index, value) {
  await page.locator('#lList .lsel[data-i="' + index + '"]').click();
  await page.locator('#lOp').evaluate((el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
  await settle();
}
async function addPaintLayer(expectedCount) {
  await page.locator('#lAdd').click();
  await page.locator('#addKinds [data-add="paint"]').click();
  await page.waitForFunction(n => document.querySelectorAll('#lList li').length === n, expectedCount,
    { timeout: 20000 });
  await settle();
}
async function launch() {
  context = await chromium.launchPersistentContext(tempDir + '-profile', {
    channel: browserChannel,
    headless: true,
    acceptDownloads: true,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  });
  page = context.pages()[0] || await context.newPage();
  page.on('download', () => { downloads++; });
  page.on('dialog', dialog => { dialog.accept().catch(() => {}); });
  page.on('dialog', dialog => { dialog.accept().catch(() => {}); });
  page.on('pageerror', error => failures.push('BROWSER PAGE ERROR :: ' + error.message));
  await page.goto(pathToFileURL(htmlPath).href);
  await page.waitForSelector('#projects:not([inert])', { timeout: 60000 });
  await page.waitForSelector('#glLoading', { state: 'hidden', timeout: 60000 });
  await page.waitForSelector('#lList li', { timeout: 30000 });
  console.log('BROWSER ' + browserChannel + ' ' + (await page.evaluate(() => navigator.userAgent)));
}

async function main() {
  await launch();
  await page.evaluate(() => layerQA104.setStep('pa'));
  await settle();

  const initialCount = await page.locator('#lList li').count();
  assert.equal(initialCount, 1, 'Pattern A starts with one base layer');
  await addPaintLayer(2);
  await addPaintLayer(3);
  await page.evaluate(() => {
    const S = layerQA104.stacks[0];
    S.layers[1].label101 = 'QA Layer A';
    S.layers[2].label101 = 'QA Layer B';
    layerQA104.setPixels(1, '#b51f37', '#ffcc22');
    layerQA104.setPixels(2, '#126bd5', '#20d69b');
  });
  await settle();

  await setOpacity(1, 72);
  await page.locator('#lList .eye[data-i="1"]').click();
  await settle();
  await setOpacity(2, 43);
  await page.locator('#mKind [data-k="paint"]').click();
  await page.evaluate(() => layerQA104.setMaskStroke(2));
  await page.locator('#mInv').check();
  await settle();

  let baseline = await getState();
  report('two generated QA layers carry different RGBA pixels',
    baseline.order[1].pixels[0].join(',') === '181,31,55,255' &&
    baseline.order[2].pixels[0].join(',') === '18,107,213,255',
    'A=' + baseline.order[1].pixels[0].join('/') + '; B=' + baseline.order[2].pixels[0].join('/'));
  report('mask, visibility, opacity and selected index set through editor controls',
    baseline.selected === 2 &&
    baseline.order[1].visible === false && baseline.order[1].opacity === 72 &&
    baseline.order[2].visible === true && baseline.order[2].opacity === 43 &&
    baseline.order[2].mask.kind === 'paint' && baseline.order[2].mask.inverted &&
    baseline.order[2].mask.strokes.length === 1 &&
    baseline.order[2].mask.alpha?.[0] > 0 && baseline.order[2].mask.alpha?.[1] === 0,
    JSON.stringify({ selected: baseline.selected, A: [baseline.order[1].visible, baseline.order[1].opacity],
      B: [baseline.order[2].visible, baseline.order[2].opacity, baseline.order[2].mask] }));

  // Save a second tab copy. Switching between the two projects must not cross-contaminate layer state.
  await page.locator('#desk104 [data-act="copy"]').click();
  await page.waitForFunction(() => layerQA104.docs.length === 2, { timeout: 30000 });
  await settle();
  const tab2 = await page.evaluate(() => String(layerQA104.current.id));
  await switchTab('1');
  const beforeEscape = await getState();

  // Escape-cancel a live painted-mask gesture, not a completed stroke.
  let escapeResult = null;
  try {
    await page.locator('#maskView').scrollIntoViewIfNeeded();
    const rect = await page.locator('#maskView').boundingBox();
    if (!rect || !(await page.locator('#mEdit').isVisible())) throw new Error('Painted mask canvas is not visible');
    const strokesBefore = (await getState()).order[2].mask.strokes.length;
    await page.mouse.move(rect.x + rect.width * 0.34, rect.y + rect.height * 0.39);
    await page.mouse.down();
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await settle();
    const strokesAfter = (await getState()).order[2].mask.strokes.length;
    escapeResult = { strokesBefore, strokesAfter };
    report('Escape cancels an in-progress painted-mask stroke',
      strokesAfter === strokesBefore,
      'repro: pointerdown → Escape → pointerup; strokes ' + strokesBefore + ' → ' + strokesAfter);
    if (strokesAfter !== strokesBefore) {
      await page.evaluate(() => layerQA104.navigateHistory(false));
      await settle();
    }
    report('Escape test cleanup restored the pre-gesture mask',
      JSON.stringify(await getState()) === JSON.stringify(beforeEscape));
  } catch (error) {
    report('Escape cancellation scenario executed', false, error.message);
  }

  // A copy in another tab must still contain the original layer stack and pixel/mask values.
  await switchTab(tab2);
  const copyState = await getState();
  report('tab copy preserves complete layer state',
    JSON.stringify(copyState) === JSON.stringify(beforeEscape),
    'doc ' + tab2 + '; expected three layers and selected index 2');
  await switchTab('1');

  // Reorder B below A, move to the other tab, then return and delete B.
  await page.locator('#lDown').click();
  await settle();
  const reordered = await getState();
  report('reorder changes only the selected stack position and retains layer data',
    reordered.selected === 1 &&
    reordered.order.map(x => x.label).join('|') === '|' + 'QA Layer B|QA Layer A' &&
    reordered.order[1].pixels[0].join(',') === '18,107,213,255' &&
    reordered.order[1].mask.strokes.length === 1 &&
    reordered.order[2].pixels[0].join(',') === '181,31,55,255' &&
    reordered.order[2].visible === false && reordered.order[2].opacity === 72,
    JSON.stringify({ selected: reordered.selected, labels: reordered.order.map(x => x.label),
      Bmask: reordered.order[1].mask, A: [reordered.order[2].visible, reordered.order[2].opacity] }));

  await switchTab(tab2);
  report('other tab remains unchanged after reorder',
    JSON.stringify(await getState()) === JSON.stringify(beforeEscape));
  await switchTab('1');

  await page.locator('#lList .lsel[data-i="1"]').click();
  await page.locator('#lDel').click();
  await settle();
  const deleted = await getState();
  report('delete removes the selected layer and selects the preceding index',
    deleted.selected === 0 && deleted.order.length === 2 &&
    deleted.order[1].label === 'QA Layer A',
    JSON.stringify({ selected: deleted.selected, labels: deleted.order.map(x => x.label) }));

  await switchTab(tab2);
  report('other tab remains unchanged after deletion',
    JSON.stringify(await getState()) === JSON.stringify(beforeEscape));
  await switchTab('1');

  await page.locator('#layersCard .undoBtn').click();
  await settle();
  const undone = await getState();
  report('Undo restores deleted pixels, mask, order, visibility, opacity and selected index',
    JSON.stringify(undone) === JSON.stringify(reordered),
    'selected=' + undone.selected + '; order=' + undone.order.map(x => x.label).join('|'));

  await switchTab(tab2);
  report('Undo in one tab does not alter the other tab',
    JSON.stringify(await getState()) === JSON.stringify(beforeEscape));
  await switchTab('1');

  await page.locator('#layersCard .redoBtn').click();
  await settle();
  report('Redo reapplies the delete and selected index',
    JSON.stringify(await getState()) === JSON.stringify(deleted));

  await page.locator('#layersCard .undoBtn').click();
  await settle();
  const saveExpected = await getState();
  report('second Undo restores non-top selected index before project export',
    JSON.stringify(saveExpected) === JSON.stringify(reordered));

  // Native .workshop download followed by reopening that actual downloaded file.
  const smallDownload = page.waitForEvent('download', { timeout: 30000 });
  await page.locator('#saveProject').click();
  const download = await smallDownload;
  assert.match(download.suggestedFilename(), /\.workshop$/i);
  const downloadedPath = await download.path();
  assert(downloadedPath && fs.statSync(downloadedPath).size > 0);
  const docCountBeforeOpen = await page.evaluate(() => layerQA104.docs.length);
  await page.locator('#projectFile').setInputFiles(downloadedPath);
  await page.waitForFunction(n => layerQA104.docs.length === n + 1 &&
    document.querySelector('#projectStatus').textContent.includes('Открыт проект'),
    docCountBeforeOpen, { timeout: 90000 });
  await settle();
  const reopened = await getState();
  report('native project download and reopen retain pixels, mask, order, visibility, opacity and selected index',
    JSON.stringify(reopened) === JSON.stringify(saveExpected),
    JSON.stringify({ selected: reopened.selected, labels: reopened.order.map(x => x.label),
      opacities: reopened.order.map(x => x.opacity) }));

  // Real filesystem files at the inclusive 64 MiB limit and one byte above it.
  const projectText = await page.evaluate(() => JSON.stringify(layerQA104.captureProject()));
  const limit = 64 * 1024 * 1024;
  const exactPath = path.join(tempDir, 'exact-64MiB.workshop');
  const overPath = path.join(tempDir, 'over-64MiB.workshop');
  writeSizedFile(exactPath, projectText, limit);
  writeSizedFile(overPath, projectText, limit + 1);

  let countBefore = await page.evaluate(() => layerQA104.docs.length);
  await page.locator('#projectFile').setInputFiles(exactPath);
  await page.waitForFunction(n => layerQA104.docs.length === n + 1 &&
    document.querySelector('#projectStatus').textContent.includes('Открыт проект'),
    countBefore, { timeout: 120000 });
  report('actual 64 MiB .workshop file is accepted', fs.statSync(exactPath).size === limit,
    'file bytes=' + fs.statSync(exactPath).size);

  countBefore = await page.evaluate(() => layerQA104.docs.length);
  const activeBeforeOversize = await page.evaluate(() => String(layerQA104.current.id));
  await page.locator('#projectFile').setInputFiles(overPath);
  await page.waitForFunction(() => document.querySelector('#projectStatus').textContent.includes('размер файла .workshop'),
    { timeout: 30000 });
  report('actual 64 MiB + 1 byte .workshop file is rejected before opening',
    fs.statSync(overPath).size === limit + 1 &&
    await page.evaluate(n => layerQA104.docs.length === n &&
      String(layerQA104.current.id) === document.querySelector('#desk104 [aria-selected=true]')?.dataset.doc,
      countBefore) &&
    activeBeforeOversize === await page.evaluate(() => String(layerQA104.current.id)),
    'file bytes=' + fs.statSync(overPath).size + '; status=' + await page.locator('#projectStatus').textContent());

  // A successful save establishes a checkpoint; a native closed-IndexedDB failure must not overwrite it.
  const savedCheckpoint = await getState();
  const savedDocsCount = await page.evaluate(() => layerQA104.docs.length);
  const savedDocsCount = await page.evaluate(() => layerQA104.docs.length);
  await page.locator('#desk104 [data-act="save"]').click();
  await page.waitForFunction(() => !document.querySelector('#desk104 [data-act="restore"]').hidden,
    { timeout: 60000 });
  await settle();
  const savedDownloadCount = downloads;
  await setOpacity(1, 38);
  const dirtyBeforeFailure = await page.evaluate(() => layerQA104.dirty);
  await page.evaluate(() => {
    layerQA104.clearDraftTimer();
    layerQA104.closeDraftDB();
  });
  await page.locator('#desk104 [data-act="save"]').click();
  await page.waitForFunction(() => {
    const status = document.querySelector('#projectStatus').textContent;
    return status.includes('Could not complete') || status.includes('Не удалось выполнить');
  }, { timeout: 30000 });
  await page.evaluate(() => layerQA104.clearDraftTimer());
  const dirtyAfterFailure = await page.evaluate(() => layerQA104.dirty);
  report('IndexedDB transaction failure preserves dirty state and does not download a file',
    dirtyBeforeFailure && dirtyAfterFailure && downloads === savedDownloadCount,
    'dirty ' + dirtyBeforeFailure + ' → ' + dirtyAfterFailure + '; downloads ' + savedDownloadCount + ' → ' + downloads);

  // Reload reopens a fresh native IndexedDB connection. Restore must recover the earlier checkpoint,
  // proving that the failed save did not replace the last successful stored set.
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('#projects:not([inert])', { timeout: 90000 });
  await page.waitForSelector('#glLoading', { state: 'hidden', timeout: 90000 });
  await page.waitForFunction(() => !document.querySelector('#desk104 [data-act="restore"]').hidden,
    { timeout: 60000 });
  await page.locator('#desk104 [data-act="restore"]').click();
  await page.waitForFunction(n => layerQA104.docs.length === n + 1, savedDocsCount, { timeout: 90000 });
  await settle();
  report('failed IndexedDB save did not overwrite previous successful checkpoint',
    JSON.stringify(await getState()) === JSON.stringify(savedCheckpoint));

  console.log('NOT RUN physical GPU :: CI browser is headless SwiftShader, not a hardware-GPU result');
  console.log('QA SUMMARY ' + browserChannel + ' :: ' +
    (failures.length ? failures.length + ' finding(s)' : 'all checks passed'));
  for (const item of failures) console.log('FINDING ' + item);
}

main().catch(error => {
  console.error('LAYER RETENTION HARNESS ERROR', error && error.stack || error);
  failures.push('HARNESS ERROR :: ' + (error && error.message || String(error)));
}).finally(async () => {
  await context?.close().catch(() => {});
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
  try { fs.rmSync(tempDir + '-profile', { recursive: true, force: true }); } catch {}
  if (failures.length) process.exitCode = 1;
  else process.exitCode = 0;
});
