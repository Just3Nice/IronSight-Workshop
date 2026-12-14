// Independent coverage for the WebGL1/no-OES-VAO fallback in guard102().
// The existing particle.cjs mock returns MAX_VERTEX_ATTRIBS=0, so its fallback
// loop is never entered. This test models a normal 8-attribute WebGL context.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const api = {};
vm.createContext(api);
vm.runInContext(fs.readFileSync(__dirname + '/state.js', 'utf8'), api);

const E = {
  ACTIVE_TEXTURE: 0x84E0,
  CURRENT_PROGRAM: 0x8B8D,
  ARRAY_BUFFER: 0x8892,
  ARRAY_BUFFER_BINDING: 0x8894,
  BLEND: 0x0BE2,
  DEPTH_WRITEMASK: 0x0B72,
  UNPACK_PREMULTIPLY_ALPHA_WEBGL: 0x9241,
  BLEND_SRC_RGB: 0x80C9,
  BLEND_DST_RGB: 0x80C8,
  BLEND_SRC_ALPHA: 0x80CB,
  BLEND_DST_ALPHA: 0x80CA,
  TEXTURE0: 0x84C0,
  TEXTURE_2D: 0x0DE1,
  TEXTURE_BINDING_2D: 0x8069,
  MAX_VERTEX_ATTRIBS: 0x8869,
  VERTEX_ATTRIB_ARRAY_BUFFER_BINDING: 0x889F,
  VERTEX_ATTRIB_ARRAY_ENABLED: 0x8622,
  VERTEX_ATTRIB_ARRAY_SIZE: 0x8623,
  VERTEX_ATTRIB_ARRAY_STRIDE: 0x8624,
  VERTEX_ATTRIB_ARRAY_TYPE: 0x8625,
  VERTEX_ATTRIB_ARRAY_NORMALIZED: 0x886A,
  VERTEX_ATTRIB_ARRAY_POINTER: 0x8645,
  FLOAT: 0x1406
};
Object.assign(api, E);

const buffers = Array.from({ length: 9 }, (_, i) => ({ name: 'buffer-' + i }));
const textures = new Map([
  [E.TEXTURE0, { name: 'texture-unit-0-original' }],
  [E.TEXTURE0 + 3, { name: 'texture-unit-3-original' }]
]);
const initialProgram = { name: 'main-renderer-program' };
const particleProgram = { name: 'pcf-program' };
const initialArrayBuffer = buffers[8];
const state = {
  activeTexture: E.TEXTURE0 + 3,
  currentProgram: initialProgram,
  arrayBuffer: initialArrayBuffer,
  blend: true,
  depthMask: true,
  premultiply: true,
  blendFactors: [1, 0, 1, 0],
  textures,
  attributes: Array.from({ length: 8 }, (_, i) => ({
    enabled: i % 2 === 0,
    buffer: buffers[i],
    size: i % 3 + 2,
    type: E.FLOAT,
    normalized: i % 2 === 1,
    stride: i * 4,
    offset: i * 12
  }))
};
const original = {
  activeTexture: state.activeTexture,
  currentProgram: state.currentProgram,
  arrayBuffer: state.arrayBuffer,
  blend: state.blend,
  depthMask: state.depthMask,
  premultiply: state.premultiply,
  blendFactors: [...state.blendFactors],
  texture0: state.textures.get(E.TEXTURE0),
  texture3: state.textures.get(E.TEXTURE0 + 3),
  attributes: state.attributes.map(a => ({ ...a }))
};

