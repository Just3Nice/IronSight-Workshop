// Stage 4: independent placement foundation. No game asset or socket data embedded.
'use strict';
function check(ok,msg){if(!ok)throw new Error(msg)}

function record(v,keys,label){check(v!==null&&typeof v==="object"&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null),label+": object required");check(Object.keys(v).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(v,k)),label+": unexpected or missing fields")}

function id(v){check(typeof v==="string"&&/^[a-zA-Z0-9_-]{1,64}$/.test(v),"invalid stable ID");return v}

function vec(v,n,label){check(Array.isArray(v)&&v.length===n&&v.every(x=>typeof x==="number"&&Number.isFinite(x)),label+": invalid vector");return v.slice()}

function transform(v){record(v,["position","rotation","scale"],"transform");const position=vec(v.position,3,"position"),rotation=vec(v.rotation,4,"quaternion"),scale=vec(v.scale,3,"scale");check(Math.abs(Math.hypot(...rotation)-1)<=1e-6,"quaternion must be normalized");check(scale.every(x=>x>0),"scale must be positive");return {position,rotation,scale}}

function source(v){check(v&&typeof v==="object","mount source required");if(v.kind==="manual"){record(v,["kind"],"manual source");return {kind:"manual"}}record(v,["kind","socketId","evidence"],"socket source");check(v.kind==="socket"&&typeof v.evidence==="string"&&v.evidence.trim().length>0&&v.evidence.length<=512,"socket provenance required");return {kind:"socket",socketId:id(v.socketId),evidence:v.evidence}}

function rule(v){record(v,["hostAssetId","moduleAssetId","mountType","source","limits"],"compatibility");const hostAssetId=id(v.hostAssetId),moduleAssetId=id(v.moduleAssetId),mountType=id(v.mountType),src=source(v.source);check(hostAssetId!==moduleAssetId,"self mounting unsupported");record(v.limits,["positionMin","positionMax","scaleMin","scaleMax","allowRotation"],"limits");const l=v.limits;const limits={positionMin:vec(l.positionMin,3,"positionMin"),positionMax:vec(l.positionMax,3,"positionMax"),scaleMin:vec(l.scaleMin,3,"scaleMin"),scaleMax:vec(l.scaleMax,3,"scaleMax"),allowRotation:l.allowRotation};check(typeof limits.allowRotation==="boolean","allowRotation required");for(let i=0;i<3;i++)check(limits.positionMin[i]<=limits.positionMax[i]&&limits.scaleMin[i]>0&&limits.scaleMin[i]<=limits.scaleMax[i],"invalid bounds");return {hostAssetId,moduleAssetId,mountType,source:src,limits}}

function sameSource(a,b){return a.kind===b.kind&&(a.kind==="manual"||(a.socketId===b.socketId&&a.evidence===b.evidence))}

function validated(v){record(v,["format","version","hostDocumentId","hostAssetId","compatibility","placements"],"attachment sidecar");check(v.format==="workshop-attachments"&&v.version===1,"unsupported attachment format");const hostDocumentId=id(v.hostDocumentId),hostAssetId=id(v.hostAssetId);check(Array.isArray(v.compatibility)&&v.compatibility.length<=128&&Array.isArray(v.placements)&&v.placements.length<=32,"attachment count limit");const compatibility=v.compatibility.map(rule);const ruleKeys=new Set();for(const c of compatibility){check(c.hostAssetId===hostAssetId,"foreign host compatibility");const k=JSON.stringify([c.moduleAssetId,c.mountType,c.source.kind,c.source.socketId||""]);check(!ruleKeys.has(k),"duplicate compatibility rule");ruleKeys.add(k)}const seen=new Set(),docs=new Set(),slots=new Set();const placements=v.placements.map(p=>{record(p,["id","moduleDocumentId","moduleAssetId","mountType","source","transform"],"placement");const q={id:id(p.id),moduleDocumentId:id(p.moduleDocumentId),moduleAssetId:id(p.moduleAssetId),mountType:id(p.mountType),source:source(p.source),transform:transform(p.transform)};check(!seen.has(q.id)&&!docs.has(q.moduleDocumentId)&&q.moduleDocumentId!==hostDocumentId,"duplicate or recursive document");seen.add(q.id);docs.add(q.moduleDocumentId);const c=compatibility.find(x=>x.moduleAssetId===q.moduleAssetId&&x.mountType===q.mountType&&sameSource(x.source,q.source));check(c,"no matching compatibility rule");if(q.source.kind==="socket"){check(!slots.has(q.source.socketId),"socket already occupied");slots.add(q.source.socketId)}const l=c.limits,t=q.transform;for(let i=0;i<3;i++)check(t.position[i]>=l.positionMin[i]&&t.position[i]<=l.positionMax[i]&&t.scale[i]>=l.scaleMin[i]&&t.scale[i]<=l.scaleMax[i],"transform outside declared bounds");check(l.allowRotation||Math.hypot(...t.rotation.slice(0,3))<=1e-6,"rotation not allowed");return q});return {format:v.format,version:1,hostDocumentId,hostAssetId,compatibility,placements}}

function parse(text){check(typeof text==="string"&&text.length<=262144,"attachment sidecar too large");return validated(JSON.parse(text))}

function serialize(v){return JSON.stringify(validated(v))}

function add(v,p){const d=validated(v);return validated({...d,placements:[...d.placements,p]})}

function reposition(v,placementId,t){const d=validated(v);check(d.placements.some(p=>p.id===placementId),"placement not found");return validated({...d,placements:d.placements.map(p=>p.id===placementId?{...p,transform:t}:p)})}

function remove(v,placementId){const d=validated(v);check(d.placements.some(p=>p.id===placementId),"placement not found");return validated({...d,placements:d.placements.filter(p=>p.id!==placementId)})}

function exportLoss(v){const d=validated(v);return d.placements.map(p=>({placementId:p.id,code:"ATTACHMENT_NOT_SUPPORTED",targets:["IRC1","IRC2","workshop-v6"]}))}

function matrix(v){const t=transform(v),[x,y,z,w]=t.rotation,[sx,sy,sz]=t.scale,[a,b,c]=t.position;return [(1-2*(y*y+z*z))*sx,2*(x*y+z*w)*sx,2*(x*z-y*w)*sx,0,2*(x*y-z*w)*sy,(1-2*(x*x+z*z))*sy,2*(y*z+x*w)*sy,0,2*(x*z+y*w)*sz,2*(y*z-x*w)*sz,(1-2*(x*x+y*y))*sz,0,a,b,c,1]}
module.exports = {validated,parse,serialize,add,reposition,remove,exportLoss,matrix};
