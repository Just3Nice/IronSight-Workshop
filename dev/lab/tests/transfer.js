// Original patterns for repeatable coverage and direction measurements. The
// labels A and B describe native camo layers, not the newer named-zone format.
function transferFixture(Q){
  const {makeCanvas}=Q;
  const picture=(name,draw)=>{
    const c=makeCanvas(128),x=c.getContext('2d');
    draw(x);return {name,src:c.toDataURL()};
  };
  const a=picture('Stripe',x=>{
    x.fillStyle='#143449';x.fillRect(0,0,128,128);
    x.fillStyle='#f17a44';x.fillRect(0,0,32,128);
    x.fillStyle='#adf4e2';x.fillRect(45,0,5,128);
  });
  const b=picture('Grid',x=>{
    x.fillStyle='#006966';x.fillRect(0,0,128,128);
    x.fillStyle='#f2d39e';x.fillRect(0,8,128,16);x.fillRect(65,0,4,128);
  });
  const badge=picture('Peak',x=>{
    x.fillStyle='#fff1ba';x.beginPath();x.moveTo(8,109);x.lineTo(64,10);x.lineTo(120,109);x.lineTo(64,78);x.fill();
    x.fillStyle='#ed4a43';x.fillRect(58,57,12,12);
  });
  const mask=picture('Left half',x=>{x.fillStyle='white';x.fillRect(0,0,64,128);});
  const make=(id,type,values)=>({id,type,name:id,opacity:1,visible:true,locked:false,where:'all',blend:'source-over',...values});
  const motion={type:'scroll',speed:1.25,dir:0,amount:.5};
  const layerA=make('A','camo',{img:'a',tint:'#283f42',tintAmt:0,bright:0,scale:.5,rot:0,ox:0,oy:0,anim:motion});
  const layerB=make('B','camo',{img:'b',tint:'#864472',tintAmt:.26,bright:-.17,scale:.4,rot:23,ox:.07,oy:.11,opacity:.36,lmaskOn:true,lmask:mask.src});
  const color=make('Tint','fill',{opacity:.01,color:'#e5874d'});
  const gradient=make('Night','gradient',{angle:41,c1:'#111728',c2:'#277978',opacity:.19});
  const sticker=make('Peak','sticker',{img:'badge',flipX:true,x:.78,y:.42,rot:-18,size:.27,opacity:.92});
  const paint=make('Stroke','paint',{canvas:badge.src,lmask:mask.src,lmaskOn:true,opacity:.5});
  return {format:'ironsight-skin',version:1,res:128,model:{kind:'game',id:'test-unknown',name:'Test'},
    imgs:{a,b,badge},slots:[{name:'Aurora',rough:.27,metal:.52,nstr:.5,finish:'custom',
    layers:[make('Plain','base',{}),layerA,layerB,color,gradient,paint,sticker]}]};
}
async function testTransfer(){
  const {S,LabSkin,Transfer:X,slot,projectDoc,openDoc,undo,redo,renderer,cam,saveProject,exportAll,Local,makeCanvas}=Q;
  const {ok,eq,bad,close,pack,files,json,glb,makeModel,file,expectReject}=await commonChecks();
  const results=[];
  const done=label=>{if(bad())throw Error(close());results.push(label);};
  const clean=v=>{const d=typeof v==='string'?JSON.parse(v):v;delete d.saved;return d;};
  const drift=(a,b)=>a.reduce((n,x,i)=>n+(b[i]!==x),0);
  const rgba=c=>c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c.width,c.height).data;
  const pixels=(s=slot(),w=256)=>{
    const can=makeCanvas(w);
    Q.stillFrame(()=>Q.composeTo(s,can.getContext('2d',{willReadFrequently:true}),w));
    return rgba(can);
  };
  S.res=256;
  const root=new THREE.Group();
  for(const [i,color] of [0,0x258e99].entries()){
    const mat=new THREE.MeshStandardMaterial({color});mat.name=i?'Spare':'Slate';
    const m=new THREE.Mesh(new THREE.BoxGeometry(i?.4:2,.8,.5),mat);
    m.position.x=i*1.34;root.add(m);
  }
  await LabSkin.replace('import',{buf:await Local.glbOf(root)});
  const s=slot(),initial=clean(projectDoc(true)),spare=pixels(S.slots[1]);
  ok(s.layers.length===1&&s.layers[0].type==='base','Plain default');
  const fixture=transferFixture(Q),source=X.giveFile(fixture,0);
  eq(X.sourceFile(fixture)[0].count,6,'source layers without base');
  const solid={...source,layers:[{...source.layers[2],color:'#ffffff'}]};
  const values=[];
  for(const opacity of [0,.01,.5,.99,1]){
    solid.layers[0].opacity=opacity;
    const plan=await X.prepare(solid,{selected:[0]});
    const pixel=rgba(X.raster(plan,64)).slice(0,4);
    ok(pixel[3]===255&&Math.abs(pixel[0]-255*opacity)<=1&&pixel[0]===pixel[1]&&pixel[1]===pixel[2],'opacity '+opacity+' '+pixel);
    values.push(pixel[0]);X.apply(plan);eq(pixels(s,64).slice(0,4),pixel,'preview mismatch');undo();
  }
  done('Plain, Solid over black, source-over at 0/1/50/99/100%, white-channel values '+values.join('/'));
  const pattern=await X.prepare(source,{selected:[0]});
  const frames=[0,2.5,10].map(time=>rgba(X.raster(pattern,256,time)));
  eq(drift(frames[0],frames[2]),0,'10 second period');
  ok(drift(frames[0],frames[1])>20000,'scroll not moving');
  let shifted=0;
  for(let y=0;y<256;y+=4)for(let x=0;x<256;x++){
    const i=4*(256*y+x),j=4*(256*y+(x+64)%256);
    if(frames[0][i]!==frames[1][j])shifted++;
  }
  ok(!shifted,'scroll direction or distance');
  const turn={...source,layers:[{...source.layers[0],rot:90,anim:{...source.layers[0].anim,dir:90}}]};
  const vertical=await X.prepare(turn,{selected:[0]});
  const v=[0,2.5].map(t=>rgba(X.raster(vertical,256,t)));
  for(let y=0;y<256;y++)for(let x=0;x<256;x+=8)if(v[0][4*(256*y+x)]!==v[1][4*(256*((y+64)%256)+x)])shifted++;
  ok(!shifted,'vertical direction');
  const b=await X.prepare(source,{selected:[1]});
  const both=await X.prepare(source,{selected:[0,1]});
  const B=rgba(X.raster(b,256)),AB=rgba(X.raster(both,256));
  ok(drift(B,AB)>10000&&drift(AB,frames[0])>10000,'two distinct patterns');
  for(let y=0;y<256;y+=9)for(let x=132;x<256;x++)ok(AB[4*(256*y+x)]===frames[0][4*(256*y+x)],'B leaked out of mask');
  const targetOnly={...source,layers:[{...source.layers[0],where:'camo'}]};
  await expectReject(()=>X.prepare(targetOnly,{selected:[0]}),'lost camo restriction');
  const allow=await X.prepare(targetOnly,{selected:[0],unmask:true});
  eq(allow.incoming[0].where,'all','explicit override');
  await expectReject(()=>X.prepare({...source,layers:[{type:'wear'}]},{selected:[0]}),'missing edges');
  const partial=await X.prepare(source,{selected:[0],factor:.5});
  eq(partial.incoming[0].scale,.25,'adjust repeats');
  await expectReject(()=>X.prepare(source,{selected:[0],factor:.1}),'out of range');
  done('A, B, A+B, mask boundary, unsupported coverage and wear rejected. Scroll 90°/0°, 64 of 256 px at 2.5 s, period 10 s');
  const selected=[0,1,2,3,4,5],plan=await X.prepare(source,{selected,withFinish:true});
  const expected=rgba(X.raster(plan,256));
  const origTex=s.tex.image,pose=cam.position.toArray(),view=renderer.getViewport(new THREE.Vector4()).toArray();
  const renders=X.preview(plan);
  ok(renders.every(c=>new Set(rgba(c)).size>12),'empty previews');
  ok(origTex===s.tex.image&&s.tex.image===s.comp,'preview mutated live texture');
  eq(view,renderer.getViewport(new THREE.Vector4()).toArray(),'viewport');eq(pose,cam.position.toArray(),'preview moved camera');
  eq(clean(projectDoc(true)),initial,'preview applied without consent');
  const h=S.hist.length;
  X.apply(plan);ok(S.hist.length===h+1&&S.dirty&&s.layers.length===7,'apply');
  eq(drift(expected,pixels()),0,'applied differs');
  eq(drift(spare,pixels(S.slots[1])),0,'changed other material');
  ok(s.metal===.52&&s.rough===.27&&s.nstr===.5,'finish');
  await expectReject(()=>X.apply(plan),'stale transfer');
  const first=clean(projectDoc(true));
  undo();eq(clean(projectDoc(true)),initial,'undo transfer');redo();eq(clean(projectDoc(true)),first,'redo transfer');
  done('both sides previewed in WebGL, material isolation, paint, gradient, sticker, tint, brightness, mask and finish in one undo step');
  const buildStages=()=>slot().layers.map((l,i)=>pixels({...slot(),layers:slot().layers.slice(0,i+1)}));
  const atSave=buildStages();
  await saveProject();const A=clean(files.at(-1).data);
  eq(A,first,'write A');await openDoc(A);await saveProject();const saved=clean(files.at(-1).data);
  eq(saved,A,'A to B');const afterSave=buildStages();
  const diag=(a,b)=>[drift(a,b),a.reduce((n,x,i)=>Math.max(n,Math.abs(x-b[i])),0),a.slice(0,3).join(','),b.slice(0,3).join(',')];
  const differences=afterSave.map((row,i)=>diag(atSave[i],row));
  eq(drift(expected,pixels()),0,'reload pixels '+JSON.stringify([diag(expected,atSave.at(-1)),differences]));
  await exportAll();const zip=pack(),last=clean(json(zip,'.skin.json'));
  eq(saved,last,'B to export');await glb(zip);
  const png=zip[Object.keys(zip).find(k=>k.endsWith('/Slate_color_256.png'))];
  const img=await LabSkin.picture(new Blob([png],{type:'image/png'}));
  const c=makeCanvas(256);c.getContext('2d',{willReadFrequently:true}).drawImage(img,0,0);
  eq(drift(expected,rgba(c)),0,'exported pixels');
  done('native skin A, reloaded B and exported ZIP match except timestamp. Decoded still-frame PNG mismatch 0/262144 RGBA values');
  const wrong=structuredClone(A);wrong.slots[0].layers[4].c1='?';
  await expectReject(()=>openDoc(wrong),'invalid gradient accepted');
  eq(clean(projectDoc(true)),last,'failed gradient changed scene');
  const pending=X.prepare(source,{selected:[1]});S.cur=1;
  await expectReject(()=>pending,'pending plan changed target');S.cur=0;
  LabSkin.copy();S.cur=1;
  await LabSkin.paste();
  const dlg=document.getElementById('tx-dialog');
  ok(dlg.open&&document.querySelectorAll('#tx-list input').length===6&&document.getElementById('tx-apply').disabled,'no explicit mapping');
  ok(slot().layers.length===1,'paste applied automatically');
  dlg.close();await new Promise(r=>requestAnimationFrame(r));
  done('invalid gradient and stale proposal rejected, clipboard requires review on a different material');
  return results;
}
