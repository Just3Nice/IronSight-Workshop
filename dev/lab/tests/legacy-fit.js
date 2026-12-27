// These are user-owned, legacy preview entries. Their names are not a fit table.
async function testLegacyPairs(){
  const {S,LabSkin,slot,Fitting:F,undo,redo,projectDoc,renderView,makeCanvas,commitProps,composeTo}=Q;
  const pairs=[['v-m4a1-turquois-m4acc-m','opt-bravo4_1'],['aug-a3','opt-carbineoptic_1']];
  if(!F.list().some(x=>x.id==='legacy-opt-bravo4_1'))return [];
  const summary=[],assert=(v,k)=>{if(!v)throw Error(k);};
  const clean=x=>{delete x.saved;return JSON.stringify(x);};
  const pixel=()=>{
    const c=makeCanvas(256).getContext('2d',{willReadFrequently:true});
    composeTo(slot(),c,256);
    return c.getImageData(0,0,256,256).data;
  };
  const diff=(a,b)=>a.reduce((n,v,i)=>n+(v!==b[i]),0);
  for(const [body,scope] of pairs){
    await LabSkin.replace('game','legacy-'+body);
    commitProps(()=>slot().layers.push({name:'A',id:'testLayer',color:'#83d2aa',opacity:.13,blend:'source-over',visible:true,type:'fill',where:'all'}));
    const host=clean(projectDoc(true)),tex=pixel();
    const model=S.model,hist=S.hist;
    await F.start('current');
    assert(clean(projectDoc(true))===host,'clone');
    await F.install({game:'legacy-'+scope});
    assert(F.stats().manual&&S.model.id==='legacy-'+scope,'manual only');
    const {side,mount,mod}=F.inspect().session;
    assert(side.placements[0].source.kind==='manual'&&mount.visible,'manual placement');
    const base=pixel();
    F.paint('#ed4c1d',.80);
    F.edit('rotate',1,7.5);
    const after=pixel(),appearance=clean(projectDoc(true));
    assert(diff(base,after)>8000,'module color');
    const placement=JSON.stringify(F.inspect().session.side);
    const poses=()=>{
      F.updateMatrix();
      const {session}=F.inspect();
      return session.host.st.model.root.matrixWorld.clone().invert().multiply(session.mod.st.model.root.matrixWorld).elements;
    };
    const matrix=poses();renderView();
    F.choose('host',false);
    assert(clean(projectDoc(true))===host&&!diff(tex,pixel()),'paint bled onto host');
    F.choose('optic',false);F.toggle();assert(!F.stats().visible,'hide');
    F.toggle();assert(F.stats().visible,'show');
    const pack=await F.io.pack(F.files());
    F.close(true);
    assert(S.model===model&&hist===S.hist&&host===clean(projectDoc(true)),'did not restore source');
    await F.open(new File([pack.bytes],'local.assembly.zip'));
    const max=Math.max(...poses().map((v,i)=>Math.abs(v-matrix[i])));
    const d=diff(after,pixel());
    assert(max<1e-6&&placement===JSON.stringify(F.inspect().session.side)&&!d&&appearance===clean(projectDoc(true)),'reopen');
    renderView();F.detach();
    const changed=diff(tex,pixel());
    assert(!changed&&clean(projectDoc(true))===host,'host changed');
    undo();assert(F.inspect().session.mod.id===mod.id&&!diff(after,pixel()),'recovery');
    redo();assert(!F.stats().attached,'remove again');
    F.close(true);
    summary.push({body,scope,manual:true,hostChanged:changed,opticChanged:d,maxMatrixDelta:max});
  }
  return summary;
}

// Apply a controlled design from one native v1 M4 copy to one manually chosen
// material on a rifle, a bullpup, a handgun and a three-material model. Keep
// every byte that belongs to these assets inside this test context.
async function testLegacyTransfer(body,from){
  const {LabSkin,Transfer:X,Local,S,slot,projectDoc,makeCanvas,composeTo,stillFrame,openDoc,exportAll}=Q;
  const check=(v,k)=>{if(!v)throw Error(body+' / '+k);};
  const clean=d=>{delete d.saved;return JSON.stringify(d);};
  const diff=(a,b)=>a.reduce((n,x,i)=>n+Number(x!==b[i]),0);
  const pixels=(s=slot())=>{
    const c=makeCanvas(256).getContext('2d',{willReadFrequently:true});
    stillFrame(()=>composeTo(s,c,256));return c.getImageData(0,0,256,256).data;
  };
  await LabSkin.replace('game','legacy-'+body);
  const first=pixels(),others=S.slots.slice(1).map(pixels);
  const fixture=from?window.sourceDesign:transferFixture(Q);
  X.sourceFile(fixture);
  const proposed=X.giveFile(fixture,0);
  const a=await X.prepare(proposed,{selected:proposed.layers.map((_,i)=>i),withFinish:true});
  const renders=X.preview(a,324,138);
  const colors=renders.map(c=>{
    const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    const set=new Set();for(let i=0;i<d.length;i+=4)set.add(d[i]+256*d[i+1]+65536*d[i+2]);
    return set.size;
  });
  check(colors.every(n=>n>25),'two sides');
  X.apply(a);
  const A=JSON.parse(LabSkin.saveText());
  if(!from)window.sourceDesign=structuredClone(A);
  const appearance=pixels();
  check(diff(appearance,first)>1000,'no visible colour change');
  const time=A.slots[0].layers[1].anim;
  check(time.dir===0&&Math.abs(1/(.08*time.speed)-10)<1e-9,'motion');
  await openDoc(A);
  const B=JSON.parse(LabSkin.saveText());
  const delta=diff(pixels(),appearance);
  check(!delta&&clean(A)===clean(B),'A to B, differing channels '+delta);
  check(others.every((values,i)=>!diff(values,pixels(S.slots[i+1]))),'unselected material');
  let zip;
  const write=Local.save;
  Local.save=async(name,data)=>{zip=fflate.unzipSync(data);return true;};
  try{await exportAll();}finally{Local.save=write;}
  check(zip,'ZIP missing');
  if(body==='acr'){
    const bytes=zip[Object.keys(zip).find(k=>k.endsWith('.glb'))];check(bytes?.length>1024,'empty GLB');
    const chunks=[];
    for(let n=0;n<bytes.length;n+=8192)chunks.push(String.fromCharCode(...bytes.subarray(n,n+8192)));
    window.privateModel=btoa(chunks.join(''));
  }
  const inner=JSON.parse(new TextDecoder().decode(zip[Object.keys(zip).find(k=>k.endsWith('.skin.json'))]));
  check(clean(B)===clean(inner),'B to exported project');
  return {body,materials:S.slots.length,colors,delta,layerCount:B.slots[0].layers.length,period:10};
}
