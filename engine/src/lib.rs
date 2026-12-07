//! Deterministic rhythm generation and Standard MIDI File export.
//! No audio device, network, or model dependencies.
use std::cell::RefCell;
const TRACKS: usize = 4;
pub const fn valid_steps(steps: u32) -> bool {
    steps == 16 || steps == 32
}
fn mix(mut x: u32) -> u32 {
    x ^= x >> 16;
    x = x.wrapping_mul(0x7feb352d);
    x ^= x >> 15;
    x = x.wrapping_mul(0x846ca68b);
    x ^ (x >> 16)
}
#[no_mangle]
pub extern "C" fn engine_version() -> u32 {
    2
}
/// Style: 0 balanced, 1 dance, 2 half-time, 3 syncopated.
/// Track: kick, snare, hi-hat, bass.
#[no_mangle]
pub extern "C" fn pattern_mask(seed: u32, style: u32, track: u32, steps: u32) -> u32 {
    if !valid_steps(steps) || style > 3 || track >= TRACKS as u32 {
        return 0;
    }
    let mut mask = 0u32;
    for i in 0..steps {
        let p = i % 16;
        let r = mix(seed ^ i.wrapping_mul(0x9e3779b9) ^ track.wrapping_mul(0x85ebca6b)) % 100;
        let on = match (style, track) {
            (1, 0) => p % 4 == 0,
            (2, 0) => p == 0 || p == 6 || (p == 11 && r < 50),
            (3, 0) => p == 0 || p == 7 || p == 10 || (p == 14 && r < 40),
            (_, 0) => p == 0 || p == 8 || (p == 14 && r < 45),
            (2, 1) => p == 8,
            (_, 1) => p == 4 || p == 12,
            (1, 2) => p % 2 == 0 || r < 25,
            (2, 2) => p % 4 == 2 || (p % 2 == 0 && r < 35),
            (_, 2) => p % 2 == 0 || r < 15,
            (3, 3) => p == 0 || p == 3 || p == 7 || p == 10 || (p == 15 && r < 50),
            (_, 3) => p % 4 == 0 || (p % 4 == 2 && r < 60),
            _ => false,
        };
        if on {
            mask |= 1u32 << i;
        }
    }
    mask
}
#[no_mangle]
pub extern "C" fn event_note(track: u32, step: u32, seed: u32) -> u32 {
    match track {
        0 => 36,
        1 => 38,
        2 => 42,
        3 => {
            let scale = [36, 39, 43, 46];
            if step % 8 == 0 {
                36
            } else {
                scale[(mix(seed ^ step) % 4) as usize]
            }
        }
        _ => 0,
    }
}
#[no_mangle]
pub extern "C" fn event_velocity(track: u32, step: u32, seed: u32) -> u32 {
    if track >= 4 {
        return 0;
    }
    let base = if step % 4 == 0 { 94 } else { 72 };
    base + mix(seed ^ step ^ track.wrapping_mul(131)) % 23
}
fn vlq(mut n: u32, out: &mut Vec<u8>) {
    let mut bytes = [0u8; 5];
    let mut i = 4;
    bytes[i] = (n & 127) as u8;
    while n > 127 {
        n >>= 7;
        i -= 1;
        bytes[i] = ((n & 127) as u8) | 128;
    }
    out.extend_from_slice(&bytes[i..]);
}
/// Format 0, 480 PPQN, General MIDI drums on channel 10, bass on channel 1.
pub fn midi(bpm: u32, steps: u32, seed: u32, masks: [u32; TRACKS]) -> Option<Vec<u8>> {
    if !(40..=240).contains(&bpm)
        || !valid_steps(steps)
        || (steps == 16 && masks.iter().any(|m| m >> 16 != 0))
    {
        return None;
    }
    let tempo = 60_000_000 / bpm;
    let mut body = vec![
        0,
        0xff,
        0x51,
        3,
        (tempo >> 16) as u8,
        (tempo >> 8) as u8,
        tempo as u8,
        0,
        0xc0,
        38,
    ];
    let mut events = Vec::new();
    for (track, mask) in masks.into_iter().enumerate() {
        let ch = if track == 3 { 0 } else { 9 };
        for step in 0..steps {
            if mask & (1u32 << step) == 0 {
                continue;
            }
            let note = event_note(track as u32, step, seed) as u8;
            let vel = event_velocity(track as u32, step, seed) as u8;
            events.push((step * 120, 0x90 | ch, note, vel));
            events.push((step * 120 + 90, 0x80 | ch, note, 0));
        }
    }
    events.sort_unstable();
    let mut last = 0;
    for (tick, status, note, vel) in events {
        vlq(tick - last, &mut body);
        body.extend_from_slice(&[status, note, vel]);
        last = tick;
    }
    vlq(steps * 120 - last, &mut body);
    body.extend_from_slice(&[0xff, 0x2f, 0]);
    let mut out = b"MThd\0\0\0\x06\0\0\0\x01\x01\xe0MTrk".to_vec();
    out.extend_from_slice(&(body.len() as u32).to_be_bytes());
    out.extend(body);
    Some(out)
}
thread_local! { static MIDI: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) }; }
#[no_mangle]
pub extern "C" fn midi_prepare(
    bpm: u32,
    steps: u32,
    seed: u32,
    kick: u32,
    snare: u32,
    hat: u32,
    bass: u32,
) -> u32 {
    MIDI.with(|buf| {
        let mut buf = buf.borrow_mut();
        *buf = midi(bpm, steps, seed, [kick, snare, hat, bass]).unwrap_or_default();
        buf.len() as u32
    })
}
#[no_mangle]
pub extern "C" fn midi_byte(i: u32) -> u32 {
    MIDI.with(|buf| {
        buf.borrow()
            .get(i as usize)
            .map(|v| *v as u32)
            .unwrap_or(256)
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn deterministic_and_bounded() {
        for seed in 0..500 {
            for style in 0..4 {
                for track in 0..4 {
                    let m = pattern_mask(seed, style, track, 16);
                    assert_eq!(m, pattern_mask(seed, style, track, 16));
                    assert_eq!(m >> 16, 0);
                    assert_ne!(m, 0);
                    assert_ne!(pattern_mask(seed, style, track, 32), 0);
                }
            }
        }
    }
    #[test]
    fn variation_exists() {
        assert!((1..100).any(|s| pattern_mask(s, 0, 3, 32) != pattern_mask(0, 0, 3, 32)));
    }
    #[test]
    fn rejects_invalid() {
        assert_eq!(pattern_mask(0, 0, 4, 16), 0);
        assert_eq!(pattern_mask(0, 0, 0, 33), 0);
        assert!(midi(39, 16, 0, [0; 4]).is_none());
        assert!(midi(120, 16, 0, [0x10000, 0, 0, 0]).is_none());
    }
    #[test]
    fn midi_structure() {
        let b = midi(120, 16, 0, [1, 0, 0, 1]).unwrap();
        assert_eq!(&b[..4], b"MThd");
        assert_eq!(&b[14..18], b"MTrk");
        assert_eq!(
            u32::from_be_bytes(b[18..22].try_into().unwrap()) as usize,
            b.len() - 22
        );
        assert!(b
            .windows(4)
            .any(|w| w == [0, 0x99, 36, event_velocity(0, 0, 0) as u8]));
        assert!(b.ends_with(&[0xff, 0x2f, 0]));
    }
    #[test]
    fn invalid_export_clears_buffer() {
        assert!(midi_prepare(120, 32, 1, 1, 0, 0, 0) > 0);
        assert_eq!(midi_prepare(0, 32, 1, 1, 0, 0, 0), 0);
        assert_eq!(midi_byte(0), 256);
    }
}

pub mod composition;

pub mod audio;

pub mod production;

pub mod pcm_range;
