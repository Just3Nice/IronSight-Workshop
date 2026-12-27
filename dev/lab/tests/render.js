// The original WebGL renderer, helpers and download path are in use. Only the
// final write is substituted so that byte-level assertions are possible.
async function testRender(){
  const {S,Local,LabSkin,LabInput,mg,tc,cam,renderer,setCompare,meshes,slot,studioShot,
    setLight,exportAll,setExplode,controls,paintTarget,strokeStart,strokeTo,strokeEnd,strokeCancel,
    setTool,newMask,undo,redo,projectDoc,openDoc}=Q;
  const {ok,eq,bad,close,files,pack,glb,json,ui,expectReject}=await commonChecks();
  const passed=[];
  const root=new THREE.Group();
  for(let i=0;i<2;i++){
    const mat=new THREE.MeshStandardMaterial({color:i?0x2dcb72:0x7564d3});
    mat.name=i?'Part A':'Part/A';
    const obj=new THREE.Mesh(new THREE.BoxGeometry(1.25,1.2,1),mat);
    obj.position.x=(i-.5)*3;obj.name='Object'+i;root.add(obj);
  }
  S.res=256;
  const buf=await Local.glbOf(root);
  await LabSkin.replace('import',{file:new File([buf],'Pair.glb')});
  eq(S.slots.length,2,'materials');
  const s=slot();
  // Model a slow first texture. Only the completion order changes. Slots and
  // reconstructed nodes must retain the order and colours on disk.
  const parse=THREE.GLTFLoader.prototype.parse;
  let reversed=false;
  try{
    THREE.GLTFLoader.prototype.parse=function(data,path,onLoad,onError){
      return parse.call(this,data,path,model=>{
        model.scene.traverse(n=>{if(n.children.length>1){n.children.reverse();reversed=true;}});
        onLoad(model);
      },onError);
    };
    const draft=await LabSkin.stage('project',projectDoc(true));
    eq(draft.st.slots.map(m=>[m.name,m.baseColor]),S.slots.map(m=>[m.name,m.baseColor]),'async slot order');
    LabSkin.release(draft.root,draft.st.slots);
    ok(reversed,'delayed decoder fixture');
  }finally{THREE.GLTFLoader.prototype.parse=parse;}
  passed.push('declared GLB nodes, materials and colours despite reversed asynchronous decode');
  ok(!Q.inTri(.95,.95,[.1,.1,.1,.1,.1,.1]),'A05 flat UV accepted');
  setTool('paint');const layer=paintTarget(true).L;
  S.maskEdit=true;
  layer.lmask=newMask(true);layer.lmaskOn=true;
  const a=()=>slot().layers.at(-1).lmask.toDataURL();
  const mask=a(),n=S.hist.length;
  const start=()=>{strokeStart(LabInput.target(true),slot());strokeTo({x:.4,y:.5,slot:0,island:0},'last');};
  start();strokeCancel();eq(a(),mask,'first mask cancelled');
  start();strokeEnd();const painted=a();
  ok(painted!==mask&&S.hist.length===n+1,'first mask stroke not atomic');
  undo();eq(a(),mask,'original mask lost');redo();eq(a(),painted,'mask redo');
  setTool('erase');start();window.dispatchEvent(new Event('blur'));eq(a(),painted,'erase blur changed mask');
  start();strokeEnd();ok(a()!==painted,'erase commit');undo();
  eq(a(),painted,'erase undo');
  slot().layers.at(-1).lmask=newMask(false);const empty=a();
  start();strokeCancel();eq(a(),empty,'cancel erased existing empty mask');
  S.maskEdit=false;setTool('paint');start();strokeEnd();
  const px=()=>slot().layers.at(-1).canvas.toDataURL(),ink=px();
  setTool('erase');start();strokeCancel();eq(px(),ink,'eraser rollback');
  start();strokeEnd();ok(px()!==ink,'eraser commit');undo();eq(px(),ink,'eraser undo');
  passed.push('mask creation vs first stroke, empty mask, brush, eraser, blur and cancellation');
  const V=()=>new THREE.Vector4();
  const view=()=>[renderer.getSize(new THREE.Vector2()).toArray(),renderer.getPixelRatio(),cam.aspect,cam.projectionMatrix.toArray(),cam.position.toArray().map(v=>+v.toFixed(10)),controls.target.toArray().map(v=>+v.toFixed(10)),Q.CMP.on,mg.visible,tc.visible,renderer.getScissorTest(),renderer.getScissor(V()).toArray(),renderer.getViewport(V()).toArray()];
  setCompare(true);renderer.setScissor(3,4,60,57);renderer.setViewport(15,17,86,93);renderer.setScissorTest(false);
  const m=meshes()[0],materials=S.slots.map(x=>x.mat),original=m.material;
  m.material=materials;const draw=renderer.render;
  for(const fail of [1,2,0]){
    let cnt=0,substituted=false,restored=false,caught=false;
    const initial=view();
    renderer.render=()=>{
      cnt++;
      if(cnt===1)substituted=m.material.every((x,i)=>x!==materials[i])&&m.material[0]!==m.material[1];
      if(cnt===2)restored=m.material===materials;
      if(cnt===fail)throw Error('forced');
    };
    try{LabSkin.compare();}catch{caught=true;}finally{renderer.render=draw;}
    ok(caught===!!fail&&substituted&&(fail===1||restored)&&m.material===materials,'material restoration '+fail);
    eq(view(),initial,'renderer recovery '+fail);
  }
  m.material=original;LabSkin.compare();
  const prior=view(),len=files.length;
  renderer.render=()=>{throw Error('forced');};
  try{await studioShot();}finally{renderer.render=draw;}
  ok(bad()&&files.length===len,'studio failure falsely saved');close();
  eq(view(),prior,'failed studio shot leaked temporary state');
  const oldWrite=Local.save;let ack;
  Local.save=async(name,data)=>{
    ack=view();return oldWrite(name,data);
  };
  setLight('day');ui('lDir').value=110;ui('lDir').dispatchEvent(new Event('input'));
  ok(Q.LX.dir===110&&S.light==='day'&&Q.key.position.x>0,'light direction');
  let clean=false;
  renderer.render=function(...args){
    if(Q.canvas.width===1600)clean=!mg.visible&&!tc.visible&&!Q.CMP.on&&cam.aspect===1.6;
    return draw.apply(this,args);
  };
  try{await studioShot();}finally{renderer.render=draw;Local.save=oldWrite;}
  for(let i=0;i<ack.length;i++)if(JSON.stringify(ack[i])!==JSON.stringify(prior[i]))throw Error('studio shot state '+i+' '+JSON.stringify([ack[i],prior[i]]));
  ok(files.length===len+1&&clean,'helpers visible in photo');
  const image=await createImageBitmap(new Blob([files.at(-1).data],{type:'image/png'}));
  eq([image.width,image.height],[1600,1000],'photo size');image.close();
  passed.push('A07/A08 both failures and normal frame, lighting, studio PNG 1600×1000 and helper cleanup');
  const png=HTMLCanvasElement.prototype.toBlob,pre=files.length;
  const blob=LabSkin.snapshot(true);
  eq(blob.layers.map(x=>x.label),['Part_A','Part_A_2'],'duplicate names');
  blob.dispose();
  HTMLCanvasElement.prototype.toBlob=function(cb){cb(null);};
  try{await studioShot();ok(bad()&&files.length===pre,'null PNG saved');close();}
  finally{HTMLCanvasElement.prototype.toBlob=png;}
  const glbOf=Local.glbOf;
  Local.glbOf=async()=>buf;
  HTMLCanvasElement.prototype.toBlob=function(cb){cb(null);};
  try{await exportAll();ok(bad()&&files.length===pre,'ZIP written after failed texture');close();}
  finally{HTMLCanvasElement.prototype.toBlob=png;Local.glbOf=glbOf;}
  const assembled=obj=>{
    const out=[];obj.updateMatrixWorld(true);obj.traverse(x=>{
      if(!x.isMesh)return;
      const g=x.geometry;
      out.push([x.matrixWorld.toArray(),[...g.attributes.position.array],[...g.attributes.uv.array],
        [...g.attributes.normal.array],g.index&&[...g.index.array],g.groups,x.material.name,x.material.roughness,x.material.metalness]);
    });return out;
  };
  let first;
  for(const n of [0,.25,.5,1,0]){
    setExplode(n);
    const original=view();
    if(n!==.25){
      await exportAll();ok(!bad(),'archive failed '+close());
      const data=pack();
      eq(Object.keys(data).filter(k=>k.endsWith('.png')).length,2,'PNG collision');
      const result=assembled(await glb(data));
      if(!first)first=result;
      else {
        eq(result.length,first.length,'mesh count at '+n);
        for(const [index,row] of result.entries())for(const [j,column] of row.entries()){
          const a=first[index][j],b=column;
          if(JSON.stringify(a)!==JSON.stringify(b)){
            const k=Array.isArray(a)?a.findIndex((v,i)=>JSON.stringify(v)!==JSON.stringify(b?.[i])):-1;
            throw Error('GLB at '+n+' mesh #'+index+' property '+j+' offset '+k+' '+JSON.stringify([k<0?a:a[k],k<0?b:b?.[k],result.map(t=>[t[0][12],t[6]]),first.map(t=>[t[0][12],t[6]])]).slice(0,512));
          }
        }
      }
      eq(Q.EX.t,n,'slider changed');eq(view(),original,'camera changed at '+n);
    }
  }
  const doc=projectDoc(true);
  const file=new File([JSON.stringify(doc).replace('"version":1','"version":9,"vers\\u0069on":1')],'dup.skin.json');
  const before=S.model;
  await expectReject(()=>LabSkin.replace('file',file),'duplicate version');
  ok(before===S.model,'unsafe duplicate replaced model');
  await openDoc(json(pack(),'.skin.json'));
  eq(slot().layers.at(-1).lmask.toDataURL(),empty,'saved mask reload');
  passed.push('E07 0/25/50/100/0, GLB positions, UVs, normals, indices, materials, transforms, camera, PNG collision, failed PNG, duplicate JSON');
  return passed;
}
