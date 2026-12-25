// Reserved CMD_STREAM_V1 (0x01-0x06) binary decoder stub for future WebGPU backend.
// Matches src/core/backend_iface.lin and docs/specs/16-webgpu-3d-lite.md.

export const CMD_PASS_BEGIN = 0x01;
export const CMD_BIND_PIPELINE = 0x02;
export const CMD_SET_CAMERA = 0x03;
export const CMD_SET_LIGHTS = 0x04;
export const CMD_DRAW_MESH = 0x05;
export const CMD_PASS_END = 0x06;

export function isWebGpuAvailable() {
  return typeof navigator !== "undefined" && "gpu" in navigator;
}

export function decodeCmdStreamV1(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 0;
  const cmds = [];
  while (pos < bytes.byteLength) {
    const op = view.getUint8(pos++);
    if (op === CMD_PASS_BEGIN) {
      const flags = view.getUint8(pos++);
      const clearRgba = view.getUint32(pos, true); pos += 4;
      const width = view.getUint16(pos, true); pos += 2;
      const height = view.getUint16(pos, true); pos += 2;
      cmds.push({ op: "BEGIN_PASS", flags, clearRgba, width, height });
    } else if (op === CMD_BIND_PIPELINE) {
      const mode = view.getUint8(pos++);
      const flags = view.getUint8(pos++);
      cmds.push({ op: "BIND_PIPELINE", mode, flags });
    } else if (op === CMD_SET_CAMERA) {
      const viewProj = new Float32Array(16);
      for (let i = 0; i < 16; i++) { viewProj[i] = view.getFloat32(pos, true); pos += 4; }
      const camPos = [view.getFloat32(pos, true), view.getFloat32(pos + 4, true), view.getFloat32(pos + 8, true)];
      pos += 16; // includes pad float
      cmds.push({ op: "SET_CAMERA", viewProj, camPos });
    } else if (op === CMD_SET_LIGHTS) {
      const dirLight = new Float32Array(8);
      for (let i = 0; i < 8; i++) { dirLight[i] = view.getFloat32(pos, true); pos += 4; }
      const pointCount = view.getUint32(pos, true); pos += 4;
      const points = new Float32Array(pointCount * 8);
      for (let i = 0; i < pointCount * 8; i++) { points[i] = view.getFloat32(pos, true); pos += 4; }
      cmds.push({ op: "SET_LIGHTS", dirLight, pointCount, points });
    } else if (op === CMD_DRAW_MESH) {
      const meshId = view.getUint32(pos, true); pos += 4;
      const texId = view.getUint32(pos, true); pos += 4;
      const model = new Float32Array(16);
      for (let i = 0; i < 16; i++) { model[i] = view.getFloat32(pos, true); pos += 4; }
      const tintRgba = view.getUint32(pos, true); pos += 4;
      cmds.push({ op: "DRAW_MESH", meshId, texId, model, tintRgba });
    } else if (op === CMD_PASS_END) {
      cmds.push({ op: "END_PASS" });
    } else {
      throw new Error(`CMD_STREAM_V1 unknown opcode: 0x${op.toString(16)}`);
    }
  }
  return cmds;
}
