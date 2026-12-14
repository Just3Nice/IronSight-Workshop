'use strict';
function suite(T){let n=0;const ok=(v,m)=>{if(!v)throw Error(m);n++},bad=(fn,msg)=>{let e;try{fn()}catch(x){e=x}ok(e&&e.message.includes(msg),'guard: '+msg)};
 const canvas={width:4096,height:4096},layer={name:'Ice highlights',canvas,visible:true,opacity:50,mask:null},other={...layer,name:'Other',opacity:100};
 const surface={selected:1,layers:[other,layer]},before=JSON.stringify(surface),a=T.selectedRaster(surface);
 ok(a.canvas===canvas,'selected canvas');ok(a.meta.name==='Ice highlights'&&a.meta.opacity===50&&a.meta.selectedIndex===1,'selected metadata');ok(JSON.stringify(surface)===before,'no mutation');ok(a.meta.sourceSize===4096&&!a.meta.maskBypassed,'dimensions and mask');
 bad(()=>T.selectedRaster(null),'Select an existing');bad(()=>T.selectedRaster({...surface,selected:2}),'Select an existing');
 for(const opacity of [0,-1,101,NaN])bad(()=>T.selectedRaster({selected:0,layers:[{...layer,opacity}]}),'positive opacity');
 bad(()=>T.selectedRaster({selected:0,layers:[{...layer,visible:false}]}),'visible');bad(()=>T.selectedRaster({selected:0,layers:[{...layer,canvas:{width:4096,height:2048}}]}),'dimensions');bad(()=>T.selectedRaster({selected:0,layers:[{...layer,mask:{},bypass:false}]}),'Active layer mask');
 ok(T.selectedRaster({selected:0,layers:[{...layer,mask:{},bypass:true}]}).meta.maskBypassed,'explicit bypass');
 const source={model:{id:'a',parts:[]},meta:{uvColumns:1},texture:{width:1,height:1,base64:'/////w=='},textureMode:'layer',layerMeta:a.meta},target={model:{id:'b',parts:[]},meta:{uvColumns:1}};
 const json=JSON.parse(T.bundle(source,target));ok(json.meta.textureMode==='layer'&&json.meta.sourceLayer.name==='Ice highlights','bundle metadata');ok(!('canvas' in json.meta.sourceLayer),'no live canvas serialization');return n
}
console.log('PASS '+suite(require('./transfer-snapshot.cjs'))+' selected raster assertions');
