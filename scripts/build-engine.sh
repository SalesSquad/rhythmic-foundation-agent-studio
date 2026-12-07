#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
cargo build --manifest-path engine/Cargo.toml --locked --release --target wasm32-unknown-unknown
mkdir -p public
cp "${CARGO_TARGET_DIR:-engine/target}/wasm32-unknown-unknown/release/rhythmic_engine.wasm" public/rhythmic_engine.wasm