api.getParameter = pname => {
  switch (pname) {
    case E.ACTIVE_TEXTURE: return state.activeTexture;
    case E.CURRENT_PROGRAM: return state.currentProgram;
    case E.ARRAY_BUFFER_BINDING: return state.arrayBuffer;
    case E.DEPTH_WRITEMASK: return state.depthMask;
    case E.UNPACK_PREMULTIPLY_ALPHA_WEBGL: return state.premultiply;
    case E.BLEND_SRC_RGB: return state.blendFactors[0];
    case E.BLEND_DST_RGB: return state.blendFactors[1];
    case E.BLEND_SRC_ALPHA: return state.blendFactors[2];
    case E.BLEND_DST_ALPHA: return state.blendFactors[3];
    case E.TEXTURE_BINDING_2D: return state.textures.get(state.activeTexture) || null;
    case E.MAX_VERTEX_ATTRIBS: return state.attributes.length;
    default: throw new Error('Unexpected getParameter enum: ' + pname);
  }
};
api.isEnabled = cap => cap === E.BLEND ? state.blend : false;
api.getVertexAttrib = (index, pname) => {
  const a = state.attributes[index];
  switch (pname) {
    case E.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING: return a.buffer;
    case E.VERTEX_ATTRIB_ARRAY_ENABLED: return a.enabled;
    case E.VERTEX_ATTRIB_ARRAY_SIZE: return a.size;
    case E.VERTEX_ATTRIB_ARRAY_TYPE: return a.type;
    case E.VERTEX_ATTRIB_ARRAY_NORMALIZED: return a.normalized;
    case E.VERTEX_ATTRIB_ARRAY_STRIDE: return a.stride;
    default: throw new Error('Unexpected getVertexAttrib enum: ' + pname);
  }
};
api.getVertexAttribOffset = (index, pname) => {
  assert.equal(pname, E.VERTEX_ATTRIB_ARRAY_POINTER);
  return state.attributes[index].offset;
};
api.activeTexture = unit => { state.activeTexture = unit; };
api.bindTexture = (_target, texture) => { state.textures.set(state.activeTexture, texture); };
api.bindBuffer = (_target, buffer) => { state.arrayBuffer = buffer; };
api.vertexAttribPointer = (index, size, type, normalized, stride, offset) => {
  Object.assign(state.attributes[index], {
    buffer: state.arrayBuffer, size, type, normalized, stride, offset
  });
};
api.enableVertexAttribArray = index => { state.attributes[index].enabled = true; };
api.disableVertexAttribArray = index => { state.attributes[index].enabled = false; };
api.pixelStorei = (pname, value) => {
  assert.equal(pname, E.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
  state.premultiply = value;
};
api.depthMask = value => { state.depthMask = value; };
api.blendFuncSeparate = (...values) => { state.blendFactors = values; };
api.enable = cap => { if (cap === E.BLEND) state.blend = true; };
api.disable = cap => { if (cap === E.BLEND) state.blend = false; };
api.useProgram = program => { state.currentProgram = program; };

const restore = api.guard102(api, null); // Explicitly exercise the no-VAO branch.
try {
  api.activeTexture(E.TEXTURE0);
  api.bindTexture(E.TEXTURE_2D, { name: 'temporary-pcf-texture' });
  api.bindBuffer(E.ARRAY_BUFFER, buffers[0]);
  for (let i = 0; i < 4; i++) {
    api.vertexAttribPointer(i, 4, E.FLOAT, false, 52, 16 + i * 4);
  }
  for (let i = 0; i < state.attributes.length; i++) {
    if (i % 2 === 0) api.disableVertexAttribArray(i);
    else api.enableVertexAttribArray(i);
  }
  api.depthMask(false);
  api.disable(E.BLEND);
  api.blendFuncSeparate(1, 1, 1, 1);
  api.pixelStorei(E.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  api.useProgram(particleProgram);
  throw new Error('synthetic draw failure');
} catch (error) {
  assert.equal(error.message, 'synthetic draw failure');
} finally {
  restore();
}

assert.equal(state.activeTexture, original.activeTexture);
assert.equal(state.currentProgram, original.currentProgram);
assert.equal(state.arrayBuffer, original.arrayBuffer);
assert.equal(state.blend, original.blend);
assert.equal(state.depthMask, original.depthMask);
assert.equal(state.premultiply, original.premultiply);
assert.deepEqual(state.blendFactors, original.blendFactors);
assert.equal(state.textures.get(E.TEXTURE0), original.texture0);
assert.equal(state.textures.get(E.TEXTURE0 + 3), original.texture3);
assert.deepEqual(state.attributes, original.attributes);

console.log('PASS WebGL1 fallback restores 8 attribute bindings/enables, texture units, blend/depth/pixel-store, program and ARRAY_BUFFER after a thrown draw');

state.attributes[1].enabled=false;
state.attributes[1].buffer=null;
const restoreNull=api.guard102(api,null);
api.bindBuffer(E.ARRAY_BUFFER,buffers[4]);
api.vertexAttribPointer(1,4,E.FLOAT,false,52,0);
api.enableVertexAttribArray(1);
restoreNull();
assert.equal(state.attributes[1].enabled,false);
assert.equal(state.arrayBuffer,initialArrayBuffer);
// WebGL1 cannot assign a null pointer. Rebind before enabling for the next draw.
api.bindBuffer(E.ARRAY_BUFFER,buffers[2]);
api.vertexAttribPointer(1,3,E.FLOAT,false,12,0);
api.enableVertexAttribArray(1);
assert.equal(state.attributes[1].buffer,buffers[2]);
assert.equal(state.currentProgram,initialProgram);
console.log('PASS null attribute disabled, next pass rebinds a valid buffer');
