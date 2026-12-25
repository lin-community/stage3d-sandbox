// Browser WASM host for stage3d-sandbox (unconditionally works via SoftRenderer3d).
// Upgrades to WebGPU binary command replay when webgpu_stub.mjs is enabled.
import { isWebGpuAvailable } from "./webgpu_stub.mjs";

const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");

async function main() {
  const resp = await fetch("./site/build/engine.wasm");
  const bytes = await resp.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const ex = instance.exports;

  const w = ex.Width();
  const h = ex.Height();
  canvas.width = w;
  canvas.height = h;
  ex.Init();

  const imgData = ctx.createImageData(w, h);
  let lastT = performance.now();
  let acc = 0;
  const fixedDt = 1 / 60;
  let frames = 0;
  let fpsTimer = lastT;

  const elFps = document.getElementById("m-fps");
  const elStep = document.getElementById("m-step");
  const elHash = document.getElementById("m-hash");
  const elGpu = document.getElementById("badge-webgpu");
  if (isWebGpuAvailable()) {
    elGpu.textContent = "WebGPU Stub Ready";
  }

  function blitFrame() {
    const ptr = ex.RgbaPtr();
    const view = new Uint8Array(ex.memory.buffer, ptr, w * h * 4);
    imgData.data.set(view);
    ctx.putImageData(imgData, 0, 0);
  }

  function frame(now) {
    const dt = Math.min((now - lastT) / 1000, 0.05);
    lastT = now;
    acc += dt;
    while (acc >= fixedDt) {
      ex.Step(1);
      acc -= fixedDt;
    }
    ex.Render();
    blitFrame();
    frames += 1;
    if (now - fpsTimer >= 500) {
      elFps.textContent = ((frames * 1000) / (now - fpsTimer)).toFixed(1);
      elStep.textContent = String(ex.StepCount());
      const hLo = (ex.PhysicsHashLo() >>> 0).toString(16).padStart(8, "0");
      const hHi = (ex.PhysicsHashHi() >>> 0).toString(16).padStart(8, "0");
      elHash.textContent = `0x${hHi}${hLo}`;
      frames = 0;
      fpsTimer = now;
    }
    requestAnimationFrame(frame);
  }

  // Controls
  document.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-mode]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      ex.SetMode(Number(btn.dataset.mode));
    });
  });
  document.getElementById("opt-wire").addEventListener("change", (e) => ex.SetWireframe(e.target.checked ? 1 : 0));
  document.getElementById("opt-shadow").addEventListener("change", (e) => ex.SetShadows(e.target.checked ? 1 : 0));
  document.getElementById("opt-bvh").addEventListener("change", (e) => ex.SetShowBvh(e.target.checked ? 1 : 0));
  document.getElementById("opt-anim").addEventListener("change", (e) => ex.SetPlayAnim(e.target.checked ? 1 : 0));
  document.getElementById("btn-throw").addEventListener("click", () => ex.ThrowDefault());
  document.getElementById("btn-reset-phys").addEventListener("click", () => ex.ResetTower());
  document.getElementById("btn-reset-cam").addEventListener("click", () => ex.ResetCamera());

  let dragging = false;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
  });
  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    ex.OrbitDrag(e.clientX - lastX, e.clientY - lastY);
    lastX = e.clientX;
    lastY = e.clientY;
  });
  window.addEventListener("pointerup", (e) => {
    if (!dragging) return;
    dragging = false;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) < 4) {
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * w;
      const py = ((e.clientY - rect.top) / rect.height) * h;
      ex.ClickViewport(px, py, e.shiftKey ? 1 : 0);
    }
  });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    ex.OrbitZoom(-e.deltaY * 0.01);
  }, { passive: false });

  requestAnimationFrame(frame);
}

main().catch((err) => {
  console.error("stage3d-sandbox failed:", err);
});
