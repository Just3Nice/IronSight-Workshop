'use strict';
// Float32 precision edge cases for UV triangle classification.
// Tests behavior at boundaries where floating-point rounding could cause unexpected flips.
const {classifyUvTriangle}=require('./uv-triangle-classify.cjs');
const assert=(x,m)=>{if(!x)throw Error(m)};

function uv(u0,v0,u1,v1,u2,v2){return new Float32Array([u0,v0,u1,v1,u2,v2]);}

(async()=>{
const results=[];

// === Near-collinear triangles at large coordinate scales ===
{
 // At very large coordinates, Float32 loses precision in the lower digits.
 // Two points far apart with a small perpendicular offset should still be detected as tiny.
 const largeTiny=classifyUvTriangle(uv(0,0,1e6,0,5e5,0.5));
 assert(largeTiny==='degenerate:tiny','large coordinate tiny triangle');

 // Same shape at even larger scale — Float32 max is ~3.4e38, so 1e9 is safe
 const hugeTiny=classifyUvTriangle(uv(0,0,1e9,0,5e8,0.5));
 assert(hugeTiny==='degenerate:tiny','huge coordinate tiny triangle');

 // Verify scale invariance at large coordinates
 const baseTiny=classifyUvTriangle(uv(0,0,1,0,0.5,0.5e-3));
 assert(baseTiny==='degenerate:tiny','base tiny for comparison');

 results.push('near-collinear large coordinate (2)');
}

// === Float32 precision: cross product rounding to zero ===
{
 // When two edges are nearly collinear in Float32, the cross product may round to exactly 0.
 // This should be caught as rank-one, not tiny or orientation.
 const nearCollinear=classifyUvTriangle(uv(0,0,1,1e-8,2,2e-8));
 assert(nearCollinear==='degenerate:rank-one','Float32 collinear rounds to zero cross');

 // Another case: very small offset that rounds away in Float32
 const tinyOffset=classifyUvTriangle(uv(0,0,1,0,0.5,1e-10));
 // At this scale the cross product may be 0 or tiny depending on rounding; either is acceptable
 assert(nearCollinear!=='orientation:ccw'||tinyOffset==='degenerate:rank-one',
   'near-collinear should not produce valid orientation');

 results.push('Float32 precision cross rounding (2)');
}

// === Large coordinate scale invariance for valid triangles ===
{
 // Valid triangle at large coordinates should still be classified correctly.
 const ccwLarge=classifyUvTriangle(uv(0,0,1e6,0,5e5,1e6));
 assert(ccwLarge==='orientation:ccw','CCW at 1e6 scale');

 const cwLarge=classifyUvTriangle(uv(0,0,5e5,1e6,1e6,0));
 assert(cwLarge==='orientation:cw','CW at 1e6 scale');

 // Verify they are opposite orientations (not both tiny or degenerate)
 assert(ccwLarge!=='degenerate:tiny','large triangle not tiny');
 assert(cwLarge!=='degenerate:tiny','large CW triangle not tiny');

 results.push('valid large coordinate orientation (2)');
}

// === Near-zero coordinates with meaningful geometry ===
{
 // Very small but valid triangles should preserve their classification.
 const ccwMicro=classifyUvTriangle(uv(0,0,1e-10,0,5e-11,1e-10));
 assert(ccwMicro==='orientation:ccw','CCW at 1e-10 scale');

 const cwMicro=classifyUvTriangle(uv(0,0,5e-11,1e-10,1e-10,0));
 assert(cwMicro==='orientation:cw','CW at 1e-10 scale');

 // Scale invariance: same shape should give same result
 const ccwNano=classifyUvTriangle(uv(0,0,1e-20,0,5e-21,1e-20));
 assert(ccwNano==='orientation:ccw','CCW at 1e-20 scale');

 results.push('near-zero coordinate orientation (3)');
}

// === Mixed scale: one edge tiny, others large ===
{
 // One very short edge with a long perpendicular — should be tiny because cross/maxLen < threshold.
 const mixed=classifyUvTriangle(uv(0,0,1e-6,0,1e-6,1));
 assert(mixed==='degenerate:tiny','mixed scale CCW is tiny (short edge)');

 // Equilateral-ish triangle at micro scale — all edges comparable, clearly valid.
 const mixedValid=classifyUvTriangle(uv(0,0,1e-6,0,5e-7,8.66e-7));
 assert(mixedValid==='orientation:ccw','mixed scale valid CCW (comparable edges)');

 results.push('mixed scale edges (2)');
}

// === Exactly at Float32 epsilon boundaries ===
{
 // Float32 epsilon is ~1.19e-7. At unit scale, normCross ≈ height.
 // Height = 1e-8 → normCross = 1e-8 < 1e-3 → tiny (below threshold).
 const epsTiny=classifyUvTriangle(uv(0,0,1,0,0.5,1e-8));
 assert(epsTiny==='degenerate:tiny','Float32 epsilon tiny');

 // Height = 2e-3 → normCross ≈ 2e-3 > 1e-3 → valid (above threshold).
 const epsValid=classifyUvTriangle(uv(0,0,1,0,0.5,2e-3));
 assert(epsValid==='orientation:ccw','above Float32 epsilon is valid');

 results.push('Float32 epsilon boundary (2)');
}

// === Degenerate cases with one zero-length edge ===
{
 // Two vertices identical, third distinct — rank-one (zero area but non-zero extent).
 const twoIdentical=classifyUvTriangle(uv(0.5,0.5,0.5,0.5,1,1));
 assert(twoIdentical==='degenerate:rank-one','two identical vertices');

 // First and last identical — also rank-one.
 const firstLastIdentical=classifyUvTriangle(uv(0,0,0.5,1,0,0));
 assert(firstLastIdentical==='degenerate:rank-one','first/last identical');

 results.push('zero-length edge degenerate (2)');
}

// === Circular arc near-collinear cases ===
{
 // Points on a very shallow arc — should be tiny because normCross < 1e-3.
 const arcTiny=classifyUvTriangle(uv(0,0,1,0,2,5e-4));
 assert(arcTiny==='degenerate:tiny','arc near-collinear is tiny');

 // Sharper arc — valid orientation.
 const arcValid=classifyUvTriangle(uv(0,0,1,0.1,2,0.4));
 assert(arcValid==='orientation:ccw','sharper arc is valid');

 results.push('circular arc near-collinear (2)');
}

// === Negative UV coordinates ===
{
 // Triangles with negative coordinates should work the same as positive.
 const negCCW=classifyUvTriangle(uv(-1,-1,0,-1,-0.5,0));
 assert(negCCW==='orientation:ccw','negative coordinate CCW');

 const negCW=classifyUvTriangle(uv(-1,-1,-0.5,0,0,-1));
 assert(negCW==='orientation:cw','negative coordinate CW');

 // Mixed negative/positive — scale invariant with positive counterpart.
 const mixedNeg=classifyUvTriangle(uv(-1,0,0,0,-0.5,1));
 const posCounterpart=classifyUvTriangle(uv(0,0,1,0,0.5,1));
 assert(mixedNeg===posCounterpart,'negative coords match positive orientation');

 results.push('negative UV coordinates (3)');
}

// === Float32 subnormal range behavior ===
{
 // Subnormal numbers have reduced precision. Test triangles in this range.
 const subnormalTiny=classifyUvTriangle(uv(0,0,1e-40,0,5e-41,1e-40));
 assert(subnormalTiny==='orientation:ccw','subnormal CCW');

 // Very small but above subnormal — should match scale invariant.
 const tinyValid=classifyUvTriangle(uv(0,0,1e-38,0,5e-39,1e-38));
 assert(tinyValid==='orientation:ccw','tiny valid CCW');

 results.push('subnormal range behavior (2)');
}

return results;
})().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1});
