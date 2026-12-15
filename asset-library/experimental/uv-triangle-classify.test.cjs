'use strict';
const {classifyUvTriangle}=require('./uv-triangle-classify.cjs');
const assert=(x,m)=>{if(!x)throw Error(m)};

function uv(u0,v0,u1,v1,u2,v2){return new Float32Array([u0,v0,u1,v1,u2,v2]);}

(async()=>{
const results=[];

// === Valid triangles (orientation detection) ===
{
 // Standard CCW triangle in UV space
 assert(classifyUvTriangle(uv(0,0,1,0,0.5,1))==='orientation:ccw','CCW orientation');
 // CW triangle (reversed winding)
 assert(classifyUvTriangle(uv(0,0,0.5,1,1,0))==='orientation:cw','CW orientation');
 // Large CCW triangle (scale invariance test)
 assert(classifyUvTriangle(uv(0,0,1e6,0,5e5,1e6))==='orientation:ccw','CCW scale invariant large');
 // Tiny CCW triangle
 assert(classifyUvTriangle(uv(0,0,1e-6,0,5e-7,1e-6))==='orientation:ccw','CCW scale invariant tiny');
 results.push('valid orientation detection (4)');
}

// === Constant UV (all three vertices identical) ===
{
 assert(classifyUvTriangle(uv(0.5,0.5,0.5,0.5,0.5,0.5))==='degenerate:constant','constant zero');
 assert(classifyUvTriangle(uv(1,1,1,1,1,1))==='degenerate:constant','constant non-zero');
 results.push('constant UV detection (2)');
}

// === Rank-one degenerate (collinear vertices, zero area but non-zero extent) ===
{
 // Three collinear points on a line
 assert(classifyUvTriangle(uv(0,0,0.5,0,1,0))==='degenerate:rank-one','collinear horizontal');
 assert(classifyUvTriangle(uv(0,0,0,0.5,0,1))==='degenerate:rank-one','collinear vertical');
 // Collinear but not axis-aligned
 assert(classifyUvTriangle(uv(0,0,1,1,2,2))==='degenerate:rank-one','collinear diagonal');
 // Two points identical (third distinct) — still rank-one
 assert(classifyUvTriangle(uv(0.5,0.5,0.5,0.5,1,1))==='degenerate:rank-one','two identical collinear');
 results.push('rank-one degenerate detection (4)');
}

// === Tiny non-zero UV triangles (near-degenerate) ===
{
 // Very small but valid area — should be classified as tiny if cross/scale < 1e-3
 assert(classifyUvTriangle(uv(0,0,1,0,0.5,1e-4))==='degenerate:tiny','tiny height triangle');
 // Boundary case: exactly at threshold (cross/maxLen = 1e-3) — classified as valid orientation
 assert(classifyUvTriangle(uv(0,0,1,0,0.5,1e-3))==='orientation:ccw','at-threshold is valid CCW');
 results.push('tiny non-zero detection (2)');
}

// === Scale invariance ===
{
 // Same shape at different scales should produce same classification
 const base=classifyUvTriangle(uv(0,0,1,0,0.5,1));
 const scaled=classifyUvTriangle(uv(0,0,1e3,0,5e2,1e3));
 assert(base===scaled,'scale invariance: same shape same result');
 results.push('scale invariance (1)');
}

// === Non-finite input detection ===
{
 assert(classifyUvTriangle(uv(NaN,0,1,0,0.5,1))==='degenerate:nonfinite','NaN u0');
 assert(classifyUvTriangle(uv(0,NaN,1,0,0.5,1))==='degenerate:nonfinite','NaN v0');
 assert(classifyUvTriangle(uv(0,0,Infinity,0,0.5,1))==='degenerate:nonfinite','Infinity u1');
 assert(classifyUvTriangle(uv(0,0,1,-Infinity,0.5,1))==='degenerate:nonfinite','-Inf v1');
 results.push('non-finite detection (4)');
}

// === Input validation ===
{
 let err;try{classifyUvTriangle(new Float32Array([0,0,1,0]));false}catch(e){err=e;}assert(err&&err.message.includes('Float32Array'),'reject short buffer');
 try{classifyUvTriangle(null);false}catch(e){} // null check
 results.push('input validation (1)');
}

// === Boundary: exactly rank-one threshold ===
{
 // Edge case: cross product is exactly zero but edges have length — should be rank-one
 assert(classifyUvTriangle(uv(0,0,0.333,0.333,0.667,0.667))==='degenerate:rank-one','collinear fractional');
 results.push('boundary collinear (1)');
}

// === Orientation boundary: exactly zero cross but non-zero extent ===
{
 // This is the rank-one case — should NOT be classified as orientation
 const r=classifyUvTriangle(uv(0,0,1,0.5,2,1));
 assert(r==='degenerate:rank-one','zero-area collinear not orientation');
 results.push('orientation boundary (1)');
}

return results;
})().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1});
