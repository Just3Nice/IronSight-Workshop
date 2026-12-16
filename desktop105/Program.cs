using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Text.Json;

internal static class Program
{
    [STAThread]
    static int Main(string[] args)
    {
        if (args.Length != 0 && (args.Length != 2 || args[0] != "--smoke-test"))
            return 2;
        ApplicationConfiguration.Initialize();
        using var window = new WorkshopWindow(args.Length == 2 ? Path.GetFullPath(args[1]) : null);
        Application.Run(window);
        return window.ExitCode;
    }
}

internal sealed class WorkshopWindow : Form
{
    private const string Host = "workshop105.test";
    private readonly WebView2 view = new() { Dock = DockStyle.Fill };
    private bool ready;
    private readonly string? reportPath;
    private readonly System.Windows.Forms.Timer smokeTimeout = new() { Interval = 290000 };
    private bool finished;
    private readonly System.Windows.Forms.Timer memoryTimer = new() { Interval = 1000 };
    private readonly System.Diagnostics.Stopwatch memoryClock = new();
    private readonly List<object> memorySamples = new();
    private CoreWebView2Environment? smokeEnvironment;
    private string? runtimeVersion;
    private string? smokeDocument;
    private readonly int catalogShard;
    private readonly bool localImportAudit;
    public int ExitCode { get; private set; }

