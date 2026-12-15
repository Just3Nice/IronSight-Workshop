'use strict';
// Experimental UV triangle classification for tangent basis stability.
// Returns a scale-normalized classification without any fixed absolute area cutoff.
// Input: three 2D UV points [u0,v0], [u1,v1], [u2,v2] as Float32Array of length 6.
 function classifyUvTriangle(uv){
 if(!(uv instanceof Float32Array)||uv.length!==6)throw new TypeError('uv triangle requires Float32Array[6]');
 for(let i=0;i<6;i++){if(!Number.isFinite(uv[i]))return 'degenerate:nonfinite';}
 const u0=uv[0],v0=uv[1],u1=uv[2],v1=uv[3],u2=uv[4],v2=uv[5];
 // Edge vectors in UV space
 const e0u=u1-u0,e0v=v1-v0;
 const e1u=u2-u1,e1v=v2-v1;
 const e2u=u0-u2,e2v=v0-v2;
 // Cross product magnitude (signed area * 2) for each edge pair
 const cross=e0u*e1v-e0v*e1u;
 // Edge lengths squared
 const len0=e0u*e0u+e0v*e0v;
 const len1=e1u*e1u+e1v*e1v;
 const len2=e2u*e2u+e2v*e2v;
 const maxLen=Math.max(len0,len1,len2);
 // Constant UV: all three vertices identical (all edges zero length)
 if(maxLen===0){return 'degenerate:constant';}
 // Rank-one detection: cross product is exactly zero but extent exists.
 // This covers collinear points and cases where two vertices are identical.
 if(cross===0){return 'degenerate:rank-one';}
 // Normalized cross product magnitude relative to scale (scale-invariant)
 const normCross=Math.abs(cross)/maxLen;
 // Tiny non-zero: edges exist but cross product is tiny relative to scale.
 // This indicates a near-degenerate triangle that may cause tangent basis instability.
 if(normCross<1e-3){return 'degenerate:tiny';}
 // Orientation: positive = CCW, negative = CW in UV space
 return cross>0?'orientation:ccw':'orientation:cw';
}
module.exports={classifyUvTriangle};
