# Workshop 0.104 — индекс функций для поэтапного аудита

Источник: ветка `feature/studio-104`, commit `34f3e7c5c8f4f6df4c1b7f33fae6e92e6a9b246e`.

Этот индекс автоматически извлекает именованные объявления `function`/`async function`. Он не является доказательством проверки логики каждой функции и не включает все стрелочные функции, методы классов и анонимные callbacks. Нужен как карта покрытия для последовательного ревью.

## Workshop_104.html

Объявлений: 503; async: 86.

- L1270 — `reason102()`
- L1274 — `conflicts102()`
- L1277 — async `previewData102()`
- L1292 — async `read94()`
- L1300 — async `guns103()`
- L1344 — `install94()`
- L1428 — `report()`
- L1429 — async `pick()`
- L1487 — `mode103()`
- L1488 — `refresh103()`
- L1495 — `start103()`
- L1528 — `remember103()`
- L1529 — `matches103()`
- L1539 — `cancelCards()`
- L1540 — `showCard()`
- L1544 — async `pump()`
- L1605 — `draw()`
- L1630 — async `importFolder100()`
- L1663 — `surface103()`
- L1854 — `textures103()`
- L1857 — `makeTex()`
- L1871 — `nmFromDiffuse()`
- L1887 — `matrix103()`
- L1897 — `preview94()`
- L1902 — `shader()`
- L1917 — `matrices()`
- L1927 — `draw()`
- L1943 — `reset()`
- L1949 — `buf()`
- L1981 — async `readZip98()`
- L2007 — `sheet98()`
- L2032 — `frame98()`
- L2042 — async `texture98()`
- L2062 — async `prepare98()`
- L2071 — `parsePCF96()`
- L2073 — `take()`
- L2074 — `count()`
- L2076 — `str()`
- L2079 — `key()`
- L2081 — `val()`
- L2099 — `compile96()`
- L2101 — `walk()`
- L2128 — `particles96()`
- L2160 — `vtf97()`
- L2165 — `size()`
- L2204 — `vmt97()`
- L2216 — `style97()`
- L2226 — `sprite97()`
- L2245 — `match97()`
- L2248 — `styleSpec97()`
- L2257 — async `importFiles97()`
- L2281 — `hasMatte99()`
- L2292 — `additive99()`
- L2301 — `hidden99()`
- L2307 — `shade99()`
- L2320 — `install96()`
- L2373 — async `readArchive()`
- L2387 — `paint()`
- L2421 — `refresh()`
- L2430 — `time()`
- L2455 — `loop()`
- L2473 — async `pick()`
- L2484 — `filter()`
- L2497 — async `loadSystems()`
- L2521 — `installPalette94()`
- L2541 — `use()`
- L2552 — `lang()`
- L2603 — `planWorkshopImport()`
- L2659 — `installWorkshopImport()`
- L2714 — `normalizedPiece()`
- L2719 — `mapZonesBetween()`
- L2739 — `reportResources()`
- L2756 — `saveWorkshopFile()`
- L2766 — `pieceBounds()`
- L2777 — `installBatchTransfer()`
- L2796 — `invalidate()`
- L2804 — `updateCount()`
- L2810 — `render()`
- L2891 — `label90()`
- L2930 — `classify91()`
- L2945 — `root()`
- L2995 — `decode93()`
- L3001 — `add()`
- L3018 — `frame93()`
- L3022 — `art93()`
- L3044 — `refresh93()`
- L3057 — `install93()`
- L3094 — `translate()`
- L3113 — `rot92()`
- L3117 — `mult92()`
- L3120 — `sphere92()`
- L3134 — `shift92()`
- L3135 — `explode92()`
- L3140 — `center92()`
- L3141 — `fxCenter92()`
- L3147 — `mode92()`
- L3148 — `anchor92()`
- L3162 — `paintHandles92()`
- L3184 — `dragStart92()`
- L3193 — `dragMove92()`
- L3231 — `end92()`
- L3236 — `hit92()`
- L3254 — `controls92()`
- L3276 — `install92()`
- L3323 — `language()`
- L3362 — `edit91()`
- L3366 — `display90()`
- L3387 — `spread91()`
- L3396 — `sync91()`
- L3417 — `install91()`
- L3434 — `tr()`
- L3441 — `flow()`
- L3459 — `place91()`
- L3464 — `toggle90()`
- L3469 — async `mask90()`
- L3485 — `install90()`
- L3502 — `translate()`
- L3511 — async `store()`
- L3516 — async `refresh()`
- L3554 — `positions()`
- L3572 — `editParts()`
- L3580 — `partIcons()`
- L3603 — `partsPanel()`
- L3621 — `sync()`
- L3656 — `open()`
- L3738 — `bytes64()`
- L3743 — `objMesh()`
- L3770 — `installArt()`
- L3786 — `render()`
- L3792 — `path()`
- L3797 — `oval()`
- L3798 — `edge()`
- L3860 — `tab()`
- L3883 — `use()`
- L3899 — `copySurface70()`
- L3904 — async `register70()`
- L3910 — async `remove70()`
- L3954 — `makeCharm70()`
- L3956 — `triangle()`
- L3963 — `pt()`
- L3987 — async `standalone70()`
- L4065 — `installModules70()`
- L4073 — async `load()`
- L4084 — async `exportMesh70()`
- L4107 — `separate70()`
- L4118 — `mask()`
- L4127 — `preview()`
- L4132 — `sample()`
- L4136 — async `refresh()`
- L4166 — `installVault()`
- L4175 — async `store()`
- L4184 — async `list()`
- L4208 — async `keep()`
- L4222 — `installAdjust()`
- L4241 — `layerFilter()`
- L4247 — `installAdvancedTools()`
- L4355 — `loadGun()`
- L4380 — async `loadGunsNamed()`
- L4398 — `say()`
- L4433 — `zoneDefault()`
- L4443 — `initialFill100()`
- L4449 — `put100()`
- L4450 — `freshZones100()`
- L4453 — `validZones100()`
- L4458 — `visit100()`
- L4482 — `selectBase100()`
- L4488 — `validBook100()`
- L4495 — `fillZones100()`
- L4503 — `defaultDesign()`
- L4512 — `rng32()`
- L4516 — `lattice()`
- L4529 — `fbm()`
- L4534 — `grid()`
- L4539 — `bil()`
- L4549 — `quant()`
- L4555 — `wrapEach()`
- L4564 — `idxToImage()`
- L4569 — `blobs()`
- L4591 — `voronoi()`
- L4612 — `pickW()`
- L4614 — `renderPattern()`
- L4700 — `fxWarp()`
- L4721 — `boxBlur()`
- L4739 — `fxGrain()`
- L4748 — `applyFx()`
- L4784 — `copyInto()`
- L4788 — `clearTile()`
- L4789 — `fillBackdrop()`
- L4790 — `newLayer()`
- L4798 — `newStack()`
- L4814 — `tuneMatrix()`
- L4829 — `tunePixels()`
- L4840 — `tintPixels()`
- L4849 — `recolor()`
- L4882 — `renderOut()`
- L4897 — `bakeTune()`
- L4904 — `rotateSrc()`
- L4913 — `layerSig()`
- L4919 — `belowSigs()`
- L4926 — `maskCanvas()`
- L4927 — `blur1()`
- L4938 — `colourMaskFor()`
- L4957 — `rebuildPaintMask()`
- L4965 — `drawLayer()`
- L4986 — `composeStack()`
- L5003 — `belowCanvas()`
- L5015 — `flush()`
- L5026 — `abTile()`
- L5039 — `changed()`
- L5051 — `snapLayer()`
- L5065 — `pushUndo()`
- L5072 — `syncUndo()`
- L5080 — async `applyHistory()`
- L5091 — async `navigateHistory()`
- L5118 — `installHistory()`
- L5139 — async `restoreStack()`
- L5167 — `clearGenTimer()`
- L5168 — `drawGenSrc()`
- L5178 — `generate()`
- L5184 — `genChanged()`
- L5193 — `cachedImg()`
- L5194 — async `drawRevivalSrc()`
- L5205 — async `pickRevival()`
- L5216 — `markRevival()`
- L5220 — `drawSolidSrc()`
- L5225 — `setSolid()`
- L5233 — async `loadLayer()`
- L5251 — async `loadStack()`
- L5267 — `tipFor()`
- L5279 — `drawTile()`
- L5291 — `layerView()`
- L5293 — `drawPaint()`
- L5294 — `stamp()`
- L5298 — `spray()`
- L5308 — `fillClear()`
- L5331 — `fillAt()`
- L5342 — `paintInput()`
- L5344 — `startStroke()`
- L5375 — `drawShapes()`
- L5389 — `renderEdits()`
- L5406 — `blendEdges()`
- L5423 — `applyUpload()`
- L5446 — async `readPicture()`
- L5454 — async `onFile()`
- L5462 — `stampMask()`
- L5466 — `maskSeg()`
- L5472 — `replayStroke()`
- L5482 — `maskPoints()`
- L5488 — `mainColoursFor()`
- L5511 — `drawMaskView()`
- L5527 — `toggleMaskColour()`
- L5535 — `maskInput()`
- L5560 — `addPt()`
- L5585 — async `addLayer()`
- L5620 — `dupLayer()`
- L5633 — `delLayer()`
- L5644 — `moveLayer()`
- L5653 — `toggleVis()`
- L5660 — `selectLayer()`
- L5671 — `thumbOf()`
- L5682 — `refreshThumbs()`
- L5692 — `geo()`
- L5698 — `decodeGeometry()`
- L5712 — `zmapFor()`
- L5717 — `zoneCounts()`
- L5719 — `linkedSet()`
- L5730 — `addTri()`
- L5739 — `zonePaths()`
- L5756 — `triGeom()`
- L5765 — `stickerFrame()`
- L5782 — `drawDecal()`
- L5803 — `drawDecalTri()`
- L5821 — `drawSticker()`
- L5859 — `zoneMatrix()`
- L5865 — `bake()`
- L5903 — `requestBake()`
- L5908 — `doBake()`
- L5917 — async `gunTexture()`
- L5935 — `newInk()`
- L5938 — `newSurface()`
- L5943 — `inkSource()`
- L5960 — `masking()`
- L5963 — `syncMaskControls()`
- L5987 — `maskThumbnail()`
- L6002 — `composite()`
- L6025 — `showSurface()`
- L6035 — `updateInk()`
- L6040 — `inkSnapshot()`
- L6044 — `trimInk()`
- L6056 — `recordInk()`
- L6059 — `restoreInk()`
- L6071 — `packMat()`
- L6075 — async `readMat()`
- L6084 — `changeMat()`
- L6090 — `sampleMap()`
- L6095 — `composeMat()`
- L6120 — `refreshMat()`
- L6166 — `syncMat()`
- L6179 — `shelf()`
- L6181 — `add()`
- L6196 — `saveShelf()`
- L6205 — `materialZip()`
- L6225 — async `png()`
- L6244 — `renderInk()`
- L6279 — `editInk()`
- L6289 — async `readAtlas()`
- L6308 — `convertMask()`
- L6327 — async `importInk()`
- L6367 — async `exportInk()`
- L6409 — `moveInk()`
- L6439 — `captureSurfaces()`
- L6450 — async `readSurfaces()`
- L6480 — async `gameTexture()`
- L6493 — async `drawUV()`
- L6538 — async `useFullTexture()`
- L6564 — async `stopFullTexture()`
- L6578 — `viewer103()`
- L6612 — `create103()`
- L6677 — `volume92()`
- L6737 — `cloud93()`
- L6807 — `draw96()`
- L6852 — `light91()`
- L6920 — `noiseCanvas()`
- L6928 — `scratchCanvas()`
- L6952 — `build()`
- L7036 — `inv4()`
- L7055 — `size()`
- L7059 — `matrices()`
- L7068 — `drawFrame()`
- L7104 — `frame()`
- L7119 — `renderPick()`
- L7146 — `pick()`
- L7322 — `zoneUniforms()`
- L7332 — `designChanged()`
- L7342 — `setPieces()`
- L7354 — `selectZone()`
- L7378 — `hoverInfo()`
- L7399 — `setHint()`
- L7414 — `placeSticker()`
- L7437 — `selectStickerAt()`
- L7455 — async `deflate()`
- L7459 — async `inflate()`
- L7477 — `layerRec()`
- L7496 — `stackRec()`
- L7501 — `designObj()`
- L7514 — async `currentCode()`
- L7519 — `parseMask()`
- L7540 — `parseLayer()`
- L7576 — `parseStack()`
- L7582 — `parseDesign()`
- L7635 — async `parseCode()`
- L7653 — async `applyCode()`
- L7668 — `queueCode()`
- L7669 — `codeBlockers()`
- L7676 — async `showCode()`
- L7691 — `showFrom()`
- L7704 — `drawMini()`
- L7707 — `syncTuneUI()`
- L7715 — `syncGenUI()`
- L7724 — `syncUploadUI()`
- L7729 — `swatchRow()`
- L7742 — `drawSwatches()`
- L7748 — `syncSolidUI()`
- L7758 — `syncBlendMaskUI()`
- L7770 — `syncMaskUI()`
- L7788 — `renderMaskSwatches()`
- L7798 — `renderMaskInfo()`
- L7806 — `layerDesc()`
- L7815 — `renderLayerList()`
- L7846 — `syncLayerUI()`
- L7847 — `renderLayerNote()`
- L7854 — `setTab()`
- L7864 — `setActive()`
- L7874 — `setStep()`
- L7891 — `zoneLabel()`
- L7892 — `renderZones()`
- L7944 — `materialSample()`
- L7965 — `installFinishes()`
- L7981 — `renderFinish()`
- L7995 — `renderStickers()`
- L8049 — `stkEdit()`
- L8056 — `syncBlendUI()`
- L8061 — `designRange()`
- L8074 — `baseOf()`
- L8081 — `syncSkinMenu()`
- L8106 — `syncGunMenu()`
- L8112 — async `selectGun()`
- L8156 — `layerRange()`
- L8166 — `fillGunMenu()`
- L8182 — async `refreshGunIndex()`
- L8210 — `projectPNG()`
- L8225 — `captureProject()`
- L8245 — `requireProject()`
- L8248 — async `decodeProjectImage()`
- L8254 — async `projectCanvas()`
- L8262 — async `prepareProject()`
- L8327 — async `openProject()`
- L8370 — async `draftStore()`
- L8387 — `showDraft()`
- L8391 — async `saveDraft()`
- L8402 — `markProject()`
- L8410 — `downloadProject()`
- L8418 — async `readProject()`
- L8442 — `install104()`
- L8477 — `refresh()`
- L8501 — `snap()`
- L8507 — async `load()`
- L8516 — async `activate()`
- L8528 — async `run()`
- L8542 — `compare()`
- L8556 — async `save()`
- L8567 — async `restore()`
- L8600 — `initProjects()`
- L8623 — `init()`
- L8921 — `flowLoop()`
- L8932 — `renderStickersList()`
- L8949 — `lbProblem()`
- L8960 — `scaled()`
- L8961 — `jpegUnder()`
- L8967 — async `savePng()`
- L8997 — async `startPaint()`
- L9016 — `paintNote()`
- L9031 — `stencilFrame()`
- L9037 — `drawStencil()`
- L9045 — `previewStencil()`
- L9064 — `readStampFile()`
- L9072 — async `checkPlacement()`
- L9080 — `lockPlacement()`
- L9125 — `closeStencil()`
- L9188 — `projectStencil()`
- L9260 — `stopPaint()`
- L9274 — `strokeStart()`
- L9285 — `grow()`
- L9293 — `dabAt()`
- L9336 — `strokeTo()`
- L9352 — `strokeEnd()`
- L9370 — `swapStroke()`
- L9404 — `syncFullNote()`
- L9415 — async `sendIt()`
- L9462 — `itemCard()`
- L9477 — async `tryOnGun()`
- L9501 — `renderMine()`
- L9533 — async `loadUser()`
- L9537 — async `renderReview()`
- L9576 — async `decide()`
- L9591 — `voteButton()`
- L9604 — `renderGallery()`
- L9629 — `watch()`
- L9635 — async `loadMine()`
- L9645 — async `loadGallery()`
- L9649 — `initLauncher()`
- L9665 — async `initCaps()`
- L9706 — `tr60()`
- L9720 — `installLanguage()`
- L9725 — `target()`
- L9730 — `visit()`
- L9742 — `watch()`
- L9743 — `apply()`
- L9803 — `labels100()`
- L9808 — `resourceDB100()`
- L9815 — async `resource100()`
- L9835 — `installCache100()`
- L9842 — `render()`
- L9848 — `attach()`
- L9852 — async `run()`
- L9877 — `textureInfo100()`
- L9883 — `statistics100()`
- L9891 — `inspect100()`
- L9902 — `show()`
- L9910 — async `draw()`
- L9943 — `installWorkspace100()`
- L10086 — `finishGenerator101()`
- L10091 — `storeLayer101()`
- L10097 — `snapshot101()`
- L10101 — `equal101()`
- L10111 — `copySource101()`
- L10114 — `replaceStacks101()`
- L10123 — `validateSet101()`
- L10137 — async `prepareStacks101()`
- L10158 — `mapImages101()`
- L10168 — `pack101()`
- L10170 — `add()`
- L10180 — async `readBank101()`
- L10183 — `unpack()`
- L10206 — `installBank101()`
- L10210 — async `nextPatterns101()`
- L10221 — `switchPatterns101()`
- L10230 — `transfer101()`
- L10244 — async `copy()`
- L10263 — `installLight101()`
- L10281 — `opened()`
- L10289 — `lang()`
- L10296 — `background101()`
- L10313 — `guard102()`
- L10338 — `split101()`
- L10352 — `installStage101()`
- L10383 — `refresh()`
- L10393 — `focus()`
- L10423 — `manageFX101()`
- L10442 — `install101()`
- L10456 — `install80()`
- L10483 — async `open()`
- L10499 — `draw()`

