(() => {
  const root = document.documentElement;
  const isZh = root.dataset.defaultLang === "zh" || root.lang.toLowerCase().startsWith("zh");

  const themeBtn = document.getElementById("themeBtn");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem("lin-doc-theme", next); } catch {}
    });
  }

  const menuBtn = document.getElementById("menuBtn");
  const mainNav = document.getElementById("mainNav");
  if (menuBtn && mainNav) {
    menuBtn.addEventListener("click", () => {
      const open = mainNav.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
  }

  document.querySelectorAll("[data-copy-target]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      if (!target) return;
      const text = target.textContent || "";
      const done = () => {
        const span = btn.querySelector("span");
        if (!span) return;
        const orig = span.textContent;
        span.textContent = isZh ? "已复制" : "Copied";
        setTimeout(() => { span.textContent = orig; }, 1400);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => {});
      }
    });
  });

  // Interactive Showcase Proof Block: 3D Pipeline & Target Runner Explorer
  const targetBtns = document.querySelectorAll("[data-s3d-target]");
  const presetSel = document.getElementById("s3dPreset");
  const outCode = document.getElementById("s3dCode");
  const outTitle = document.getElementById("s3dTitle");
  const outChips = document.getElementById("s3dChips");
  if (!targetBtns.length || !outCode || !outTitle) return;

  let target = "headless";

  const PRESETS = {
    hero_pbrlite_shadow: {
      desc: "PbrLite + 1 Dir + 2 Point + Hemi + Fog + 512x512 PCF shadow (128.0 ms, 0 B/0a)",
      flag: "hero_pbrlite_shadow",
    },
    orbit_blinnphong: {
      desc: "Blinn-Phong orbit lighting pass with 3-bone GltfSkin animation",
      flag: "orbit_blinnphong",
    },
    unlit_wireframe: {
      desc: "Unlit wireframe topology inspection (504 mech triangles + 48x48 terrain)",
      flag: "unlit_wireframe",
    },
    physics_step_180: {
      desc: "12+1 rigid-body tower after 180 fixed steps (hash 0x330d5e48a4c2716f)",
      flag: "physics_step_180",
    },
  };

  function render() {
    const presetKey = (presetSel && presetSel.value) || "hero_pbrlite_shadow";
    const preset = PRESETS[presetKey] || PRESETS.hero_pbrlite_shadow;
    const chips = [
      "10 pure-Lin crates (src/core)",
      "mech_rig.glb: 57.1 KB / 504 tris / 3 bones",
      "hud_subset.ttf: 39.4 KB (ASCII + 226 CJK)",
      "physicsHash64: 0x330d5e48a4c2716f",
    ];

    if (target === "headless") {
      outTitle.textContent = "cmd/headless — Golden PNG & Bit-Exact Hash Regression";
      chips.push("4 golden PNGs", "0 GPU required");
      outCode.textContent = [
        "# Run unit, race, and deterministic golden PNG verification",
        "lin check --deny-warnings .",
        "lin test --no-cache --race -v .",
        "(cd cmd/headless && lin run . -- --verify-golden --out ../../out/3d --golden-dir ../../tests/golden)",
        "# Selected golden scene: " + preset.flag,
        "# " + preset.desc,
      ].join("\n");
    } else if (target === "wasm") {
      outTitle.textContent = "src/client (wasm32-none) — Browser Canvas SoftRenderer3d";
      chips.push("wasm32-none", "CMD_STREAM_V1 stub (0x01..0x06)", "Native === WASM parity");
      outCode.textContent = [
        "# Compile pure-Lin core + client to freestanding wasm32-none",
        "lin build src/client --target wasm32-none -o web/site/build/engine.wasm",
        "node tests/wasm_smoke.mjs",
        "# Bit-exact step-180 parity verified: 0x330d5e48a4c2716f",
        "# Scene mode: " + preset.flag + " — " + preset.desc,
      ].join("\n");
    } else {
      outTitle.textContent = "cmd/desktop — Isolated OpenGL 3.3 Core Host (Auto-Fallback)";
      chips.push("Isolated FFI manifest (window + gfx_ffi)", "Mat4.Perspective [-1, 1]", "Graceful SoftRenderer3d fallback");
      outCode.textContent = [
        "# Build & launch isolated desktop shell (OpenGL 3.3 Core for 60 FPS)",
        "(cd cmd/desktop && lin test --no-cache -v .)",
        "(cd cmd/desktop && lin run . -- --backend gl)",
        "# If OpenGL is unavailable, logs: [fallback] OpenGL unavailable, using SoftRenderer3d",
        "# Scene mode: " + preset.flag + " — " + preset.desc,
      ].join("\n");
    }

    if (outChips) {
      outChips.innerHTML = chips.map((c) => `<span class="chip">${c}</span>`).join("");
    }
  }

  targetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      target = btn.dataset.s3dTarget || "headless";
      targetBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      render();
    });
  });
  if (presetSel) presetSel.addEventListener("change", render);
  render();
})();
