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

 // Adjacent Float32 values around the true 1e-3 boundary:
 // Math.fround(0.001) = 0.001000000047... > 0.001 (above threshold).
 const belowF32=classifyUvTriangle(uv(0,0,1,0,0.5,Math.fround(0.001)-1e-9));
 assert(belowF32==='degenerate:tiny','below Float32 1e-3 is degenerate');

 // Mirrored CW apex at same height — should be tiny (orientation-independent).
 // Reverse vertex order only (not reflect) to flip winding while keeping same shape.
 const cwTiny=classifyUvTriangle(uv(0,0,0.5,1e-4,1,0));
 assert(cwTiny==='degenerate:tiny','CW mirrored tiny triangle');

 results.push('tiny non-zero detection (3)');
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

// === Tiny nonzero UV triangles — scale invariance near threshold ===
{
 // For base=1, midpoint apex at height h: cross = h, maxLen ≈ 1 → normCross ≈ h.
 // At unit scale: base=1, height=5e-4 → normCross≈5e-4 (below 1e-3)
 const unitTiny=classifyUvTriangle(uv(0,0,1,0,0.5,1e-4));
 assert(unitTiny==='degenerate:tiny','unit-scale tiny triangle');

 // Same shape at micro scale: base=1e-6, height=5e-10 → normCross≈5e-4 (scale invariant)
 const microTiny=classifyUvTriangle(uv(0,0,1e-6,0,5e-7,5e-10));
 assert(microTiny==='degenerate:tiny','micro-scale tiny triangle');

 // Same shape at nano scale: base=1e-9, height=5e-13 → normCross≈5e-4 (scale invariant)
 const nanoTiny=classifyUvTriangle(uv(0,0,1e-9,0,5e-10,5e-13));
 assert(nanoTiny==='degenerate:tiny','nano-scale tiny triangle');

 // Same shape at pico scale: base=1e-12, height=5e-16 → normCross≈5e-4 (scale invariant)
 const picoTiny=classifyUvTriangle(uv(0,0,1e-12,0,5e-13,5e-16));
 assert(picoTiny==='degenerate:tiny','pico-scale tiny triangle');

 // Boundary just below threshold at unit scale — should be tiny
 const justBelow=classifyUvTriangle(uv(0,0,1,0,0.5,9.99e-4));
 assert(justBelow==='degenerate:tiny','just below 1e-3 is degenerate');

 // Boundary just above threshold at unit scale — valid CCW
 const justAbove=classifyUvTriangle(uv(0,0,1,0,0.5,1.001e-3));
 assert(justAbove==='orientation:ccw','just above 1e-3 is valid');

 results.push('tiny nonzero scale invariance (6)');
}

// === Scale invariance — extreme dynamic range for valid triangles ===
{
 // A shape with normCross ≈ 0.5 at small scale should be CCW at any scale
 const ccwSmall=classifyUvTriangle(uv(0,0,1e-12,0,5e-13,1e-12));
 assert(ccwSmall==='orientation:ccw','CCW at 1e-12 scale');

 // Same shape scaled to huge range — still CCW
 const ccwHuge=classifyUvTriangle(uv(0,0,1e12,0,5e11,1e12));
 assert(ccwHuge==='orientation:ccw','CCW at 1e12 scale');

 // Verify they match (scale invariance)
 assert(ccwSmall===ccwHuge,'scale invariant CCW across 24 orders of magnitude');

 results.push('extreme dynamic range scale invariance (3)');
}

// === Degenerate:tiny boundary precision ===
{
 // Exactly at threshold — should be valid orientation (not tiny)
 const atThreshold=classifyUvTriangle(uv(0,0,1,0,0.5,1e-3));
 assert(atThreshold==='orientation:ccw','exactly at 1e-3 is valid');

 // Just below threshold — should be tiny
 const justBelow=classifyUvTriangle(uv(0,0,1,0,0.5,9.999e-4));
 assert(justBelow==='degenerate:tiny','just below 1e-3 is degenerate');

 // Far below threshold — definitely tiny
 const farBelow=classifyUvTriangle(uv(0,0,1,0,0.5,1e-6));
 assert(farBelow==='degenerate:tiny','far below threshold is degenerate');

 results.push('tiny boundary precision (3)');
}

