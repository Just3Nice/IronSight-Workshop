const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const materialPath = process.argv[2];
if (!materialPath) {
  console.error("Usage: node tests/pcf98-vtf-alpha.test.cjs path/to/pcf98/material.js");
  process.exit(2);
}
const sandbox = {
  Uint8Array,
  Uint8ClampedArray,
  DataView,
  Math,
  Error
};
vm.runInNewContext(fs.readFileSync(materialPath, "utf8"), sandbox);
const decode = sandbox.vtf97;
assert.equal(typeof decode, "function", "vtf97 must be exposed by material.js");

function makeVtf(format, payload, width = 4, height = 4) {
  const bytes = Buffer.alloc(80 + payload.length);
  bytes.writeUInt32LE(0x00465456, 0);
  bytes.writeUInt32LE(7, 4);
  bytes.writeUInt32LE(2, 8);
  bytes.writeUInt32LE(80, 12);
  bytes.writeUInt16LE(width, 16);
  bytes.writeUInt16LE(height, 18);
  bytes.writeUInt16LE(1, 24);
  bytes.writeUInt32LE(format >>> 0, 52);
  bytes[56] = 1;
  bytes.writeUInt32LE(0xffffffff, 57);
  bytes[61] = 0;
  bytes[62] = 0;
  bytes[63] = 1;
  payload.copy(bytes, 80);
  return new Uint8Array(bytes);
}

function dxt1Transparent() {
  const block = Buffer.alloc(8);
  block.writeUInt16LE(0, 0);
  block.writeUInt16LE(0, 2);
  block.writeUInt32LE(0xffffffff, 4); // all pixels use transparent index 3
  return block;
}
function dxt3Transparent() {
  const block = Buffer.alloc(16);
  block.fill(0, 0, 8); // explicit alpha nibble zero for all pixels
  return block;
}
function dxt5Transparent() {
  const block = Buffer.alloc(16);
  block[0] = 0;
  block[1] = 255;
  // All 3-bit alpha selectors are zero, selecting alpha endpoint 0.
  return block;
}
function checkEveryPixel(bytes, expectedAlpha, label) {
  const image = decode(bytes);
  assert.equal(image.W, 4, label + " width");
  assert.equal(image.H, 4, label + " height");
  assert.equal(image.data.length, 4 * 4 * 4, label + " RGBA buffer length");
  for (let pixel = 0; pixel < 16; pixel++) {
    assert.equal(image.data[pixel * 4 + 3], expectedAlpha, label + " alpha pixel " + pixel);
  }
}

const tests = [];
function test(name, fn) {
  fn();
  tests.push(name);
}

test("DXT1 transparent mode preserves zero alpha", () => {
  checkEveryPixel(makeVtf(13, dxt1Transparent()), 0, "DXT1");
});
test("DXT1 one-bit alpha preserves zero alpha", () => {
  checkEveryPixel(makeVtf(20, dxt1Transparent()), 0, "DXT1_ONEBITALPHA");
});
test("DXT3 explicit alpha preserves zero alpha", () => {
  checkEveryPixel(makeVtf(14, dxt3Transparent()), 0, "DXT3");
});
test("DXT5 alpha endpoint preserves zero alpha", () => {
  checkEveryPixel(makeVtf(15, dxt5Transparent()), 0, "DXT5");
});
test("RGBA8888 preserves per-pixel alpha", () => {
  const pixels = Buffer.alloc(4 * 4 * 4);
  for (let i = 0; i < 16; i++) pixels.set([20, 40, 60, 0], i * 4);
  checkEveryPixel(makeVtf(0, pixels), 0, "RGBA8888");
});
test("BGRA8888 preserves per-pixel alpha", () => {
  const pixels = Buffer.alloc(4 * 4 * 4);
  for (let i = 0; i < 16; i++) pixels.set([60, 40, 20, 0], i * 4);
  checkEveryPixel(makeVtf(12, pixels), 0, "BGRA8888");
});
test("RGB888 synthesizes opaque alpha", () => {
  const pixels = Buffer.alloc(4 * 4 * 3, 80);
  checkEveryPixel(makeVtf(2, pixels), 255, "RGB888");
});
test("A8 decodes the alpha plane", () => {
  const pixels = Buffer.alloc(4 * 4, 0);
  checkEveryPixel(makeVtf(8, pixels), 0, "A8");
});
test("unsupported VTF format is rejected", () => {
  assert.throws(() => decode(makeVtf(999, Buffer.alloc(64))), /format/);
});
test("truncated VTF payload is rejected", () => {
  assert.throws(() => decode(makeVtf(0, Buffer.alloc(8))), /truncated/);
});

console.log("PCF98 VTF alpha fixtures: " + tests.length + " passed.");
for (const name of tests) console.log("PASS " + name);
