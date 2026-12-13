// node real.test.cjs TF2_Workshop_Particles.zip (requires @napi-rs/canvas)
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createCanvas,Image,ImageData}=require('@napi-rs/canvas');
Object.assign(global,{Image,ImageData,mk:(w,h=w)=>createCanvas(w,h)});
const code=['zip98.js','sheet.js','parser.js','material.js','assets.js'].map(f=>fs.readFileSync(__dirname+'/'+f,'utf8')).join('\n');
vm.runInThisContext(code);
function getPaint(file){
 const u=fs.readFileSync(file,'utf8');
 return vm.runInThisContext('(()=>{const cache=new Map();'+u.slice(u.indexOf(' function paint('),u.indexOf(' let rows='))+';return paint})()')
}
const paint=getPaint(__dirname+'/ui97.js');
const before=process.env.COMPARE98?getPaint(process.env.COMPARE98+'/ui97.js'):null;
function data(c){return c.getContext('2d').getImageData(0,0,c.width,c.height).data}
function report(c){
 const d=data(c);let corners=0,black=0,glow=0,peak=0,border=0;
 for(let i=0;i<d.length;i+=4){
  const x=i/4%c.width,y=Math.floor(i/(4*c.width)),a=d[i+3],v=Math.max(d[i],d[i+1],d[i+2]);
  if(v<6&&a>100)black++;
  if(v*a>128*255)glow++;
  if((x<4||x>=c.width-4)&&(y<4||y>=c.height-4))corners=Math.max(corners,a);
  if(!x||!y||x===c.width-1||y===c.height-1)border=Math.max(border,a);
  peak=Math.max(peak,v*a/255)
 }
 return {corners,black,glow,peak,border}
}
(async()=>{
 const files=await readZip98(await fs.openAsBlob(process.argv[2]||'particles.zip'));
 await importFiles97(files,()=>{});
 const systems=['unusual_tesla_flash','unusual_constellation_green_parent','unusual_sixthsense_pink_parent'];
 const selected=[];
 for(const f of files.filter(x=>x.name.endsWith('.pcf')))for(const s of parsePCF96(new Uint8Array(await f.arrayBuffer()))){
  if(systems.includes(s.name))selected.push(compile96(s))
 }
 assert.equal(selected.length,3);
 let count=0,cards=0,lights=0,oldBlack=0,black=0;
 for(const spec of selected){
  const p=await prepare98(spec,()=>true);assert.equal(p.failures,0);
  const result=JSON.parse(JSON.stringify(p.result));
  let visible=0,litFrames=0;
  for(const l of result.layers){const im=sprite97(l);if(im.decode)await im.decode()}
  for(let frame=0;frame<60;frame++){
   const {out}=particles96(result,.011+frame/30);
   const seen=new Set();let lit=false;
   for(const [x,y,z,r,R,G,B,A,j,roll,...uv] of out){
    const l=result.layers[j],key=j+' '+uv;
    if(seen.has(key))continue;seen.add(key);
    const pic=paint(l,R*l.gain97,G*l.gain97,B*l.gain97,uv);
    assert(pic);cards++;
    if(pic.light){
     const a=report(pic.canvas);black+=a.black;lights++;if(a.peak>5&&A>.01){visible++;lit=true}
     if(before)oldBlack+=report(before(l,R*l.gain97,G*l.gain97,B*l.gain97,uv)).black
    }
   }
   count++;if(lit)litFrames++
  }
  console.log(result.name,{visible,litFrames});assert(visible>0)
 }
 console.log({count,cards,lights,oldBlack,black});assert(lights>0);assert.equal(black,0);if(before)assert(oldBlack>0);
 for(const name of ['softglow','whirl_streak','whirl_wind','whirl_glow','chainrope','light_add','smoke2lit','sixthsense_animated','animconstellations']){
  const file=files.find(x=>x.name===name+'.vtf');assert(file,name);
  const orig=await texture98(file);
  if(process.env.DUMP99&&orig.sheets98.length){
   const frames=orig.sheets98.flatMap(s=>s.frames).map(f=>f.rect.join(' '));
   fs.writeFileSync(name+'.frames',frames.join('\n')+'\n')
  }
  const l={...orig,material:name,vmt97:true,add97:false};
  const im=sprite97(l);await im.decode();const uv=frame98(l,0,0,0);
  if(name==='softglow'||name==='sixthsense_animated'||name==='animconstellations')l.add97=true;
  const pic=paint(l,1,1,1,uv);
  if(name==='animconstellations'||name==='sixthsense_animated'){
   const frames=orig.sheets98.flatMap(s=>s.frames);
   const visible=frames.map(f=>report(paint(l,1,1,1,f.rect).canvas));
   const lit=visible.filter(p=>p.peak>16).length;
   assert(lit>frames.length/2);assert(visible.every(p=>p.black===0));
   console.log('atlas',name,lit,'of',frames.length,'above 16/255')
  }
  console.log(name,pic.light,report(pic.canvas));
  assert.equal(pic.light,name!=='smoke2lit',name);
  if(name==='softglow'){
   const r=report(pic.canvas);assert(r.peak>200&&r.corners===0&&r.black===0&&r.border===0);
   if(before){const old=report(before(l,1,1,1,uv));console.log('0.98 softglow',old);assert.equal(old.corners,255)}
  }
  if(name==='smoke2lit'){
   const s=paint(l,0,0,0,uv);assert(report(s.canvas).black>0);
  }
  if(process.env.DUMP99){
   const c=mk(im.width,im.height);c.getContext('2d').drawImage(im,0,0);
   const d=data(c);for(let i=0;i<d.length;i+=4)for(let j=0;j<3;j++)d[i+j]=d[i+j]*d[i+3]/255;
   fs.writeFileSync(name+'.rgba',d);
   fs.writeFileSync(name+'.info',[im.width,im.height,...uv].join(' '));
  }
 }
})()