// === Edge cases with asymmetric triangles ===
{
 // Very thin triangle: base=1, height=5e-4 → normCross≈1e-3 (at boundary) — should be tiny
 const thin=classifyUvTriangle(uv(0,0,1,0,0.5,5e-4));
 assert(thin==='degenerate:tiny','thin triangle near collinear');

 // Same shape scaled up — still tiny (scale invariant)
 const thinScaled=classifyUvTriangle(uv(0,0,1e6,0,5e5,5e2));
 assert(thinScaled==='degenerate:tiny','thin triangle scale invariant');

 // Asymmetric valid triangle at multiple scales — all CCW
 const asymSmall=classifyUvTriangle(uv(0,0,1e-3,0,5e-4,1e-3));
 const asymLarge=classifyUvTriangle(uv(0,0,1e6,0,5e5,1e6));
 assert(asymSmall==='orientation:ccw','asymmetric CCW small');
 assert(asymLarge==='orientation:ccw','asymmetric CCW large');
 assert(asymSmall===asymLarge,'asymmetric scale invariant');

 results.push('asymmetric triangle coverage (4)');
}

// === Near-constant UV (two vertices nearly identical, third distinct but tiny offset) ===
{
 // Two vertices at same point, third very close — should be rank-one or tiny depending on cross
 const nearConst=classifyUvTriangle(uv(0.5,0.5,0.5,0.5,0.5+1e-6,0.5+1e-6));
 assert(nearConst==='degenerate:rank-one','two identical vertices rank-one');

 // (0,0),(1e-8,1e-8),(1,1) is exactly collinear in Float32: cross = 0 → rank-one only
 const nearIdent=classifyUvTriangle(uv(0,0,1e-8,1e-8,1,1));
 assert(nearIdent==='degenerate:rank-one','near-identical vertices are collinear');

 results.push('near-constant UV edge cases (2)');
}

// === Strict invalid-input detection ===
{
 // Non-Float32Array should throw TypeError
 let err;try{classifyUvTriangle(new Float64Array([0,0,1,0,0.5,1]));false}catch(e){err=e;}assert(err&&err.message.includes('Float32Array'),'reject Float64Array');
 // Plain array (not typed) should throw TypeError — assert it actually throws
 let errArr;try{classifyUvTriangle([0,0,1,0,0.5,1]);false}catch(e){errArr=e;}assert(errArr&&errArr.message.includes('Float32Array'),'reject plain Array');
 // Too-short buffer should throw
 let err2;try{classifyUvTriangle(new Float32Array([0,0,1]));false}catch(e){err2=e;}assert(err2&&err2.message.includes('Float32Array'),'reject short buffer');
 // Buffer longer than 6 should also throw (exact-length contract)
 let errLong;try{classifyUvTriangle(new Float32Array([0,0,1,0,0.5,1,0]));false}catch(e){errLong=e;}assert(errLong&&errLong.message.includes('Float32Array'),'reject buffer length 7');

 results.push('strict invalid-input detection (4)');
}

// === Signed skinny-triangle cases: CW vs CCW tiny triangles ===
{
 // Same geometry, opposite winding — both should be degenerate:tiny (orientation-independent).
 // CCW: (0,0)→(1,0)→(0.5,h) with h=1e-4 → positive cross
 const ccwTiny=classifyUvTriangle(uv(0,0,1,0,0.5,1e-4));
 assert(ccwTiny==='degenerate:tiny','CCW tiny triangle');

 // CW via reversed vertex order of the same shape: (0,0)→(0.5,h)→(1,0).
 // This flips winding while keeping the same apex height — not reflecting it.
 const cwTiny=classifyUvTriangle(uv(0,0,0.5,1e-4,1,0));
 assert(cwTiny==='degenerate:tiny','CW mirrored tiny triangle');

 // Verify they produce the same classification despite opposite winding
 assert(ccwTiny===cwTiny,'CCW and CW tiny triangles classified identically');

 // Same for valid (non-tiny) skinny triangles — should differ only in orientation label.
 // CCW with h=1e-2 → normCross≈1e-2 > 1e-3 → valid
 const ccwValid=classifyUvTriangle(uv(0,0,1,0,0.5,1e-2));
 assert(ccwValid==='orientation:ccw','CCW valid skinny');

 // CW via reversed vertex order of the same shape (not reflected):
 const cwValid=classifyUvTriangle(uv(0,0,0.5,1e-2,1,0));
 assert(cwValid==='orientation:cw','CW valid skinny');

 results.push('signed skinny-triangle coverage (4)');
}

return results;
})().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1});
