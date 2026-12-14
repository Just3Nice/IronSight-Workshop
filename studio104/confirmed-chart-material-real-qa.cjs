'use strict';
// Diagnostic fixture only: a candidate from the numeric audit is NOT user approval.
const assert=require('node:assert/strict'),R=require('./surface-reprojection.cjs'),S=require('./semantic-transfer.cjs'),{describeIslands}=require('./uv-island-correspondence-audit.cjs'),{previewChartMaterials,chartSelectionBinding}=require('./confirmed-chart-material-preview.cjs');
const {previewLocalChartPbr}=require('./local-chart-pbr.cjs'),{exactUvGroups}=require('./exact-shared-atlas.cjs');
const {summarize,compareLargerResolution}=require('./narrow-chart-resolution-audit.cjs');
const {auditChartTile}=require('./local-adaptive-raster.cjs');
function run(b,reference){
 assert.equal(b.meta.uvDivisor,1024);assert.deepEqual(reference.models,[b.source.id,b.target.id]);
 const size=256,row=reference.rows.find(r=>r.size===size),pairs=row?.chartConsensusExperiment?.pairs;
 assert(Array.isArray(pairs)&&pairs.length,'required chart consensus reference');
 const rank=S.rank(b.source,b.target,{strategy:'surface'}),plan={format:'workshop-reprojection',version:1,sourceId:b.source.id,targetId:b.target.id,pairs:rank.results.filter(x=>x.status!=='unmatched').map(x=>{const c=x.candidates[0];return {sourcePart:c.sourcePart,targetPart:x.targetPart,confirmed:true,crossRoleConfirmed:true,evidence:'unapproved numeric experiment',settings:{...R.defaults(),maxDistance:.06,minNormalDot:.55,ambiguityDistance:.002,scale:c.suggestedScale,translation:c.suggestedTranslation}}}),exclusions:[]};
 const sd=describeIslands(b.source).parts.flatMap(p=>p.islands),td=describeIslands(b.target).parts.flatMap(p=>p.islands),candidate=pairs.slice().sort((a,b)=>b.centers-a.centers||a.targetChart-b.targetChart||a.sourceChart-b.sourceChart)[0],s=sd[candidate.sourceChart],t=td[candidate.targetChart];
 assert(s&&t&&candidate.centers>0,'valid observed chart pair');
 const binding=chartSelectionBinding(b.source,b.target,plan),select=p=>{const s=sd[p.sourceChart],t=td[p.targetChart];assert(s&&t&&p.centers>0,'observed candidate');return {sourcePart:s.part,targetPart:t.part,sourceChart:s.id,targetChart:t.id,sourceFirstTriangle:s.firstTriangle,targetFirstTriangle:t.firstTriangle,binding,confirmed:true,evidence:'synthetic diagnostic fixture, no user approval'}};
 const selection=[select(candidate)];
 const w=512,make=(id,kind,fn,extra={})=>({id,kind,width:w,height:w,data:Uint8Array.from({length:w*w*4},(_,i)=>fn(i>>2,i%4)),...extra});
 const channels=[make('color','baseColor',(i,k)=>k===3?255:k===0?Math.floor(i%w/2):k===1?Math.floor(i/w/2):100),make('normal','workshopNormal',(i,k)=>[160,144,230,255][k],{convention:'workshop-cotangent-v1',sourceColumns:1,targetColumns:1}),make('height','height',(i,k)=>k===3?255:Math.floor(i%w/2),{component:'r'})];
 const result=previewChartMaterials(b.source,b.target,plan,channels,size,selection,'bilinear',true,true),report=result.report,relief=result.relief;
 assert.equal(report.geometry,row.geometry,'same underlying geometry');
 assert(report.eligible>0,'observed chart pair eligible');
 assert(result.outputs.every(o=>o.report.acceptedTexels<=report.eligible&&o.coverage.every((v,i)=>v||o.data.subarray(i*4,i*4+4).every(x=>x===0))),'masked output remains empty outside coverage');
 assert.equal(report.automaticApplication,false);assert.equal(relief.report.automaticApplication,false);assert(relief.report.accepted<=relief.report.materialOverlap&&relief.report.materialOverlap<=report.eligible,'local relief coverage accounting');if(relief.mask)assert(relief.mask.every((v,i)=>!v||result.outputs.filter(o=>o.kind==='height'||o.kind==='workshopNormal').every(o=>o.coverage[i]===1)),'relief stays in admitted material coverage');
 const scalar=(kind,value)=>make(kind,kind,(i,k)=>k===3?255:value,{component:'r'});
 const baseline={width:size,height:size,rgba:new Uint8Array(size*size*4),atlas:new Uint8Array(size*size*8)};
 const pbr=previewLocalChartPbr({source:b.source,target:b.target,plan,channels:[...channels,scalar('roughness',187),scalar('metallic',149),scalar('ao',173)],size,selection,baseline});
 assert.equal(pbr.report.automaticApplication,false);if(pbr.reason)assert(!pbr.pbr&&!pbr.rgba,'refusal exposes no material payload');else assert(pbr.pbr.pixels>0&&pbr.pbr.pixels<=relief.report.comparable,'PBR subset');
 assert(baseline.rgba.every(v=>v===0)&&baseline.atlas.every(v=>v===0),'baseline immutable');
 const distinct=new Set(),candidates=pairs.slice().sort((a,b)=>b.centers-a.centers||a.targetChart-b.targetChart||a.sourceChart-b.sourceChart).filter(p=>{if(!p.centers||distinct.has(p.targetChart))return false;distinct.add(p.targetChart);return true}).slice(0,3);
 const diagnosticSelection=candidates.map(select),diagnosticChannels=[256,512].map(q=>({id:'diagnostic-'+q,kind:'baseColor',width:q,height:q,data:new Uint8Array(q*q*4).fill(255)}));
 const screening=previewChartMaterials(b.source,b.target,plan,diagnosticChannels,size,diagnosticSelection,'bilinear',false,true);
 assert.equal(screening.report.geometry,row.geometry,'screening geometry parity');assert.equal(screening.report.automaticApplication,false);
 const shared=exactUvGroups(b.source,describeIslands(b.source)),audit512=screening.samplingAudit.find(a=>a.width===512),ranked=(audit512?.rows||[]).slice().sort((a,b)=>b.fullBilinear-a.fullBilinear||a.targetChart-b.targetChart);
 const observedGroups=candidates.map(c=>({sourceChart:c.sourceChart,targetChart:c.targetChart,group:shared.groups.find(g=>g.includes(c.sourceChart))||null}));
 let strictAlternative=null,sharedExperiment=null;
 const resolutionExperiments=[],largerBaseline={width:512,height:512,rgba:new Uint8Array(512*512*4),atlas:new Uint8Array(512*512*8)},allChannels=[...channels,scalar('roughness',187),scalar('metallic',149),scalar('ao',173)];
 const compare=(e,sharedAtlas,base)=>({sourceChart:e.sourceChart,targetChart:e.targetChart,...compareLargerResolution({source:b.source,target:b.target,plan,channels:allChannels,selection:[e],sharedAtlas},summarize(size,base),largerBaseline)});
 const best=ranked.find(r=>r.fullBilinear>0);
 if(best){
  const e=diagnosticSelection.find(c=>c.sourceChart===best.sourceChart&&c.targetChart===best.targetChart);
  const alt=previewLocalChartPbr({source:b.source,target:b.target,plan,channels:[...channels,scalar('roughness',187),scalar('metallic',149),scalar('ao',173)],size,selection:[e],baseline});
  assert(!alt.report.automaticApplication);if(alt.reason)assert(!alt.pbr&&!alt.rgba);else assert(alt.pbr.pixels<=best.fullBilinear);
  resolutionExperiments.push(compare(e,null,alt));
  strictAlternative={sourceChart:best.sourceChart,targetChart:best.targetChart,strictSampling:best.fullBilinear,reason:alt.reason,report:alt.report,material:alt.material,relief:alt.relief};
 }
 const group=shared.groups.find(g=>g.includes(candidate.sourceChart));
 if(group&&group.length<=32){
  const trial=previewChartMaterials(b.source,b.target,plan,channels.filter(c=>c.kind!=='workshopNormal'),size,selection,'bilinear',false,false,[{binding,confirmed:true,evidence:'synthetic exact shared-domain experiment; not user approval',charts:group}]);
  assert(!trial.report.automaticApplication);assert.equal(trial.report.geometry,row.geometry);
  const sharedPbr=previewLocalChartPbr({source:b.source,target:b.target,plan,channels:[...channels,scalar('roughness',187),scalar('metallic',149),scalar('ao',173)],size,selection,baseline,sharedAtlas:[{binding,confirmed:true,evidence:'synthetic exact shared-domain Normal experiment; not user approval',charts:group,normalConfirmed:true,normalConvention:'workshop-cotangent-v1'}]});
  assert(!sharedPbr.report.automaticApplication);if(sharedPbr.reason)assert(!sharedPbr.pbr&&!sharedPbr.rgba);else assert(sharedPbr.pbr.pixels>0&&sharedPbr.pbr.pixels<=sharedPbr.relief.comparable);
  resolutionExperiments.push(compare(selection[0],[{binding,confirmed:true,evidence:'synthetic exact shared-domain Normal experiment; not user approval',charts:group,normalConfirmed:true,normalConvention:'workshop-cotangent-v1'}],sharedPbr));
  sharedExperiment={group,report:trial.report,pbr:{reason:sharedPbr.reason,report:sharedPbr.report,material:sharedPbr.material,relief:sharedPbr.relief}};
 }
 const tileCharts=[...new Set([candidate.targetChart,...(strictAlternative?[strictAlternative.targetChart]:[])])];
 const localAdaptiveRaster=tileCharts.flatMap(chart=>[1024,2048].map(atlasSize=>{try{return auditChartTile(b.source,b.target,plan,chart,atlasSize)}catch(e){if(!/^(raster budget|island raster budget|group BVH budget|BVH visit budget|triangle test budget|bounds check budget)$/.test(e.message))throw e;return {targetChart:chart,atlasSize,reason:e.message,automaticApplication:false}}}));
 const localAdaptiveRelief=[],adaptivePbrAudit=[],segmentedHeightAudit=[];
 for(const e of [selection[0],...(strictAlternative?[diagnosticSelection.find(c=>c.sourceChart===strictAlternative.sourceChart&&c.targetChart===strictAlternative.targetChart)]:[])]){
  const groups=shared.groups.find(g=>g.includes(e.sourceChart)),sharedAtlas=groups&&groups.length<=32?[{binding,confirmed:true,evidence:'synthetic high-resolution shared-domain experiment; not user approval',charts:groups,normalConfirmed:true,normalConvention:'workshop-cotangent-v1'}]:null;
  for(const atlasSize of [1024,2048]){
   const tile=localAdaptiveRaster.find(r=>r.targetChart===e.targetChart&&r.atlasSize===atlasSize);
   if(!tile?.admitted||tile.reason){localAdaptiveRelief.push({sourceChart:e.sourceChart,targetChart:e.targetChart,atlasSize,reason:tile?.reason||'tile unavailable',automaticApplication:false});
    if(atlasSize===2048&&tile?.reason==='tile buffer budget')try{
     const cache=require('./confirmed-chart-material-preview.cjs').createChartGeometryCache(16*1048576);
     const trial=require('./segmented-chart-height16.cjs').previewSegmentedChartHeight({source:b.source,target:b.target,plan,channels:allChannels,size:atlasSize,selection:[e],sharedAtlas,includePbr:true,reliefMode:'corrected-preview',quantizationMode:'hybrid24',geometryCache:cache});
     require('./confirmed-chart-material-preview.cjs').clearChartGeometryCache(cache);
     assert(!trial.report.automaticApplication);if(trial.reason)assert(!trial.packed&&!trial.mask&&!trial.pbr&&!trial.rgba);else assert(trial.report.assembly.conflicts===0&&trial.report.pbr.conflicts===0&&trial.report.comparable>0&&trial.pbr.pixels>0&&trial.pbr.pixels<=trial.report.comparable&&trial.packed.data.length===trial.report.segmentation.pixels*4);
     segmentedHeightAudit.push({sourceChart:e.sourceChart,targetChart:e.targetChart,atlasSize,reason:trial.reason,report:trial.report,automaticApplication:false});
    }catch(err){if(!/^(segment plan budget\/index|chart material buffer budget|raster budget|island raster budget|group BVH budget|BVH visit budget|triangle test budget|bounds check budget|chart material source raster budget|high-resolution component budget)$/.test(err.message))throw err;segmentedHeightAudit.push({sourceChart:e.sourceChart,targetChart:e.targetChart,atlasSize,reason:err.message,automaticApplication:false})}
    continue}
   try{
    const result=previewChartMaterials(b.source,b.target,plan,channels,atlasSize,[e],'bilinear',true,false,sharedAtlas,true,true);
    const r=result.relief;
    assert(!result.report.automaticApplication&&!r.report.automaticApplication);assert(r.report.gradientConsensus&&!r.report.gradientConsensus.automaticApplication,'report-only consensus');assert(r.report.weightedGradientClusters&&!r.report.weightedGradientClusters.automaticApplication,'report-only weighted clusters');assert(r.report.materialOverlap<=result.report.eligible&&r.report.comparable<=r.report.accepted);
    localAdaptiveRelief.push({sourceChart:e.sourceChart,targetChart:e.targetChart,atlasSize,tile:result.tile,material:result.report,relief:{reason:r.reason,report:r.report},automaticApplication:false});
   }catch(err){if(!/^(local chart tile budget|chart material buffer budget|raster budget|island raster budget|group BVH budget|BVH visit budget|triangle test budget|bounds check budget|chart material source raster budget|high-resolution component budget)$/.test(err.message))throw err;localAdaptiveRelief.push({sourceChart:e.sourceChart,targetChart:e.targetChart,atlasSize,reason:err.message,automaticApplication:false})}
   if(atlasSize===2048){
    try{const preview=require('./adaptive-tile-pbr.cjs').previewAdaptiveTilePbr({source:b.source,target:b.target,plan,channels:allChannels,size:atlasSize,selection:[e],sharedAtlas,reliefMode:'corrected-preview'});
     assert(!preview.report.automaticApplication);if(preview.reason)assert(!preview.pbr&&!preview.rgba);else assert(preview.pbr.pixels>0&&preview.pbr.pixels<=preview.relief.comparable);
     adaptivePbrAudit.push({sourceChart:e.sourceChart,targetChart:e.targetChart,atlasSize,reason:preview.reason,report:preview.report,relief:preview.relief,automaticApplication:false});
    }catch(err){if(!/^(adaptive PBR buffer budget|local chart tile budget|chart material buffer budget|raster budget|island raster budget|group BVH budget|BVH visit budget|triangle test budget|bounds check budget|chart material source raster budget|high-resolution component budget)$/.test(err.message))throw err;adaptivePbrAudit.push({sourceChart:e.sourceChart,targetChart:e.targetChart,atlasSize,reason:err.message,automaticApplication:false})}
   }
  }
 }

 // Original local catalog diffuse, not the synthetic PBR fixture. No asset
 // bytes, previews or hashes are added to the published diagnostic artifact.
 const {summarizeMap,auditNativeColorCandidate}=require('./original-color-preflight.cjs');
 const originalMap={id:'original-diffuse',kind:'baseColor',width:b.texture.width,height:b.texture.height,data:Uint8Array.from(Buffer.from(b.texture.base64,'base64'))};
 const inventory=[{id:'d',meaning:'original diffuse',stats:summarizeMap(originalMap.data,originalMap.width,originalMap.height)},...(b.channels||[]).map(c=>({id:c.id,meaning:'uninterpreted original auxiliary',stats:summarizeMap(Uint8Array.from(Buffer.from(c.base64,'base64')),c.width,c.height)}))];
 const originalColorAudit=[];
 for(const e of diagnosticSelection){
  const groups=shared.groups.find(g=>g.includes(e.sourceChart)),variants=[{mode:'strict',sharedAtlas:null}];
  if(groups&&groups.length<=32)variants.push({mode:'exact-shared-domain',sharedAtlas:[{binding,confirmed:true,evidence:'local original diffuse diagnostic only, not user approval',charts:groups}]});
  for(const v of variants){
   const sampled=previewChartMaterials(b.source,b.target,plan,[originalMap],size,[e],'bilinear',false,false,v.sharedAtlas),o=sampled.outputs[0],coverage=o.coverage.reduce((n,x)=>n+x,0);
   assert.equal(coverage,o.report.acceptedTexels);assert(coverage<=sampled.report.eligible);
   assert(o.coverage.every((x,i)=>x||o.data.subarray(4*i,4*i+4).every(y=>y===0)));
   const preflight=auditNativeColorCandidate({output:{...o,targetId:b.target.id},target:b.target,targetColumns:b.meta.target.uvColumns??null,atlasSize:size});
   const hypothesis=auditNativeColorCandidate({output:{...o,targetId:b.target.id},target:b.target,targetColumns:1,atlasSize:size});
   assert(!preflight.automaticApplication&&!hypothesis.automaticApplication&&!hypothesis.irc2Encoded);
   originalColorAudit.push({sourceChart:e.sourceChart,targetChart:e.targetChart,mode:v.mode,eligible:sampled.report.eligible,accepted:coverage,rejected:o.report.sampleRejected,preflight,hypotheticalSingleColumn:hypothesis});
  }
 }
 const {catalogContract,derivedDiffuseNormal,irc2TransferPreflight}=require('./catalog-material-contract.cjs');
 const contract=catalogContract(b.inventory||[]),irc2=irc2TransferPreflight({rasterColor:true,paintMaterial:false,height24:false,pictureSticker:false,recipeOnly:false});
 const fallback=contract.normalSource==='diffuse-derived renderer fallback'&&originalMap.width===512&&originalMap.height===512?derivedDiffuseNormal(originalMap.data,512,512):null;
 const {catalogNormalChannel,catalogWearChannel}=require('./catalog-normal-wear.cjs');
 const diagnosticMaps=[];
 if(fallback)diagnosticMaps.push(catalogNormalChannel(originalMap));
 if(b.catalogEdge)diagnosticMaps.push(catalogWearChannel({...b.catalogEdge,data:Uint8Array.from(Buffer.from(b.catalogEdge.base64,'base64'))}));
 const catalogTransferAudit=[];
 for(const e of diagnosticSelection){
  const group=shared.groups.find(g=>g.includes(e.sourceChart)),variants=[{mode:'strict',sharedAtlas:null}];
  if(group&&group.length<=32)variants.push({mode:'exact-shared-domain',sharedAtlas:[{binding,confirmed:true,evidence:'catalog channel numeric diagnostic, not user approval',charts:group,normalConvention:'workshop-cotangent-v1',normalConfirmed:true}]});
  for(const v of variants)if(diagnosticMaps.length){
   const sampled=previewChartMaterials(b.source,b.target,plan,[originalMap,...diagnosticMaps],size,[e],'bilinear',false,false,v.sharedAtlas);
   const outputs=sampled.outputs.map(o=>{const count=o.coverage.reduce((n,x)=>n+x,0);assert.equal(count,o.report.acceptedTexels);assert(count<=sampled.report.eligible);assert(o.coverage.every((x,i)=>x||o.data.subarray(4*i,4*i+4).every(y=>y===0)));if(o.kind!=='baseColor')assert(o.metadata.nativeStaging===false);return {kind:o.kind,metadata:o.metadata,accepted:count,...o.report}});
   catalogTransferAudit.push({sourceChart:e.sourceChart,targetChart:e.targetChart,mode:v.mode,eligible:sampled.report.eligible,outputs,automaticApplication:false});
  }
 }
 const materialContract={catalogTransferAudit,...contract,irc2,derivedNormal:fallback?{provenance:fallback.provenance,bump:fallback.bump,stats:summarizeMap(fallback.data,512,512),automaticApplication:false}:null,warning:'Renderer semantics only; diffuse-derived normal is not a recovered original material.'};
 return {materialContract,originalCatalogAudit:{inventory,sourceInventory:b.inventory,originalColorAudit,automaticApplication:false,warning:'Original downsampled diffuse only; native UV columns must be explicitly confirmed, no IRC2 encoding or inferred auxiliary semantics.'},models:reference.models,size,sourceTextureSize:w,referenceCenters:candidate.centers,report,relief:{reason:relief.reason,report:relief.report},pbr:{reason:pbr.reason,report:pbr.report},samplingAudit:result.samplingAudit,sourceAtlasScreening:{referenceCandidates:candidates,report:screening.report,samplingAudit:screening.samplingAudit,automaticApplication:false},exactSharedAtlas:{groups:shared.groups.length,sharedCharts:shared.sharedCharts,observedGroups,sharedExperiment,automaticApplication:false},strictAlternative,resolutionExperiments,localAdaptiveRaster,localAdaptiveRelief,adaptivePbrAudit,segmentedHeightAudit,warning:'Actual game geometry with synthetic maps, one diagnostic pair; not user-confirmed artwork or native export.'};
}
if(require.main===module){const fs=require('node:fs'),b=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),ref=JSON.parse(fs.readFileSync(process.argv[3],'utf8')),report=run(b,ref);fs.writeFileSync(__dirname+'/confirmed-chart-material-real-qa.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))}
module.exports=run;
