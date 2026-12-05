//! Exact frame selection from the canonical V4 stereo 24-bit PCM output.
//! No gain re-normalization, resampling, loudness or true-peak claim.
const HEADER: usize = 44;
const STRIDE: usize = 6;
const MAX_FRAMES: usize = 48_000 * 120;
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct RangeMetrics {
    pub frames: usize,
    pub peak: f32,
    pub rms: f32,
    pub dc: f32,
    pub clipped: usize,
}
fn u16le(b: &[u8], i: usize) -> u16 {
    u16::from_le_bytes([b[i], b[i + 1]])
}
fn u32le(b: &[u8], i: usize) -> u32 {
    u32::from_le_bytes([b[i], b[i + 1], b[i + 2], b[i + 3]])
}
fn frames(b: &[u8]) -> Option<usize> {
    if !(HEADER + STRIDE..=HEADER + MAX_FRAMES * STRIDE).contains(&b.len())
        || (b.len() - HEADER) % STRIDE != 0
        || &b[0..4] != b"RIFF" || u32le(b, 4) as usize != b.len() - 8
        || &b[8..16] != b"WAVEfmt " || u32le(b, 16) != 16
        || u16le(b, 20) != 1 || u16le(b, 22) != 2 || u32le(b, 24) != 48_000
        || u32le(b, 28) != 288_000 || u16le(b, 32) != 6 || u16le(b, 34) != 24
        || &b[36..40] != b"data" || u32le(b, 40) as usize != b.len() - HEADER
    { return None; }
    Some((b.len() - HEADER) / STRIDE)
}
fn sample(b: &[u8]) -> f32 {
    let sign = if b[2] & 128 != 0 { 255 } else { 0 };
    i32::from_le_bytes([b[0], b[1], b[2], sign]) as f32 / 8_388_607.
}
/// Half-open frame range, with samples and the full-mix shared gain preserved.
pub fn select_range(wav: &[u8], start: usize, end: usize) -> Option<(Vec<u8>, RangeMetrics)> {
    let total = frames(wav)?;
    if start >= end || end > total { return None; }
    let data = &wav[HEADER + start * STRIDE..HEADER + end * STRIDE];
    let mut out = Vec::with_capacity(HEADER + data.len());
    out.extend_from_slice(&wav[..HEADER]);
    out[4..8].copy_from_slice(&((36 + data.len()) as u32).to_le_bytes());
    out[40..44].copy_from_slice(&(data.len() as u32).to_le_bytes());
    out.extend_from_slice(data);
    let (mut peak, mut sq, mut sum, mut clipped) = (0f32, 0f64, 0f64, 0usize);
    for b in data.chunks_exact(3) {
        let x = sample(b);
        peak = peak.max(x.abs());
        sq += f64::from(x) * f64::from(x);
        sum += f64::from(x);
        if x.abs() >= 1. { clipped += 1; }
    }
    let n = ((end - start) * 2) as f64;
    Some((out, RangeMetrics { frames: end - start, peak, rms: (sq / n).sqrt() as f32, dc: (sum / n) as f32, clipped }))
}
#[cfg(test)]
mod tests {
    use super::*;
    fn wav(samples: &[i32]) -> Vec<u8> {
        assert_eq!(samples.len() % 2, 0);
        let bytes = (samples.len() * 3) as u32;
        let mut out = b"RIFF".to_vec();
        out.extend((36 + bytes).to_le_bytes()); out.extend(b"WAVEfmt ");
        out.extend(16u32.to_le_bytes()); out.extend(1u16.to_le_bytes()); out.extend(2u16.to_le_bytes());
        out.extend(48_000u32.to_le_bytes()); out.extend(288_000u32.to_le_bytes());
        out.extend(6u16.to_le_bytes()); out.extend(24u16.to_le_bytes()); out.extend(b"data"); out.extend(bytes.to_le_bytes());
        for n in samples { out.extend(&n.to_le_bytes()[..3]); }
        out
    }
    #[test]
    fn exact_range_and_full_identity() {
        let b = wav(&[1, -2, 3, -4, 5, -6]);
        assert_eq!(select_range(&b, 0, 3).unwrap().0, b);
        let (r, m) = select_range(&b, 1, 3).unwrap();
        assert_eq!(r, wav(&[3, -4, 5, -6])); assert_eq!(m.frames, 2);
    }
    #[test]
    fn invalid_headers_and_ranges() {
        let b = wav(&[0, 0, 0, 0]);
        for i in [0,4,8,12,16,20,22,24,28,32,34,36,40] {
            let mut bad = b.clone(); bad[i] ^= 1; assert!(select_range(&bad, 0, 1).is_none());
        }
        for (start, end) in [(0,0),(1,1),(2,1),(0,3),(usize::MAX,usize::MAX)] {
            assert!(select_range(&b,start,end).is_none());
        }
        assert!(select_range(&b[..b.len()-1],0,1).is_none());
        assert!(select_range(&[],0,1).is_none());
    }
    #[test]
    fn metrics_derive_from_signed_payload() {
        let b = wav(&[0,0,4_194_304,-4_194_304,8_388_607,-8_388_608]);
        let (_,m) = select_range(&b,1,2).unwrap();
        assert!((m.peak-0.5).abs()<1e-6); assert!((m.rms-0.5).abs()<1e-6); assert_eq!(m.dc,0.); assert_eq!(m.clipped,0);
        let (_,m) = select_range(&b,2,3).unwrap(); assert_eq!(m.clipped,2);
        let (_,m) = select_range(&b,0,1).unwrap(); assert_eq!((m.peak,m.rms,m.dc),(0.,0.,0.));
    }
    #[test]
    fn preserves_stem_sum_and_adjacent_partition() {
        let a = wav(&[12,-24,36,-48,60,-72]); let b = wav(&[3,4,5,6,7,8]);
        let mix = wav(&[15,-20,41,-42,67,-64]);
        let (left,_) = select_range(&mix,0,1).unwrap(); let (right,_) = select_range(&mix,1,3).unwrap();
        assert_eq!([&left[44..], &right[44..]].concat(),mix[44..]);
        let a = select_range(&a,1,3).unwrap().0; let b = select_range(&b,1,3).unwrap().0;
        for ((x,y),z) in a[44..].chunks_exact(3).zip(b[44..].chunks_exact(3)).zip(right[44..].chunks_exact(3)) {
            assert!((sample(x)+sample(y)-sample(z)).abs()<1e-10);
        }
    }
}
