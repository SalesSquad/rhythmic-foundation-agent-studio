#!/bin/sh
set -eu
[ "$#" = 2 ] || { echo "usage: $0 AXIOM_CHECKOUT DATASET.tsv|--fixture" >&2; exit 2; }
root=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
axiom=$(CDPATH= cd -- "$1" && pwd)
pin=514ab7baf9ab95c7e910c33c90512f93252d0291
[ "$(git -C "$axiom" rev-parse HEAD)" = "$pin" ] && [ -z "$(git -C "$axiom" status --porcelain)" ] || { echo "Axiom exact clean source pin required: $pin" >&2; exit 2; }
# Use an isolated temporary crate. No changes to the Axiom worktree.
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
mkdir "$tmp/src"
cp "$root/native/axiom-preference/main.rs" "$tmp/src/main.rs"
cat > "$tmp/Cargo.toml" <<MANIFEST
[package]
name = "rhythmic-axiom-preference"
version = "0.1.0"
edition = "2024"
[dependencies]
axiom-ir = { path = "$axiom/crates/ir" }
axiom-execution = { path = "$axiom/crates/execution" }
MANIFEST
CARGO_INCREMENTAL=0 CARGO_PROFILE_DEV_DEBUG=0 CARGO_TARGET_DIR="$tmp/target" cargo run --quiet --offline --manifest-path "$tmp/Cargo.toml" -- "$2"
