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
