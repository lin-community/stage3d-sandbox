# stage3d-sandbox

[English](README.md) | 简体中文

基于 [Lin](https://github.com/linlang-dev/lin)（`>=0.22.0`）构建的独立 3D 光影、glTF 骨骼动画、程序化地形、刚体物理、`navmesh` 群体寻路避障与 `netcode` GGPO 回滚同步沙盒展示仓库。

> 独立 Showcase 仓库，**不**注册至 `linlang-dev/packages`。

## 架构概览

- **纯核心层（`src/core`）**：100% 纯 Lin（零 `std.ffi`、`core.ffi`、`@Extern`、`@Link`、`unsafe` 与外部进程调用），串联 12 个包：`vecmath`、`gltf`、`render3d`、`physics3d`、`noise`、`image`、`draw2d`、`gui`、`font`、`input`、`navmesh` 与 `netcode`。
  - **地形导航网格与 ORCA 群体避障（`src/core/nav_crowd.lin`）**：从程序化地形高度场烘焙凸多边形 `NavMesh`（挖空刚体堆叠塔占位区域），通过 A*/SSFA 漏斗拉直算法规划绕障巡逻路径，并由 `CrowdSim.StepOnMesh` 驱动 4 个 ORCA 群体智能体协同避障。
  - **GGPO 回滚帧同步（`src/core/net_sync.lin`）**：以定点数（`1/1024 m`）竞技场仿真实现 `netcode.GameStateHost`，经 `"NCD1"` 冗余输入编码/解码与模拟丢包延迟回滚重演，校验全帧确认校验和零失步（zero desync）。
- **60 秒无头 3D 压测套件（`src/soak_nav_net_test.lin`）**：在固定 `60Hz` 步长下运行 `3,600` 帧（`60.0s` 仿真时长），同步驱动 `physics3d` 刚体 CCD、`navmesh` 群体巡逻重规划、`netcode` 丢包回滚同步与周期性 `SoftRenderer3d` 黄金帧哈希校验，并通过双协程并发验证 `--race` 零竞态与跨工作线程逐位一致。
- **表面桥接层（`src/surface_bridge.lin`）**：极薄适配器，将 `List[U32]` `RGBA8888` 缓冲桥接至 `draw2d.SurfaceRgba.FromRaw`。
- **离线内置资产（`assets/` 与 `src/assets/`）**：
  - `mech_rig.glb`（57.1 KB，504 三角形，内置 64×64 `Lin Cyan Editorial` 配色 PNG 纹理，3 骨 `GltfSkin` 与 2.0 秒循环 `GltfAnimation`）。
  - `hud_subset.ttf`（39.4 KB，Apache-2.0 自研确定性矢量轮廓 TrueType 子集，覆盖可打印 ASCII `0x20..=0x7E` 与 226 个 HUD 常用汉字）。
- **WASM 客户端（`src/client/main.lin` + `web/`）**：编译为 `wasm32-none`，在任意浏览器 `<canvas>` 上以 `SoftRenderer3d` 渲染，并在 `web/webgpu_stub.mjs` 中预留 `CMD_STREAM_V1`（`0x01`–`0x06`）二进制解码接口。
- **隔离桌面宿主（`cmd/desktop`）**：独立清单引入 `window` 与 `gfx_ffi`（OpenGL 3.3 Core 使用 `Mat4.Perspective` `[-1, 1]`，无 OpenGL 时优雅打印 `[fallback] OpenGL unavailable, using SoftRenderer3d`）。
- **无头黄金图工具（`cmd/headless`）**：生成并校验 4 张黄金 PNG（`hero_pbrlite_shadow`、`orbit_blinnphong`、`unlit_wireframe`、`physics_step_180`），同时写出 `physics_step_180.hash` 供 Native 与 WASM 逐位对账。

## 快速上手

```lin
import src.core

pub fun RunSandbox(glbBytes: List[U8]) -> U64 ! core.SandboxError {
    var sb = try core.Stage3dSandbox.New(glbBytes, core.SOFT_WIDTH, core.SOFT_HEIGHT)
    try sb.StepN(180)
    .Ok(sb.PhysicsHash64())
}
```

## 常用命令

```bash
lin fmt --check .
lin check --deny-warnings .
lin test --no-cache -v .
lin test --no-cache --race -v .
lin build src/client --target wasm32-none -o web/site/build/engine.wasm
node tests/wasm_smoke.mjs
```

## 性能基线（Performance Baselines）

历史基线，实测环境：`Lin 0.21.3`（`aarch64-macos`，空闲单队列串行运行，`samples=5`、`warmup=50ms`、`time=200ms`；已升级至 `lin-community/render3d@0.1.2`）：

| 基准项 / 指标 | 优化前（`0.1.0`） | `0.1.1` | 优化后（`0.1.2`） | 提速比（vs `0.1.0` / `0.1.1`） | 分配（Allocs / op） | 说明 |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `BenchTerrainGen48x48` | `1.4 ms` | — | `1.3 ms`（`+/-13.0%`） | `1.08×` / — | `169.2 KB / 16 allocs` | `noise.FillFbm2D` 48×48 地形 + 法线 + 中央平台 |
| `BenchMechSkinningEval` | `83.4 us` | — | `78.7 us`（`+/-0.1%`） | `1.06×` / — | `104 B / 2 allocs` | 3 骨 `GltfSkin` + `ApplySkinningInto` |
| `BenchPhysicsStepTower` | `129.5 us` | — | `125.4 us`（`+/-4.4%`） | `1.03×` / — | `2.8 KB / 11 allocs` | `physics3d` 12+1 刚体单步仿真 |
| `BenchSoftRender640x360PbrLite` | `334.7 ms` | `408.5 ms` | **`128.0 ms`**（`+/-3.7%`） | **`2.61×` / `3.19×`** | `0 B / 0 allocs` | `PbrLite` + 1 方向光 + 2 点光 + 半球光 + 雾 + 512×512 PCF 阴影 |
| 无头 120 帧耗时统计 | `44.3 s`（`44298 ms`） | `49.3 s`（`49258 ms`） | **`15.1 s`**（`15076 ms`） | **`2.94×` / `3.27×`** | — | `~125.6 ms/帧`（`PbrLite` + 阴影 + 蒙皮 + physics3d） |
| 第 180 步 `physicsHash64` | `0x330d5e48a4c2716f` | `0x330d5e48a4c2716f` | `0x330d5e48a4c2716f` | 逐位一致 | — | Native `cmd/headless` === `wasm32-none` |

黄金 PNG 回归校验：`(cd cmd/headless && lin run . -- --verify-golden --out ../../out/3d --golden-dir ../../tests/golden)`。

## 已知限制（Known Limitations）

- **单线程 CPU 软光栅耗时**：升级 `render3d@0.1.2` 后，多光源 + 512×512 PCF 软光栅（`128.0 ms` / 120 帧 `15.1 s`，稳态 `0 B / 0 allocs/op`）取得 **2.61×–3.27×** 真实提速，但仍高于 `< 85 ms` / `< 12 s` 冲刺目标（及 `33 ms` 实时软参考）；交互式 60 FPS 建议使用 `--backend gl`（OpenGL 3.3 Core）原生桌面后端、后续接入的 `CMD_STREAM_V1` WebGPU 硬件后端，或在 `render3d` 中引入行条带并行。
- **CI 无需 GPU**：`cmd/desktop` 单测使用 `window.Window.OpenMock` 验证窗口生命周期、OpenGL 3.3 状态与回退提示，无需显示服务器。
- **预留 WebGPU 通道**：`web/webgpu_stub.mjs` 已提供 `CMD_STREAM_V1` 解码存根，实机 `navigator.gpu` 回放留待后续版本接入。
