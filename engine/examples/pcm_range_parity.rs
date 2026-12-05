#[path = "../src/pcm_range.rs"]
mod pcm_range;
#[no_mangle]
pub extern "C" fn range_fixture_hash() -> u32 {
    let samples = [1i32, -2, 4_194_304, -4_194_304, 70, -80];
    let bytes = (samples.len() * 3) as u32;
    let mut out = b"RIFF".to_vec();
    out.extend((36 + bytes).to_le_bytes()); out.extend(b"WAVEfmt ");
    out.extend(16u32.to_le_bytes()); out.extend(1u16.to_le_bytes()); out.extend(2u16.to_le_bytes());
    out.extend(48_000u32.to_le_bytes()); out.extend(288_000u32.to_le_bytes());
    out.extend(6u16.to_le_bytes()); out.extend(24u16.to_le_bytes()); out.extend(b"data"); out.extend(bytes.to_le_bytes());
    for n in samples { out.extend(&n.to_le_bytes()[..3]); }
    let (range,m) = pcm_range::select_range(&out,1,3).unwrap();
    let mut hash = 2166136261u32;
    for byte in range.into_iter().chain(m.peak.to_bits().to_le_bytes()).chain(m.rms.to_bits().to_le_bytes()).chain(m.dc.to_bits().to_le_bytes()).chain((m.clipped as u32).to_le_bytes()) {
        hash = (hash ^ u32::from(byte)).wrapping_mul(16777619);
    }
    hash
}
fn main() { println!("{}", range_fixture_hash()); }