## studio104/tabs.js

Объявлений: 9; async: 5.

- L2 — `install104()`
- L37 — `refresh()`
- L61 — `snap()`
- L67 — async `load()`
- L76 — async `activate()`
- L88 — async `run()`
- L102 — `compare()`
- L116 — async `save()`
- L127 — async `restore()`

## studio104/state.js

Объявлений: 2; async: 0.

- L2 — `guard102()`
- L27 — `split101()`

## studio104/build.py

Объявлений: 5; async: 4.

- L12 — `initProjects()`
- L16 — async `openProject()`
- L16 — async `openProject()`
- L20 — async `draftStore()`
- L20 — async `draftStore()`

## studio104/recovery.cjs

Объявлений: 3; async: 1.

- L4 — `probe()`
- L23 — `recordFrame()`
- L43 — async `cycle()`

## studio104/browser.cjs

Объявлений такого вида не найдено.

## studio104/smoke.cjs

Объявлений: 1; async: 1.

- L38 — async `main()`

## pcf99/zip98.js

Объявлений: 1; async: 1.

- L2 — async `readZip98()`

## pcf99/parser.js

Объявлений: 9; async: 0.

- L1 — `parsePCF96()`
- L3 — `take()`
- L4 — `count()`
- L6 — `str()`
- L9 — `key()`
- L11 — `val()`
- L29 — `compile96()`
- L31 — `walk()`
- L58 — `particles96()`

