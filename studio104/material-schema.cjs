'use strict';
function createMaterialAPI(){
 const req=(ok,msg)=>{if(!ok)throw Error(msg)};
 const exact=(x,keys)=>req(x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(x,k)),'invalid fields');
 const num=(x,lo,hi)=>{req(typeof x==='number'&&Number.isFinite(x)&&x>=lo&&x<=hi,'number out of range');return x};
 const vec=(x,n,lo,hi)=>{req(Array.isArray(x)&&x.length===n,'invalid vector');return Array.from(x,v=>num(v,lo,hi))};
 const id=x=>{req(typeof x==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(x),'invalid stable ID');return x};
 const ref=x=>x===null?null:id(x);
 const defaults=()=>({baseColor:[1,1,1],baseColorMap:null,metallic:0,roughness:.5,normalMap:null,normalStrength:1,ao:1,aoMap:null,emissive:[0,0,0],emissiveStrength:0,opacity:1,clearcoat:0,transmission:0,ior:1.5,iridescence:0,anisotropy:0,projection:{mode:'uv',axis:'z',tiling:[1,1],offset:[0,0],angle:0,sharpness:4}});
 function projection(x){exact(x,Object.keys(defaults().projection));req(['uv','planar','triplanar'].includes(x.mode)&&['x','y','z'].includes(x.axis),'invalid projection');return {mode:x.mode,axis:x.axis,tiling:vec(x.tiling,2,.001,256),offset:vec(x.offset,2,-256,256),angle:num(x.angle,-Math.PI,Math.PI),sharpness:num(x.sharpness,1,16)}}
 function material(x){exact(x,Object.keys(defaults()));return {baseColor:vec(x.baseColor,3,0,1),baseColorMap:ref(x.baseColorMap),metallic:num(x.metallic,0,1),roughness:num(x.roughness,.045,1),normalMap:ref(x.normalMap),normalStrength:num(x.normalStrength,0,2),ao:num(x.ao,0,1),aoMap:ref(x.aoMap),emissive:vec(x.emissive,3,0,1),emissiveStrength:num(x.emissiveStrength,0,8),opacity:num(x.opacity,0,1),clearcoat:num(x.clearcoat,0,1),transmission:num(x.transmission,0,1),ior:num(x.ior,1,2.5),iridescence:num(x.iridescence,0,1),anisotropy:num(x.anisotropy,-1,1),projection:projection(x.projection)}}
 function validate(x){exact(x,['format','version','assetId','material','overrides']);req(x.format==='workshop-materials'&&x.version===1,'unsupported format');req(Array.isArray(x.overrides)&&x.overrides.length<=512,'override limit');const seen=new Set();return {format:x.format,version:1,assetId:id(x.assetId),material:material(x.material),overrides:x.overrides.map(o=>{exact(o,['partId','material']);const k=id(o.partId);req(!seen.has(k),'duplicate part');seen.add(k);return {partId:k,material:material(o.material)}})}}
 function parse(s){req(typeof s==='string'&&s.length<=1048576,'sidecar size');return validate(JSON.parse(s))}
 function serialize(x){const s=JSON.stringify(validate(x));req(s.length<=1048576,'sidecar size');return s}
 const unsupported=['normalMap','normalStrength','aoMap','opacity','clearcoat','transmission','ior','iridescence','anisotropy'];
 function limitations(m){m=material(m);const d=defaults();return unsupported.filter(k=>JSON.stringify(m[k])!==JSON.stringify(d[k])).map(field=>({field,code:'PREVIEW_UNSUPPORTED'}))}
 function exportLoss(x,target){const v=validate(x);req(['IRC1','IRC2','workshop-v6','material-sidecar-v1'].includes(target),'unknown target');if(target==='material-sidecar-v1')return [];const loss=[{field:'workshop-materials',code:'SIDECAR_NOT_REPRESENTABLE',target}];const d=defaults();for(const [partId,m] of [['default',v.material],...v.overrides.map(o=>[o.partId,o.material])])for(const field of Object.keys(m))if(JSON.stringify(m[field])!==JSON.stringify(d[field]))loss.push({partId,field,code:'NOT_VERIFIED_FOR_TARGET',target});return loss}
 function exportGuard(x,target,allowLoss=false){const loss=exportLoss(x,target);return {allowed:!loss.length||allowLoss===true,loss}}
 function coordinates(p,n,uv,pr){const v=vec(p,3,-1e6,1e6),normal=vec(n,3,-1e6,1e6),u=vec(uv,2,-1e6,1e6),q=projection(pr);const norm=Math.hypot(...normal);req(norm>1e-12,'zero normal');const t=a=>{const x=a[0]*q.tiling[0],y=a[1]*q.tiling[1],c=Math.cos(q.angle),s=Math.sin(q.angle);return [c*x-s*y+q.offset[0],s*x+c*y+q.offset[1]]};const planes=[[v[2],v[1]],[v[0],v[2]],[v[0],v[1]]];if(q.mode==='uv')return [{uv:t(u),weight:1}];if(q.mode==='planar')return [{uv:t(planes['xyz'.indexOf(q.axis)]),weight:1}];const w=normal.map(x=>Math.pow(Math.abs(x)/norm,q.sharpness)),sum=w.reduce((a,b)=>a+b,0);return planes.map((a,i)=>({uv:t(a),weight:w[i]/sum}))}
 return {defaults,material,projection,validate,parse,serialize,limitations,exportLoss,exportGuard,coordinates}
}
const WorkshopMaterials104=createMaterialAPI();
if(typeof module!=='undefined')module.exports=WorkshopMaterials104;
