# stage3d-sandbox

English | [简体中文](README.zh-CN.md)

Standalone 3D lighting, glTF skeletal animation, procedural terrain, rigid-body physics, `navmesh` crowd steering, and `netcode` GGPO rollback sandbox built in [Lin](https://github.com/linlang-dev/lin) (`>=0.22.0`).

> Standalone showcase repository — **not** registered in `linlang-dev/packages`.

## Architecture

- **Pure Core (`src/core`)**: 100% pure Lin (zero `std.ffi`, `core.ffi`, `@Extern`, `@Link`, `unsafe`, or OS process calls) uniting 12 packages: `vecmath`, `gltf`, `render3d`, `physics3d`, `noise`, `image`, `draw2d`, `gui`, `font`, `input`, `navmesh`, and `netcode`.
  - **Terrain NavMesh & ORCA Crowd (`src/core/nav_crowd.lin`)**: Bakes a convex polygon `NavMesh` from the procedural terrain heightfield (carving the rigid-body tower footprint), plans obstacle-avoiding A*/SSFA string-pulled patrol paths, and steers 4 ORCA agents via `CrowdSim.StepOnMesh`.
  - **GGPO Rollback Netcode (`src/core/net_sync.lin`)**: Implements `netcode.GameStateHost` with integer fixed-point arena motion (`1/1024 m` units), `"NCD1"` redundant input wire encoding/decoding, simulated packet loss & latency rollback re-simulation, and confirmed frame checksum desync verification.
- **Headless 60-Second 3D Soak Suite (`src/soak_nav_net_test.lin`)**: Exercises `3,600` fixed `60Hz` ticks (`60.0s` simulated time) combining `physics3d` CCD, `navmesh` crowd replanning, `netcode` lossy GGPO rollbacks, and periodic `SoftRenderer3d` golden-frame hash checkpoints across two concurrent workers (`--race`).
- **Surface Bridge (`src/surface_bridge.lin`)**: Minimal adapter bridging `List[U32]` RGBA8888 buffers to `draw2d.SurfaceRgba.FromRaw`.
- **Offline Assets (`assets/` & `src/assets/`)**:
  - `mech_rig.glb` (57.1 KB, 504 triangles, embedded 64×64 PNG texture in `Lin Cyan Editorial` palette, 3-bone `GltfSkin`, 2.0s looping `GltfAnimation`).
  - `hud_subset.ttf` (39.4 KB, self-authored Apache-2.0 vector outline TrueType subset covering printable ASCII `0x20..=0x7E` + 226 HUD CJK characters).
- **WASM Client (`src/client/main.lin` + `web/`)**: Compiles to `wasm32-none` and renders via `SoftRenderer3d` on any browser `<canvas>`, with reserved `CMD_STREAM_V1` (`0x01`–`0x06`) decoder stub in `web/webgpu_stub.mjs`.
- **Isolated Desktop Host (`cmd/desktop`)**: Separate manifest declaring `window` and `gfx_ffi` (OpenGL 3.3 Core with `Mat4.Perspective` `[-1, 1]` and graceful `[fallback] OpenGL unavailable, using SoftRenderer3d`).
- **Headless Golden CLI (`cmd/headless`)**: Generates/verifies 4 golden PNGs (`hero_pbrlite_shadow`, `orbit_blinnphong`, `unlit_wireframe`, `physics_step_180`) and writes `physics_step_180.hash` for bit-exact Native vs WASM parity.

## Quick Start

```lin
import src.core

pub fun RunSandbox(glbBytes: List[U8]) -> U64 ! core.SandboxError {
    var sb = try core.Stage3dSandbox.New(glbBytes, core.SOFT_WIDTH, core.SOFT_HEIGHT)
    try sb.StepN(180)
    .Ok(sb.PhysicsHash64())
}
```

## Commands

```bash
lin fmt --check .
lin check --deny-warnings .
lin test --no-cache -v .
lin test --no-cache --race -v .
lin build src/client --target wasm32-none -o web/site/build/engine.wasm
node tests/wasm_smoke.mjs
```

## Performance Baselines

Historical baseline measured on `Lin 0.21.3` (`aarch64-macos`, idle serial run, `samples=5`, `warmup=50ms`, `time=200ms`; upgraded to `lin-community/render3d@0.1.2`):

| Benchmark / Metric | Before (`0.1.0`) | `0.1.1` | After (`0.1.2`) | Speedup vs `0.1.0` / `0.1.1` | Allocs / op | Notes |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `BenchTerrainGen48x48` | `1.4 ms` | — | `1.3 ms` (`+/-13.0%`) | `1.08×` / — | `169.2 KB / 16 allocs` | `noise.FillFbm2D` 48x48 terrain + normals + pad |
| `BenchMechSkinningEval` | `83.4 us` | — | `78.7 us` (`+/-0.1%`) | `1.06×` / — | `104 B / 2 allocs` | 3-bone `GltfSkin` + `ApplySkinningInto` |
| `BenchPhysicsStepTower` | `129.5 us` | — | `125.4 us` (`+/-4.4%`) | `1.03×` / — | `2.8 KB / 11 allocs` | `physics3d` 12+1 rigid bodies step |
| `BenchSoftRender640x360PbrLite` | `334.7 ms` | `408.5 ms` | **`128.0 ms`** (`+/-3.7%`) | **`2.61×` / `3.19×`** | `0 B / 0 allocs` | `PbrLite` + 1 Dir + 2 Point + Hemi + Fog + 512×512 PCF shadow |
| Headless 120-frame timing | `44.3 s` (`44298 ms`) | `49.3 s` (`49258 ms`) | **`15.1 s`** (`15076 ms`) | **`2.94×` / `3.27×`** | — | `~125.6 ms/frame` (`PbrLite` + shadow + skinning + physics3d) |
| Step-180 `physicsHash64` | `0x330d5e48a4c2716f` | `0x330d5e48a4c2716f` | `0x330d5e48a4c2716f` | bit-exact | — | Matches Native `cmd/headless` === `wasm32-none` |

Verify golden PNGs with: `(cd cmd/headless && lin run . -- --verify-golden --out ../../out/3d --golden-dir ../../tests/golden)`.

## Known Limitations

- **Single-threaded CPU soft-rasterization**: Multi-light + 512×512 PCF `SoftRenderer3d` (`128.0 ms` / `15.1 s` for 120 frames, `0 B / 0 allocs/op`) achieves **2.61×–3.27×** speedups with `render3d@0.1.2`, but still trails the `< 85 ms` / `< 12 s` stretch targets (and `33 ms` interactive target). For 60 FPS interactivity, use the optional `--backend gl` (OpenGL 3.3 Core) desktop backend, the planned `CMD_STREAM_V1` WebGPU hardware backend, or future row-strip parallelism in `render3d`.
- **No GPU required in CI**: `cmd/desktop` tests run via `window.Window.OpenMock` and verify OpenGL 3.3 states and fallback messaging without a display server.
- **Reserved WebGPU path**: `web/webgpu_stub.mjs` implements the `CMD_STREAM_V1` binary decoder; live `navigator.gpu` replay is planned for a future milestone.
