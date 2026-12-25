// Node smoke test verifying wasm32-none physicsHash64 at step 180 === Native cmd/headless bit-for-bit.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const root = path.resolve(import.meta.dirname, "..");
const wasmPath = path.join(root, "web/site/build/engine.wasm");
const nativeHashPath = path.join(root, "out/3d/physics_step_180.hash");

const wasmBytes = fs.readFileSync(wasmPath);
const { instance } = await WebAssembly.instantiate(wasmBytes, {});
const ex = instance.exports;

const initOk = ex.Init();
assert.equal(initOk, 1, "WASM Init() must return 1");

ex.Step(180);
assert.equal(ex.StepCount(), 180, "WASM must reach step 180");

const hi = (ex.PhysicsHashHi() >>> 0).toString(16).padStart(8, "0");
const lo = (ex.PhysicsHashLo() >>> 0).toString(16).padStart(8, "0");
const wasmHash = `0x${hi}${lo}`;
console.log(`wasm32-none physicsHash64 @ step 180 = ${wasmHash}`);

if (fs.existsSync(nativeHashPath)) {
  const nativeHash = fs.readFileSync(nativeHashPath, "utf8").trim();
  console.log(`native      physicsHash64 @ step 180 = ${nativeHash}`);
  assert.equal(wasmHash, nativeHash, "WASM and Native step-180 physicsHash64 must match bit-for-bit");
  console.log("PASS: WASM === Native bit-exact physicsHash64 match!");
} else {
  console.log("NOTE: native hash file not found at", nativeHashPath);
}

// Verify Render writes non-trivial RGBA8888 pixels
ex.Render();
const w = ex.Width();
const h = ex.Height();
const ptr = ex.RgbaPtr();
const rgba = new Uint8Array(ex.memory.buffer, ptr, w * h * 4);
let nonZero = 0;
for (let i = 0; i < rgba.length; i += 4) {
  if (rgba[i] !== 0 || rgba[i + 1] !== 0 || rgba[i + 2] !== 0) nonZero++;
}
assert.ok(nonZero > w * h * 0.5, `Expected >50% non-black pixels, got ${nonZero}/${w * h}`);
console.log(`PASS: WASM Render() produced ${nonZero}/${w * h} non-black pixels.`);