## pcf99/material.js

Объявлений: 4; async: 0.

- L2 — `vtf97()`
- L7 — `size()`
- L46 — `vmt97()`
- L58 — `style97()`

## pcf99/draw.js

Объявлений: 1; async: 0.

- L42 — `draw96()`

## pcf99/assets.js

Объявлений: 8; async: 1.

- L2 — `sprite97()`
- L21 — `match97()`
- L24 — `styleSpec97()`
- L31 — async `importFiles97()`
- L55 — `hasMatte99()`
- L66 — `additive99()`
- L75 — `hidden99()`
- L81 — `shade99()`

## studio103/zip.js

Объявлений: 1; async: 1.

- L2 — async `guns103()`

## studio103/library.js

Объявлений: 5; async: 0.

- L34 — `mode103()`
- L35 — `refresh103()`
- L42 — `start103()`
- L75 — `remember103()`
- L76 — `matches103()`

## studio100/cache.js

Объявлений: 6; async: 2.

- L2 — `resourceDB100()`
- L9 — async `resource100()`
- L29 — `installCache100()`
- L36 — `render()`
- L42 — `attach()`
- L46 — async `run()`

## studio100/assets.js

Объявлений: 8; async: 1.

- L2 — `sprite97()`
- L21 — `match97()`
- L24 — `styleSpec97()`
- L33 — async `importFiles97()`
- L57 — `hasMatte99()`
- L68 — `additive99()`
- L77 — `hidden99()`
- L83 — `shade99()`

## studio101/patterns.js

Объявлений: 18; async: 4.

- L5 — `finishGenerator101()`
- L10 — `storeLayer101()`
- L16 — `snapshot101()`
- L20 — `equal101()`
- L30 — `copySource101()`
- L33 — `replaceStacks101()`
- L42 — `validateSet101()`
- L56 — async `prepareStacks101()`
- L77 — `mapImages101()`
- L87 — `pack101()`
- L89 — `add()`
- L99 — async `readBank101()`
- L102 — `unpack()`
- L125 — `installBank101()`
- L129 — async `nextPatterns101()`
- L140 — `switchPatterns101()`
- L149 — `transfer101()`
- L163 — async `copy()`

## studio102/catalog.js

Объявлений: 3; async: 1.

- L11 — `reason102()`
- L15 — `conflicts102()`
- L18 — async `previewData102()`

## studio103/recovery.js

Объявлений: 2; async: 0.

- L2 — `viewer103()`
- L36 — `create103()`

