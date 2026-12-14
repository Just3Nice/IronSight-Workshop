'use strict';
const {sampleHeight16,glsl}=require('./height16-preview.cjs');
// Single-column diagnostic: the sidecar holds already-composed Height,
// not raw layer data. Preserve the native derivative spacing and coverage.
// Any incomplete sidecar stencil uses the entire legacy slope, never mixes axes.
function previewSlope(texture,u,v,step,legacySlope,coverageAt,enabled){
 if(!enabled)return legacySlope.slice();
 const clamp=x=>Math.max(0,Math.min(1,x));
 const taps=[[u,v],[u-step,v],[u+step,v],[u,v-step],[u,v+step]];
 // Do not extend a single-column sidecar across wrapped UV boundaries.
 if(taps.some(([x,y])=>x<0||x>1||y<0||y>1))return legacySlope.slice();
 const s=taps.map(([x,y])=>sampleHeight16(texture,clamp(x),clamp(y)));
 if(s.some(t=>t.coverage<.999999))return legacySlope.slice();
 const e=s.map((t,i)=>.5+(t.height-.5)*coverageAt(...taps[i]));
 return [e[1]-e[2],e[3]-e[4]];
}
const shader=glsl+`
uniform float uHeight16Enabled;
vec2 height16MaterialSlope(vec2 uv,vec2 du,vec2 legacy){
 if(uHeight16Enabled<.5)return legacy;
 vec2 p=uv;
 if(any(lessThan(p-du-du.yx,vec2(0.)))||any(greaterThan(p+du+du.yx,vec2(1.))))return legacy;
 vec2 c=height16Sample(p),l=height16Sample(p-du),r=height16Sample(p+du),t=height16Sample(p-du.yx),b=height16Sample(p+du.yx);
 if(min(c.y,min(min(l.y,r.y),min(t.y,b.y)))<.999999)return legacy;
 float hl=mix(.5,l.x,tile(p-du,0.).a),hr=mix(.5,r.x,tile(p+du,0.).a);
 float ht=mix(.5,t.x,tile(p-du.yx,0.).a),hb=mix(.5,b.x,tile(p+du.yx,0.).a);
 return vec2(hl-hr,ht-hb);
}
`;
function adaptNormalExcerpt(source){
 const anchor='tn.xy+=coverage*(nh.xy*255.0-128.0)/127.0+2.0*slope;';
 if(typeof source!=='string'||source.split(anchor).length!==2)throw Error('production normal excerpt changed');
 return source.replace(anchor,'slope=height16MaterialSlope(vUv,du,slope);\n          '+anchor);
}
module.exports={previewSlope,shader,adaptNormalExcerpt};
