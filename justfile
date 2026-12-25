set shell := ["bash", "-cu"]

fmt:
    lin fmt -w .

check:
    if ! lin check --deny-warnings .; then echo "[RETRY-91]"; lin check --deny-warnings .; fi
    cd cmd/desktop && if ! lin check --deny-warnings .; then echo "[RETRY-91]"; lin check --deny-warnings .; fi

web:
    mkdir -p web/site/build
    lin build src/client --target wasm32-none -o web/site/build/engine.wasm

golden:
    mkdir -p out/3d tests/golden
    cd cmd/headless && lin run . -- --mode golden --out ../../out/3d --golden-dir ../../tests/golden

timing:
    cd cmd/headless && lin run . -- --mode timing --frames 120

run-desktop:
    cd cmd/desktop && lin run .

run-desktop-gl:
    cd cmd/desktop && lin run . -- --backend gl

gl-smoke:
    cd cmd/desktop && lin test --no-cache -v .

verify:
    lin fmt --check .
    if ! lin check --deny-warnings .; then echo "[RETRY-91]"; lin check --deny-warnings .; fi
    if ! lin test --no-cache -v .; then echo "[RETRY-91]"; lin test --no-cache -v .; fi
    if ! lin test --no-cache --race -v .; then echo "[RETRY-91]"; lin test --no-cache --race -v .; fi
    mkdir -p web/site/build
    lin build src/client --target wasm32-none -o web/site/build/engine.wasm
    node tests/wasm_smoke.mjs