    public WorkshopWindow(string? reportPath)
    {
        this.reportPath = reportPath;
        var shardValue = reportPath == null ? null : Environment.GetEnvironmentVariable("WORKSHOP105_CATALOG_SHARD");
        catalogShard = -1;
        localImportAudit = reportPath != null && Environment.GetEnvironmentVariable("WORKSHOP105_LOCAL_IMPORT_AUDIT") == "1";
        if (localImportAudit && shardValue != null) throw new ArgumentException("Local import audit requires a separate non-sharded run.");
        if (localImportAudit) smokeTimeout.Interval = 1190000;
        if (shardValue != null)
        {
            if (!int.TryParse(shardValue, out var shard) || shard < 0 || shard > 3)
                throw new ArgumentException("WORKSHOP105_CATALOG_SHARD must be 0 through 3.");
            catalogShard = shard;
            smokeTimeout.Interval = 590000;
        }
        ExitCode = reportPath == null ? 0 : 1;
        smokeTimeout.Tick += (_, _) => FinishSmoke(false, null, "Desktop smoke test timed out.");
        memoryTimer.Tick += (_, _) => SampleMemory();
        Text = "IronSight Workshop 105 - Test";
        Width = 1440;
        Height = 900;
        MinimumSize = new Size(800, 600);
        Controls.Add(view);
        Shown += async (_, _) =>
        {
            if (reportPath != null) smokeTimeout.Start();
            await StartAsync();
        };
        FormClosing += (_, e) =>
        {
            if (reportPath == null && ready && e.CloseReason == CloseReason.UserClosing &&
                MessageBox.Show(this, "Save your project before closing. Close Workshop?",
                    Text, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes)
                e.Cancel = true;
        };
    }

    private static bool Local(string value) =>
        Uri.TryCreate(value, UriKind.Absolute, out var uri) &&
        uri.Scheme == "https" && uri.Host == Host && uri.IsDefaultPort;

    private async Task StartAsync()
    {
        try
        {
            var folder = Path.Combine(AppContext.BaseDirectory, "content");
            if (!File.Exists(Path.Combine(folder, "Workshop_105.html")))
                throw new FileNotFoundException("Editor content is missing. Run Build-Workshop105.ps1.");
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "IronSightWorkshop", "105-test", "WebView2");
            if (reportPath != null)
                profile = Path.Combine(Path.GetTempPath(), "Workshop105-smoke-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(profile);
            var env = await CoreWebView2Environment.CreateAsync(userDataFolder: profile);
            runtimeVersion = env.BrowserVersionString;
            await view.EnsureCoreWebView2Async(env);
            if (IsDisposed) return;
            var core = view.CoreWebView2;
            if (reportPath != null)
            {
                smokeEnvironment = env;
                memoryClock.Start();
                SampleMemory();
                memoryTimer.Start();
            }
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsWebMessageEnabled = false;
            core.Settings.AreDevToolsEnabled = true;
            core.SetVirtualHostNameToFolderMapping(Host, folder, CoreWebView2HostResourceAccessKind.DenyCors);
            core.NavigationStarting += (_, e) => { if (!Local(e.Uri)) e.Cancel = true; };
            core.NewWindowRequested += (_, e) => { e.Handled = true; };
            core.PermissionRequested += (_, e) => { e.State = CoreWebView2PermissionState.Deny; };
            core.ProcessFailed += (_, e) =>
            {
                if (reportPath != null) FinishSmoke(false, null, "WebView2 process failed: " + e.ProcessFailedKind);
            };
            core.NavigationCompleted += async (_, e) =>
            {
                if (!e.IsSuccess)
                {
                    if (reportPath != null) FinishSmoke(false, null, "Navigation failed: " + e.WebErrorStatus);
                    else MessageBox.Show(this, "Editor navigation failed: " + e.WebErrorStatus, Text);
                    return;
                }
                ready = true;
                if (reportPath != null && !finished)
                    await ProbeAsync(core);
            };
            var document = "Workshop_105.html";
            if (reportPath != null)
            {
                // The editor is an IIFE. Insert the probe in its lexical scope in a disposable
                // smoke-only copy, never in the normal distribution HTML or persistent profile.
                var html = File.ReadAllText(Path.Combine(folder, document));
                const string anchor = "installWorkspace100();install101();initCaps();";
                var at = html.IndexOf(anchor, StringComparison.Ordinal);
                if (at < 0 || html.IndexOf(anchor, at + anchor.Length, StringComparison.Ordinal) >= 0)
                    throw new InvalidOperationException("Smoke injection anchor missing or ambiguous.");
                document = "Workshop_105-smoke-" + Guid.NewGuid().ToString("N") + ".html";
                smokeDocument = Path.Combine(folder, document);
                html = html.Insert(at + anchor.Length, "\nwindow.__workshop105CatalogShard = " + catalogShard.ToString(System.Globalization.CultureInfo.InvariantCulture) + ";\nwindow.__workshop105LocalImportAudit = " + (localImportAudit ? "true" : "false") + ";\nwindow.__workshop105Smoke = () => " + SmokeProbe + ";\n");
                File.WriteAllText(smokeDocument, html);
            }
            core.Navigate("https://" + Host + "/" + document);
        }
        catch (Exception ex)
        {
            if (IsDisposed) return;
            if (reportPath != null)
            {
                FinishSmoke(false, null, ex.Message);
                return;
            }
            MessageBox.Show(this, "Could not open Workshop 105. Ensure Microsoft Edge WebView2 Runtime is installed.\n\n" +
                ex.Message, Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }

    // Diagnostic only: sampled process memory, not a leak verdict or an acceptance threshold.
    // The smoke profile is unique, so GetProcessInfos refers to this WebView2 environment.
    private void SampleMemory()
    {
        if (smokeEnvironment == null) return;
        var elapsedMs = memoryClock.ElapsedMilliseconds;
        try
        {
            using var host = System.Diagnostics.Process.GetCurrentProcess();
            var processes = new List<object>();
            long workingSetBytes = 0, privateBytes = 0;
            int unavailable = 0;
            var seen = new HashSet<int>();
            foreach (var info in smokeEnvironment.GetProcessInfos())
            {
                if (!seen.Add(info.ProcessId)) continue;
                try
                {
                    using var process = System.Diagnostics.Process.GetProcessById(info.ProcessId);
                    var ws = process.WorkingSet64;
                    var pb = process.PrivateMemorySize64;
                    workingSetBytes += ws;
                    privateBytes += pb;
                    processes.Add(new { pid = info.ProcessId, kind = info.Kind.ToString(), workingSetBytes = ws, privateBytes = pb });
                }
                catch (Exception) { unavailable++; }
            }
            memorySamples.Add(new { elapsedMs, hostWorkingSetBytes = host.WorkingSet64, hostPrivateBytes = host.PrivateMemorySize64,
                webViewWorkingSetBytes = workingSetBytes, webViewPrivateBytes = privateBytes, unavailable, processes });
        }
        catch (Exception ex) { memorySamples.Add(new { elapsedMs, error = ex.GetType().Name }); }
    }

    // Executed within the editor IIFE in the smoke-only document.
    private const string SmokeProbe = """
            (async () => {
              const deadline = Date.now() + 30000;
              const delay = ms => new Promise(r => setTimeout(r, ms));
              const el = id => document.getElementById(id);
              while (Date.now() < deadline && (!el('glLoading')?.hidden || document.readyState !== 'complete'))
                await delay(200);
              const checks = {
                origin: location.origin === 'https://workshop105.test',
                editor: document.readyState === 'complete' && ['gl','projects','guns','saveProject','spinBtn'].every(id => !!el(id)),
                loadingFinished: el('glLoading')?.hidden === true,
                noGpuWarning: el('noGL')?.hidden === true,
                webgl: false, localStorage: false, indexedDB: false, opt90: false,
                galleryResource: false, galleryInitialized: false, gameModelsDialog: false, skinCatalogDialog: false,
                catalogEmbeddedPreview: false, catalogThumbnails: false, catalogMissingDisabled: false,
                catalogFolderRejectsInvalid: false, catalogZipRejectsInvalid: false,
                catalogReadyGate: false, catalogCloseReset: false
              };
              let renderer = null, vendor = null, storageError = null;
              try {
                const gl = el('gl')?.getContext('webgl');
                checks.webgl = !!gl && !gl.isContextLost() && gl.drawingBufferWidth > 0 && gl.drawingBufferHeight > 0;
                if (checks.webgl) {
                  const ext = gl.getExtension('WEBGL_debug_renderer_info');
                  renderer = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
                  vendor = gl.getParameter(ext ? ext.UNMASKED_VENDOR_WEBGL : gl.VENDOR);
                }
              } catch (e) {}
              const key = 'workshop105-smoke-' + Date.now();
              try {
                localStorage.setItem(key, 'ok');
                checks.localStorage = localStorage.getItem(key) === 'ok';
                localStorage.removeItem(key);
                await new Promise((resolve, reject) => {
                  const req = indexedDB.open(key, 1);
                  req.onupgradeneeded = () => req.result.createObjectStore('probe');
                  req.onerror = () => reject(req.error);
                  req.onsuccess = () => {
                    const db = req.result;
                    const tx = db.transaction('probe', 'readwrite');
                    const store = tx.objectStore('probe');
                    store.put('ok', 'key');
                    const read = store.get('key');
                    read.onsuccess = () => { checks.indexedDB = read.result === 'ok'; };
                    tx.oncomplete = () => { db.close(); indexedDB.deleteDatabase(key); resolve(); };
                    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
                  };
                });
              } catch (e) { storageError = String(e); }
              try { checks.opt90 = (await fetch('./opt90.js', {cache:'no-store'})).ok; } catch (e) {}
              try { checks.galleryResource = (await fetch('./gallery90.js', {cache:'no-store'})).ok; } catch (e) {}
              const catalog = {gameRows: 0, gameVisibleRows: 0, skinVisibleRows: 0, gunsIndexPresent: false};
              let catalogError = null;
              try {
                const pack = window.pack80;
                catalog.gameRows = Array.isArray(pack?.[0]) ? pack[0].length : 0;
                checks.galleryInitialized = catalog.gameRows > 0 && !!el('open80') && !!el('catalog94');
                if (checks.galleryInitialized) {
                  el('open80').click();
                  const game = el('collection80');
                  const search = el('search80');
                  if (game?.open && search) {
                    search.value = String(pack[0][0][0]).replaceAll('_', ' ');
                    search.dispatchEvent(new Event('input', {bubbles:true}));
                    catalog.gameVisibleRows = game.querySelectorAll('#grid80 button[data-model]').length;
                    checks.gameModelsDialog = catalog.gameVisibleRows > 0;
                  }
                  // Independent Game Models inventory and payload audit; not a render or fidelity claim.
                  const gameShard=window.__workshop105CatalogShard;
                  if(game?.open && Number.isInteger(gameShard) && gameShard>=0 && gameShard<4) {
                    checks.gameModelsInventory=false; checks.gameModelsPayloadShard=false;
                    const [rows,geometry,images]=pack;
                    const audit={shard:gameShard,total:rows.length,expected:0,passed:0,failed:[],categories:[],samples:[]};
                    catalog.gameAudit=audit;
                    const nav=game.querySelector('nav');
                    const grid=game.querySelector('#grid80');
                    const keys=()=>Array.from(grid.querySelectorAll('button[data-model]'),b=>b.dataset.model).sort();
                    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
                    search.value=''; search.dispatchEvent(new Event('input',{bubbles:true}));
                    nav.children[0].click();
                    const expectedKeys=rows.map(r=>r[0]).sort();
                    const allMatch=same(keys(),expectedKeys);
                    for(let cat=0;cat<8;cat++){
                      nav.children[cat+1].click();
                      const expected=rows.filter(r=>r[1]===cat).map(r=>r[0]).sort();
                      audit.categories.push({cat,expected:expected.length,actual:keys().length,match:same(keys(),expected)});
                    }
                    nav.children[0].click();
                    const generatedIds=rows.map(([key,cat])=>(cat>=4?'mod90-':'game80-')+key.replace(/ /g,'-'));
                    audit.uniqueIds=new Set(generatedIds).size;
                    checks.gameModelsInventory=rows.length===563 && allMatch && audit.uniqueIds===563 &&
                      audit.categories.every(x=>x.match) && audit.categories.reduce((n,x)=>n+x.expected,0)===563;
                    const targets=rows.map((row,index)=>({row,index})).filter(x=>x.index%4===gameShard);
                    audit.expected=targets.length;
                    const geometryCache=new Map(),imageCache=new Map();
                    const readGeometry=async gi=>{
                      if(!Number.isInteger(gi)||gi<0||gi>=geometry.length) throw Error('geometry reference out of range');
                      if(!geometryCache.has(gi)){
                        const stream=new Blob([b64buf(geometry[gi])]).stream().pipeThrough(new DecompressionStream('deflate'));
                        const model=await new Response(stream).json();
                        const decoded=decodeGeometry(model);
                        if(!Array.isArray(model.pieces)||!model.pieces.length||!(decoded.nTri>0)||!Number.isFinite(decoded.L)||!(decoded.L>0)) throw Error('invalid decoded geometry');
                        geometryCache.set(gi,decoded.nTri);
                      }
                      return geometryCache.get(gi);
                    };
                    const readImage=async src=>{
                      if(typeof src!=='string'||!src.startsWith('data:image/')) throw Error('invalid image reference');
                      const img=new Image();img.src=src;await img.decode();
                      if(!(img.naturalWidth>0&&img.naturalHeight>0)) throw Error('empty decoded image');
                      return [img.naturalWidth,img.naturalHeight];
                    };
                    for(const {row,index} of targets){
                      const [key,cat,gi,ti,thumb]=row;
                      const item={index,key,cat,gi,ti};
                      try{
                        if(typeof key!=='string'||!key||!Number.isInteger(cat)||cat<0||cat>7) throw Error('invalid catalog row');
                        item.triangles=await readGeometry(gi);
                        if(!Number.isInteger(ti)||ti<0||ti>=images.length) throw Error('texture reference out of range');
                        if(!imageCache.has(ti)) imageCache.set(ti,await readImage(images[ti]));
                        item.texture=imageCache.get(ti);
                        item.thumbnail=await readImage(thumb);
                        audit.passed++;
                      }catch(e){item.error=String(e);audit.failed.push({index,key,error:item.error});}
                      audit.samples.push(item);
                    }
                    checks.gameModelsPayloadShard=audit.expected===(gameShard<3?141:140) &&
                      audit.samples.length===audit.expected && audit.passed===audit.expected && audit.failed.length===0;
                  }
                  if (game?.open) el('exit80').click();
                  el('catalog94').click();
                  const skin = el('lib94');
                  if (skin?.open) {
                    catalog.skinVisibleRows = skin.querySelectorAll('.list94 button').length;
                    checks.skinCatalogDialog = catalog.skinVisibleRows > 0;
                    // Verify actual preview output, not merely presence of metadata.
                    const waitFor = async (predicate, ms = 10000) => {
                      const until = Date.now() + ms;
                      do { if (predicate()) return true; await delay(100); } while (Date.now() < until);
                      return false;
                    };
                    const search = skin.querySelector('input[type=search]');
                    const canvas = skin.querySelector('article canvas');
                    const scope = skin.querySelector('#filters103 select');
                    const find = id => [...skin.querySelectorAll('.list94 button')].find(b => b.dataset.id === id);
                    const filter = value => { search.value = value; search.dispatchEvent(new Event('input', {bubbles:true})); };
                    const pixels = () => {
                      const copy = document.createElement('canvas'); copy.width = 160; copy.height = 80;
                      const ctx = copy.getContext('2d'); ctx.drawImage(canvas,0,0,160,80);
                      const data = ctx.getImageData(0,0,160,80).data;
                      let covered = 0, colours = new Set();
                      for (let i=0;i<data.length;i+=4) if(data[i+3]>0) {
                        covered++; colours.add((data[i]<<16)|(data[i+1]<<8)|data[i+2]);
                      }
                      return {covered, colours:colours.size};
                    };
                    catalog.enabledRows = skin.querySelectorAll('.list94 button:enabled').length;
                    catalog.disabledRows = skin.querySelectorAll('.list94 button:disabled').length;
                    catalog.previews = [];
                    let earlyOpen = false;
                    const gate = el('go94');
                    const gateObserver = new MutationObserver(()=>{
                      if(!gate.disabled && canvas.dataset.ready !== skin.querySelector('.list94 .active')?.dataset.id) earlyOpen = true;
                    });
                    gateObserver.observe(gate,{attributes:true,attributeFilter:['disabled']});
                    for (const id of ['qbz95','v-m4a1-ice']) {
                      filter(id);
                      const button = find(id);
                      const sample = {id, available:!!button && !button.disabled, ready:false, thumbnail:false};
                      if(sample.available) {
                        button.scrollIntoView({block:'nearest'}); button.click();
                        sample.ready = await waitFor(()=>canvas.dataset.ready === id);
                        if(sample.ready) {
                          sample.pixels = pixels();
                          sample.facts = el('facts103').textContent;
                          sample.openEnabled = !el('go94').disabled;
                          el('controls103').querySelector('[data-l103=raw]').click();
                          sample.rawPixels = pixels();
                          el('controls103').querySelector('[data-l103=light]').click();
                        }
                        sample.thumbnail = await waitFor(()=> {
                          const img = button.querySelector('img');
                          return !!img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0;
                        });
                      }
                      catalog.previews.push(sample);
                    }
                    checks.catalogEmbeddedPreview = catalog.previews.every(x=>x.available && x.ready && x.openEnabled &&
                      x.pixels?.covered>0 && x.pixels?.colours>1 && x.rawPixels?.covered>0 && x.rawPixels?.colours>1 &&
                      /[1-9][0-9]* × [1-9][0-9]*.*[1-9][0-9]* △/.test(x.facts));
                    checks.catalogThumbnails = catalog.previews.every(x=>x.thumbnail);
                    checks.catalogReadyGate = !earlyOpen && catalog.previews.every(x=>x.ready && x.openEnabled);
                    gateObserver.disconnect();
                    filter('m93r');
                    checks.catalogMissingDisabled = !!find('m93r') && find('m93r').disabled;
                    const folder = skin.querySelector('input[webkitdirectory]');
                    const bad = new DataTransfer(); bad.items.add(new File(['invalid'],'m93r.js'));
                    folder.files = bad.files; folder.dispatchEvent(new Event('change',{bubbles:true}));
                    const folderDone = await waitFor(()=>!el('folder94').disabled && !el('zip103').disabled);
                    scope.value='err'; scope.dispatchEvent(new Event('change',{bubbles:true}));
                    checks.catalogFolderRejectsInvalid = folderDone && !!find('m93r') && find('m93r').disabled;
                    const archive = el('archive103'), zipData = new DataTransfer();
                    zipData.items.add(new File(['invalid ZIP'],'invalid.zip',{type:'application/zip'}));
                    archive.files=zipData.files; archive.dispatchEvent(new Event('change',{bubbles:true}));
                    const zipDone = await waitFor(()=>!el('zip103').disabled && !el('folder94').disabled);
                    catalog.invalidZipMessage = skin.querySelector('footer').textContent;
                    checks.catalogZipRejectsInvalid = zipDone && /Check the ZIP and file versions|Проверьте ZIP и версии файлов|Vérifiez le ZIP|ZIP und Dateiversionen|ZIP과 파일 버전/.test(catalog.invalidZipMessage);
                    filter('qbz95');
                    el('exit94').click();
                    checks.catalogCloseReset = await waitFor(()=>gate.disabled && !canvas.dataset.ready);
                    // CI-only fixtures from the pinned existing asset branch.
                    const fixture = window.__workshop105LocalImportAudit ? null : await fetch('./ci-guns/guns.zip', {method:'HEAD',cache:'no-store'});
                    if (fixture?.ok) {
                      checks.catalogValidFolder = false; checks.catalogValidZip = false;
                      checks.catalogImportedPreview = false;
                      checks.catalogSharedGeoJson = false; checks.catalogSharedGeoMissing = false;
                      checks.catalogSharedGeoMalformed = false; checks.catalogOpenEditor = false;
                      el('catalog94').click();
                      scope.value='all'; scope.dispatchEvent(new Event('change',{bubbles:true}));
                      filter('m93r');
                      const files = new DataTransfer();
                      const modelResponse = await fetch('./ci-guns/guns/m93r.js');
                      if (!modelResponse.ok) throw Error('CI folder fixture missing');
                      files.items.add(new File([await modelResponse.blob()],'m93r.js'));
                      folder.files=files.files; folder.dispatchEvent(new Event('change',{bubbles:true}));
                      const imported = await waitFor(()=>!el('folder94').disabled && !!find('m93r') && !find('m93r').disabled,30000);
                      if (imported) {
                        find('m93r').click();
                        checks.catalogValidFolder = await waitFor(()=>canvas.dataset.ready==='m93r' && !gate.disabled);
                        if (checks.catalogValidFolder) {
                          const m = pixels(); checks.catalogValidFolder = m.covered>0 && m.colours>1;
                        }
                      }
                      filter('acr');
                      const zipResponse = await fetch('./ci-guns/guns.zip');
                      if (!zipResponse.ok) throw Error('CI ZIP fixture missing');
                      const zipFiles = new DataTransfer();
                      zipFiles.items.add(new File([await zipResponse.blob()],'guns.zip',{type:'application/zip'}));
                      archive.files=zipFiles.files; archive.dispatchEvent(new Event('change',{bubbles:true}));
                      const complete = await waitFor(()=>!el('zip103').disabled && !el('folder94').disabled,180000);
                      filter('');
                      catalog.realAssets = {complete, enabled:skin.querySelectorAll('.list94 button:enabled').length,
                        disabled:skin.querySelectorAll('.list94 button:disabled').length, samples:[]};
                      checks.catalogValidZip = complete && catalog.realAssets.enabled===369 && catalog.realAssets.disabled===0;
                      for (const id of ['acr','v-acr-33133']) {
                        filter(id); const b=find(id);
                        const sample={id,ready:false};
                        if(b && !b.disabled) {
                          b.scrollIntoView({block:'nearest'}); b.click();
                          sample.ready=await waitFor(()=>canvas.dataset.ready===id && !gate.disabled,15000);
                          if(sample.ready){sample.pixels=pixels();sample.facts=el('facts103').textContent;}
                        }
                        catalog.realAssets.samples.push(sample);
                      }
                      checks.catalogImportedPreview=catalog.realAssets.samples.every(x=>x.ready && x.pixels?.covered>0 && x.pixels?.colours>1);
                      // Test the separate local JSON fallback without changing catalog metadata or stored assets.
                      const fixtureRow=rows94.find(r=>r.id==='m93r');
                      const original=await read94(fixtureRow,files94.get(fixtureRow.id));
                      const fixtureId='ci-shared-geo105';
                      if(importedModels.has(fixtureId)) throw Error('CI shared geometry fixture collision');
                      const fixtureCanvas=document.createElement('canvas');
                      fixtureCanvas.width=320; fixtureCanvas.height=160;
                      let fixtureRenderer=null;
                      const shared={...original,id:fixtureId,geo:'geo-ci105'};
                      delete shared.parts; delete shared.pieces; delete shared.edge;
                      try {
                        importedModels.set(fixtureId,shared);
                        const loaded=await previewData102({id:fixtureId},()=>null);
                        const exact=['parts','pieces','edge','d'].every(k=>JSON.stringify(loaded[k])===JSON.stringify(original[k]));
                        const triangles=decodeGeometry(loaded).nTri;
                        fixtureRenderer=preview94(fixtureCanvas);
                        const rendered=await fixtureRenderer?.show(loaded,true);
                        const copy=document.createElement('canvas'); copy.width=320; copy.height=160;
                        const ctx=copy.getContext('2d'); ctx.drawImage(fixtureCanvas,0,0);
                        const rgba=ctx.getImageData(0,0,320,160).data;
                        let covered=0; const colours=new Set();
                        for(let i=0;i<rgba.length;i+=4) if(rgba[i+3]){
                          covered++; colours.add((rgba[i]<<16)|(rgba[i+1]<<8)|rgba[i+2]);
                        }
                        catalog.sharedGeo={exact,triangles,covered,colours:colours.size};
                        checks.catalogSharedGeoJson=exact && triangles>0 && !!rendered && covered>0 && colours.size>1;
                        shared.geo='geo-ci105missing';
                        try { await previewData102({id:fixtureId},()=>null); } catch(e) {
                          checks.catalogSharedGeoMissing=e.message==='shape';
                        }
                        shared.geo='geo-ci105malformed';
                        try { await previewData102({id:fixtureId},()=>null); } catch(e) {
                          checks.catalogSharedGeoMalformed=e.message==='shape';
                        }
                      } finally {
                        importedModels.delete(fixtureId);
                        fixtureRenderer?.reset();
                        const context=fixtureCanvas.getContext('webgl');
                        context?.getExtension('WEBGL_lose_context')?.loseContext();
                      }
                      // Exercise the actual Open in editor action after an imported preview.
                      if(canvas.dataset.ready==='v-acr-33133' && !gate.disabled) {
                        gate.click();
                        checks.catalogOpenEditor=await waitFor(()=>!skin.open &&
                          WS.guns[state.gun]?.id==='v-acr-33133' && el('glLoading')?.hidden===true,30000);
                      }
                      // Four disjoint deterministic CI shards; exercise the actual catalog UI.
                      const shard=window.__workshop105CatalogShard;
                      if(Number.isInteger(shard) && shard>=0 && shard<4) {
                        checks.catalogFullRenderShard=false;
                        if(!skin.open) el('catalog94').click();
                        scope.value='all'; scope.dispatchEvent(new Event('change',{bubbles:true}));
                        filter('');
                        const ids=rows94.map(r=>r.id).sort();
                        const listed=[...skin.querySelectorAll('.list94 button')].map(b=>b.dataset.id).sort();
                        const inventory=ids.length===369 && new Set(ids).size===369 &&
                          JSON.stringify(ids)===JSON.stringify(listed);
                        const targets=ids.filter((_,i)=>i%4===shard);
                        const audit={shard,inventory,total:ids.length,expected:targets.length,passed:0,failed:[],samples:[]};
                        catalog.fullRender=audit;
                        const context=canvas.getContext('webgl');
                        const lit=el('controls103').querySelector('[data-l103=light]');
                        const raw=el('controls103').querySelector('[data-l103=raw]');
                        for(const id of targets) {
                          const item={id,ready:false};
                          try {
                            const b=find(id);
                            if(!b || b.disabled) throw Error('unavailable');
                            if(!context || context.isContextLost()) throw Error('context lost');
                            lit.click();
                            const generation=Number(canvas.dataset.generation||0);
                            b.scrollIntoView({block:'nearest'});
                            b.click();
                            item.ready=await waitFor(()=>canvas.dataset.ready===id &&
                              Number(canvas.dataset.generation||0)>generation && !gate.disabled &&
                              skin.querySelector('.list94 .active')?.dataset.id===id,5000);
                            if(!item.ready) throw Error('preview timeout or stale generation');
                            item.facts=el('facts103').textContent;
                            item.lit=pixels();
                            raw.click();
                            item.raw=pixels();
                            lit.click();
                            if(!/[1-9][0-9]* × [1-9][0-9]*.*[1-9][0-9]* △/.test(item.facts))
                              throw Error('invalid dimensions or triangle count');
                            if(!item.lit.covered || !item.raw.covered) throw Error('empty render');
                            // Flat 4x4 source textures may legitimately be monochrome.
                            item.flatSource=/\b4 × 4\b/.test(item.facts);
                            if(!item.flatSource && item.raw.colours<=1)
                              throw Error('unexpected monochrome raw render');
                            if(context.isContextLost() || context.getError()!==context.NO_ERROR)
                              throw Error('WebGL render error');
                            audit.passed++;
                          } catch(e) {
                            item.error=String(e);
                            audit.failed.push(id);
                          } finally {
                            lit.click();
                            audit.samples.push(item);
                          }
                        }
                        checks.catalogFullRenderShard=inventory && targets.length===(shard===0?93:92) &&
                          audit.samples.length===targets.length && audit.passed===targets.length &&
                          audit.failed.length===0;
                      }
                      if(skin.open) el('exit94').click();
                    }
                  }
                }
                // Game Models: independent end-to-end UI selection and actual editor framebuffer capture.
                // Run after existing Skin Catalog gates so these retain their original state/order.
                const renderShard=window.__workshop105CatalogShard;
                if(Number.isInteger(renderShard) && renderShard>=0 && renderShard<4) {
                  checks.gameModelsRenderShard=false;
                  const rows=pack[0], targets=rows.map((row,index)=>({row,index})).filter(x=>x.index%4===renderShard);
                  const audit={shard:renderShard,total:rows.length,expected:targets.length,passed:0,failed:[],samples:[]};
                  catalog.gameRender=audit;
                  const game=el('collection80'), search=el('search80'), gl=el('gl').getContext('webgl');
                  const wait=async(predicate,ms=15000)=>{
                    const until=Date.now()+ms;
                    do {if(predicate())return true;await delay(50);}while(Date.now()<until);
                    return false;
                  };
                  const w=256,h=256, bg=document.createElement('canvas');bg.width=w;bg.height=h;
                  const bgx=bg.getContext('2d',{willReadFrequently:true});
                  // No forced GC: observe natural retention during sequential selections.
                  const memoryStart=performance.now();
                  const memory=()=>{
                    const m=performance.memory;
                    const used=m?.usedJSHeapSize,total=m?.totalJSHeapSize,limit=m?.jsHeapSizeLimit;
                    return {elapsedMs:Math.round(performance.now()-memoryStart),registeredGuns:WS.guns.length,
                      usedJSHeapBytes:Number.isFinite(used)?used:null,totalJSHeapBytes:Number.isFinite(total)?total:null,
                      jsHeapLimitBytes:Number.isFinite(limit)?limit:null};
                  };
                  audit.memory={before:memory(),after:null};
                  viewer.spin(false);
                  // Reuse the exact same UI/render checks for the original shard and the long-session audit.
                  const renderTargets=async(targets,audit,compact=false)=>{
                  for(const {row,index} of targets) {
                    const [key,cat]=row,id=(cat>=4?'mod90-':'game80-')+key.replace(/ /g,'-');
                    const item={index,key,id,cat};
                    try {
                      if(!gl||gl.isContextLost()||!viewer.online103)throw Error('main renderer unavailable');
                      if(!game.open)el('open80').click();
                      if(!game.open||game.hasAttribute('aria-busy'))throw Error('Game Models dialog unavailable or busy');
                      search.value=key.replaceAll('_',' ');search.dispatchEvent(new Event('input',{bubbles:true}));
                      const matches=[...game.querySelectorAll('#grid80 button[data-model]')].filter(b=>b.dataset.model===key);
                      if(matches.length!==1)throw Error('expected exactly one matching UI row');
                      const oldWant=gunWant;
                      matches[0].scrollIntoView({block:'nearest'});matches[0].click();
                      item.ready=await wait(()=>!game.hasAttribute('aria-busy') &&
                        (!game.open || gunWant!==oldWant),30000);
                      if(!item.ready||game.open||gunWant===oldWant||WS.guns[state.gun]?.id!==id||!el('glLoading').hidden)
                        throw Error('UI selection failed: '+game.querySelector('output').textContent);
                      item.triangles=geo(state.gun).nTri;
                      if(!(item.triangles>0))throw Error('empty editor geometry');
                      // Capture through the production renderer, subtract the identical editor background.
                      // Do not impose a colour-count threshold: original flat source colours are legitimate.
                      bgx.clearRect(0,0,w,h);background101(bgx,w,h);
                      const baseline=bgx.getImageData(0,0,w,h).data;
                      const frame=viewer.capture(w,h);
                      if(!frame||frame.width!==w||frame.height!==h)throw Error('missing editor capture');
                      const px=frame.getContext('2d').getImageData(0,0,w,h).data;
                      let covered=0;const colours=new Set();
                      for(let i=0;i<px.length;i+=4){
                        if(px[i]!==baseline[i]||px[i+1]!==baseline[i+1]||px[i+2]!==baseline[i+2]||px[i+3]!==baseline[i+3]){
                          covered++;colours.add((px[i]<<16)|(px[i+1]<<8)|px[i+2]);
                        }
                      }
                      item.covered=covered;item.colours=colours.size;
                      if(!covered)throw Error('capture contains only background');
                      const error=gl.getError();
                      if(gl.isContextLost()||error!==gl.NO_ERROR)throw Error('WebGL error '+error);
                      audit.passed++;
                    } catch(e) {
                      item.error=String(e);audit.failed.push({index,key,error:item.error});
                    } finally {
                      item.memory=memory();
                      if(compact){
                        audit.visited.push(index);
                        if(item.error || audit.visited.length===1 || audit.visited.length%20===0 || audit.visited.length===targets.length)
                          audit.samples.push(item);
                      } else audit.samples.push(item);
                    }
                    if(game.hasAttribute('aria-busy')||!gl||gl.isContextLost())break;
                    if(game.open)el('exit80').click();
                  }
                  if(game.open&&!game.hasAttribute('aria-busy'))el('exit80').click();
                  audit.memory.after=memory();
                  };
                  await renderTargets(targets,audit);
                  checks.gameModelsRenderShard=rows.length===563 && audit.expected===(renderShard<3?141:140) &&
                    audit.samples.length===audit.expected && audit.passed===audit.expected && audit.failed.length===0;
                  // One job exercises all 563 models twice in the same WebView2/profile, without
                  // forcing garbage collection. Keep the normal four disjoint shard gates intact.
                  if(renderShard===0){
                    checks.gameModelsLongSession=false;
                    const all=rows.map((row,index)=>({row,index}));
                    const ids=()=>WS.guns.map(g=>g.id);
                    const stress={expected:563,cycles:[],registrationStable:false};
                    catalog.gameLongSession=stress;
                    const initialIds=ids(),initialSet=new Set(initialIds);
                    const expectedIds=rows.map(([key,cat])=>(cat>=4?'mod90-':'game80-')+key.replace(/ /g,'-'));
                    const expectedNew=expectedIds.filter(id=>!initialSet.has(id)).length;
                    const complete=cycle=>cycle.expected===563 && cycle.passed===563 && cycle.failed.length===0 &&
                      cycle.visited.length===563 && cycle.visited.every((idx,k)=>idx===k);
                    if(checks.gameModelsRenderShard){
                      for(let n=1;n<=2;n++){
                        const cycle={cycle:n,expected:all.length,passed:0,failed:[],visited:[],samples:[],memory:{before:memory(),after:null}};
                        stress.cycles.push(cycle);
                        await renderTargets(all,cycle,true);
                        const currentIds=ids(),currentSet=new Set(currentIds);
                        cycle.registeredCount=currentIds.length;
                        cycle.uniqueRegisteredIds=currentSet.size;
                        cycle.allExpectedRegistered=expectedIds.every(id=>currentSet.has(id));
                        cycle.initialIdsRetained=initialIds.every(id=>currentSet.has(id));
                        if(n===1)stress.firstIds=currentIds;
                        else stress.registrationStable=currentIds.length===stress.firstIds.length &&
                          currentSet.size===currentIds.length && stress.firstIds.every(id=>currentSet.has(id));
                        if(!complete(cycle))break;
                      }
                      checks.gameModelsLongSession=stress.cycles.length===2 &&
                        stress.cycles.every(c=>complete(c)&&c.allExpectedRegistered&&c.initialIdsRetained&&c.uniqueRegisteredIds===c.registeredCount) &&
                        stress.cycles[0].registeredCount===initialIds.length+expectedNew && stress.registrationStable;
                      // Do not retain a second large copy of the IDs in the JSON report.
                      delete stress.firstIds;
                    }
                  }
                }
              } catch (e) { catalogError = String(e); }
              // Actual export import UI; one small derived CI fixture plus an explicit local-only mode.
              // No user export is needed by CI or included in its checkout.
              if(window.__workshop105LocalImportAudit || window.__workshop105CatalogShard===1) {
                checks.workshopExportImport=false;
                const local=window.__workshop105LocalImportAudit;
                const audit={mode:local?'local-export':'derived-ci-fixture',expected:0,loaded:0,failed:[],renderExpected:0,renderMode:'full',masklessDeclared:0,masklessPreserved:0,renders:[]};
                catalog.exportImport=audit;
                try {
                  let blob, source;
                  if(local) {
                    const response=await fetch('./ci-local-import/export.json',{cache:'no-store'});
                    if(!response.ok)throw Error('local export missing');
                    blob=await response.blob();
                    source=JSON.parse(await blob.text());
                  } else {
                    const row=rows94.find(r=>r.id==='m93r');
                    if(!row)throw Error('fixture row missing');
                    const original=await read94(row,files94.get(row.id));
                    const b='ci105-audit-base',v='v-ci105-audit-skin',g='geo-ci105audit',cat='Other';
                    const base={...original,id:b,name:'CI105 import base',cat};
                    const maskCanvas=document.createElement('canvas');maskCanvas.width=512;maskCanvas.height=512;
                    const maskContext=maskCanvas.getContext('2d');maskContext.fillStyle='#000';maskContext.fillRect(0,0,512,512);
                    const skin={...original,id:v,name:'CI105 import skin',cat,base_id:b,variant:'CI105 skin',geo:g,maskless:true,m:maskCanvas.toDataURL('image/png')};
                    const shape={parts:original.parts,pieces:original.pieces,edge:original.edge};
                    delete skin.parts;delete skin.pieces;delete skin.edge;
                    source={format:'workshop-model-export-2',index:{guns:[{id:b,name:base.name,cat}],variants:[{id:v,name:skin.name,cat,base_id:b,variant:skin.variant,maskless:true}]},
                      models:{[b]:base,[v]:skin,[g]:shape}};
                    blob=new Blob([JSON.stringify(source)],{type:'application/json'});
                  }
                  if(source.format!=='workshop-model-export-2')throw Error('unexpected export format');
                  const expected=[...source.index.guns,...source.index.variants].map(x=>x.id);
                  audit.expected=expected.length;
                  for(const entry of source.index.variants){
                    const record=source.models[entry.id];
                    if(record && (entry.maskless===true)!==(record.maskless===true))throw Error('inconsistent maskless metadata: '+entry.id);
                    if(record?.maskless===true)audit.masklessDeclared++;
                  }
                  if(!expected.length||new Set(expected).size!==expected.length)throw Error('empty/duplicate index');
                  // Snapshot only pre-existing builtins absent from the export. An existing model
                  // with the same ID must not silently replace a supplied record.
                  const builtin=new Map(WS.guns.filter(g=>!g.lazy&&!Object.hasOwn(source.models,g.id)).map(g=>[g.id,{d:g.d,m:g.m,edge:g.edge,parts:g.parts,pieces:g.pieces}]));
                  const input=el('workshopPackFile'),status=el('workshopPackStatus');
                  if(!input||!status||typeof input.onchange!=='function')throw Error('import UI unavailable');
                  const transfer=new DataTransfer();transfer.items.add(new File([blob],'export.json',{type:'application/json'}));
                  input.files=transfer.files;
                  await input.onchange();
                  audit.status=status.textContent;
                  if(!audit.status.startsWith('Доступно базовых моделей:'))throw Error('import UI rejected export');
                  const byId=new Map();
                  for(const [i,g] of WS.guns.entries()) {
                    if(byId.has(g.id)&&expected.includes(g.id))throw Error('duplicate imported registry ID: '+g.id);
                    byId.set(g.id,i);
                  }
                  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
                  for(const id of expected) {
                    try{
                      const i=byId.get(id),row=source.models[id]||builtin.get(id);
                      if(i===undefined||!row)throw Error('missing model or source');
                      const shape=row.geo?source.models[row.geo]:row;
                      if(!shape||!await loadGun(i))throw Error('load failed');
                      const actual=WS.guns[i];
                      if(actual.lazy||actual.id!==id)throw Error('identity/lazy mismatch');
                      for(const k of ['d','m'])if(typeof row[k]!=='string'||actual[k]!==row[k])throw Error('texture mismatch: '+k);
                      for(const k of ['parts','pieces','edge'])if(shape[k]===undefined||!equal(actual[k],shape[k]))throw Error('geometry mismatch: '+k);
                      if((actual.maskless===true)!==(row.maskless===true))throw Error('maskless metadata mismatch');
                      if(!(geo(i).nTri>0))throw Error('empty geometry');
                      if(row.maskless===true)audit.masklessPreserved++;
                      audit.loaded++;
                    }catch(e){audit.failed.push({id,error:String(e)});}
                  }
                  // Every indexed entry must render, including the local-only export.
                  // The CI fixture still has two entries; no private resources enter CI.
                  const samples=expected;
                  audit.renderExpected=samples.length;
                  const w=256,h=256,bg=document.createElement('canvas');bg.width=w;bg.height=h;
                  const ctx=bg.getContext('2d',{willReadFrequently:true}),gl=el('gl').getContext('webgl');
                  viewer.spin(false);
                  for(const id of samples){
                    const item={id,covered:0,passed:false};
                    try{
                      if(!await selectGun(byId.get(id))||WS.guns[state.gun]?.id!==id||!el('glLoading').hidden)throw Error('selection failed');
                      ctx.clearRect(0,0,w,h);background101(ctx,w,h);
                      const baseline=ctx.getImageData(0,0,w,h).data,frame=viewer.capture(w,h);
                      if(!frame||frame.width!==w||frame.height!==h)throw Error('capture missing');
                      const pixels=frame.getContext('2d').getImageData(0,0,w,h).data;
                      for(let i=0;i<pixels.length;i+=4)if(pixels[i]!==baseline[i]||pixels[i+1]!==baseline[i+1]||pixels[i+2]!==baseline[i+2]||pixels[i+3]!==baseline[i+3])item.covered++;
                      if(!item.covered||!gl||gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('empty or failed render');
                      item.passed=true;
                    }catch(e){item.error=String(e);}
                    audit.renders.push(item);
                  }
                  checks.workshopExportImport=audit.masklessPreserved===audit.masklessDeclared&&audit.loaded===audit.expected&&audit.failed.length===0&&audit.renders.length===audit.expected&&audit.renderExpected===audit.expected&&samples.length>0&&audit.renders.every((x,i)=>x.passed&&x.id===expected[i]);
                }catch(e){audit.error=String(e);}
              }
              try { catalog.gunsIndexPresent = (await fetch('./guns/index.json', {cache:'no-store'})).ok; } catch (e) {}
              return {pass: catalogError===null && Object.values(checks).every(Boolean), checks, renderer, vendor, storageError, catalog, catalogError};
            })()
            """;

    private async Task ProbeAsync(CoreWebView2 core)
    {
        try
        {
            var parameters = JsonSerializer.Serialize(new { expression = "window.__workshop105Smoke()", awaitPromise = true, returnByValue = true });
            var response = await core.CallDevToolsProtocolMethodAsync("Runtime.evaluate", parameters);
            if (finished || IsDisposed) return;
            using var parsed = JsonDocument.Parse(response);
            if (parsed.RootElement.TryGetProperty("exceptionDetails", out _))
                throw new InvalidOperationException("Editor smoke probe raised a JavaScript exception.");
            var value = parsed.RootElement.GetProperty("result").GetProperty("value");
            FinishSmoke(value.GetProperty("pass").GetBoolean(), value.Clone(), null);
        }
        catch (Exception ex)
        {
            if (!IsDisposed) FinishSmoke(false, null, ex.Message);
        }
    }

    private void FinishSmoke(bool passed, JsonElement? probe, string? error)
    {
        if (finished || reportPath == null) return;
        finished = true;
        smokeTimeout.Stop();
        memoryTimer.Stop();
        SampleMemory();
        try
        {
            File.WriteAllText(reportPath, JsonSerializer.Serialize(new
            {
                passed, runtimeVersion, probe, error, memorySamples
            }, new JsonSerializerOptions { WriteIndented = true }));
            ExitCode = passed ? 0 : 1;
        }
        catch
        {
            ExitCode = 1;
        }
        Close();
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) { smokeTimeout.Dispose(); memoryTimer.Dispose(); }
        base.Dispose(disposing);
        if (disposing && smokeDocument != null)
        {
            try { File.Delete(smokeDocument); } catch (IOException) {} catch (UnauthorizedAccessException) {}
        }
    }
}
