//! Bounded, deterministic Music IR, harmonic composition and multitrack MIDI.
use super::{mix, pattern_mask, vlq, MIDI};
use std::cell::RefCell;
pub const TRACK_COUNT: usize = 6;
pub const MAX_STEPS: u32 = 768;
pub const MAX_EVENTS: usize = 8192;
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Event {
    pub step: u32,
    pub duration: u32,
    pub track: u32,
    pub note: u32,
    pub velocity: u32,
}
impl Event {
    fn valid(self, steps: u32) -> bool {
        self.step < steps
            && self.duration > 0
            && self.duration <= 16
            && self.duration <= steps - self.step
            && self.track < TRACK_COUNT as u32
            && self.note < 128
            && (self.track >= 3 || self.note == [36, 38, 42][self.track as usize])
            && (1..=127).contains(&self.velocity)
    }
    fn pack(self) -> u32 {
        self.step
            | (self.duration << 7)
            | (self.track << 12)
            | (self.note << 15)
            | (self.velocity << 22)
    }
}
fn scale(minor: bool) -> [u32; 7] {
    if minor {
        [0, 2, 3, 5, 7, 8, 10]
    } else {
        [0, 2, 4, 5, 7, 9, 11]
    }
}
fn degree(root: u32, minor: bool, d: u32) -> u32 {
    root + scale(minor)[(d % 7) as usize] + 12 * (d / 7)
}
fn progression(kind: u32, minor: bool) -> [u32; 4] {
    match (kind, minor) {
        (0, _) => [0, 0, 3, 4],
        (2, true) => [0, 5, 2, 6],
        (2, false) => [0, 4, 5, 3],
        (3, _) => [5, 3, 1, 4],
        (4, _) => [3, 4, 0, 0],
        (_, true) => [0, 3, 5, 4],
        _ => [0, 5, 3, 4],
    }
}
/// kind: intro, verse, chorus, bridge, outro; style is the V2 rhythm style.
pub fn compose(
    seed: u32,
    root: u32,
    minor: bool,
    kind: u32,
    bars: u32,
    style: u32,
) -> Option<Vec<Event>> {
    if root > 11 || kind > 4 || ![2, 4, 8].contains(&bars) || style > 3 {
        return None;
    }
    let mut out = Vec::new();
    let chords = progression(kind, minor);
    let mut push = |step, duration, track, note, velocity| {
        out.push(Event {
            step,
            duration,
            track,
            note,
            velocity,
        })
    };
    for bar in 0..bars {
        let start = bar * 16;
        let chord = chords[(bar % 4) as usize];
        let salt = mix(seed ^ bar.wrapping_mul(0x9e3779b9));
        let energy = match kind {
            0 => 70,
            2 => 108,
            3 => 82,
            4 => 64,
            _ => 90,
        };
        // Chord tones retain one harmonic identity per bar.
        for voice in [0, 2, 4] {
            push(
                start,
                16,
                4,
                degree(48 + root, minor, chord + voice),
                energy - 20,
            );
        }
        for t in 0..4 {
            let mask = pattern_mask(salt, style, t, 16);
            for s in 0..16 {
                if mask & (1 << s) == 0 || ((kind == 0 || kind == 4) && t == 2 && s % 4 != 0) {
                    continue;
                }
                let pitch = match t {
                    0 => 36,
                    1 => 38,
                    2 => 42,
                    _ => degree(
                        36 + root,
                        minor,
                        chord
                            + if s % 8 == 0 {
                                0
                            } else {
                                (mix(salt ^ s) % 2) * 2
                            },
                    ),
                };
                push(
                    start + s,
                    1,
                    t,
                    pitch,
                    (energy + mix(salt ^ s ^ t) % 15).min(127),
                );
            }
        }
        // Recurrent motif: the same seed creates a recognizable contour, adapted to the harmony.
        let motif = [0, 2, 4, 2, 0, 4, 2, 0];
        let stride = if kind == 2 { 2 } else { 4 };
        for s in (0..16).step_by(stride) {
            if (kind == 0 || kind == 4) && s % 8 != 0 {
                continue;
            }
            let d = motif[((s / 2 + seed % 8) % 8) as usize];
            push(
                start + s,
                (stride as u32 - 1).max(1),
                5,
                degree(60 + root, minor, chord + d),
                energy - 8,
            );
        }
    }
    out.sort_by_key(|e| (e.step, e.track, e.note));
    Some(out)
}
pub fn validate(events: &[Event], steps: u32) -> bool {
    if steps == 0 || steps > MAX_STEPS || events.len() > MAX_EVENTS {
        return false;
    }
    let mut sorted = events.to_vec();
    sorted.sort_by_key(|e| (e.track, e.note, e.step));
    let mut last = [[0u32; 128]; TRACK_COUNT];
    for e in sorted {
        if !e.valid(steps) {
            return false;
        }
        let end = &mut last[e.track as usize][e.note as usize];
        if e.step < *end {
            return false;
        }
        *end = e.step + e.duration;
    }
    true
}
thread_local! {
    static SECTION: RefCell<Vec<Event>> = const {RefCell::new(Vec::new())};
    static EXPORT: RefCell<Option<(u32,u32,Vec<Event>)>> = const {RefCell::new(None)};
}
#[no_mangle]
pub extern "C" fn composition_version() -> u32 {
    1
}
#[no_mangle]
pub extern "C" fn section_generate(
    seed: u32,
    root: u32,
    minor: u32,
    kind: u32,
    bars: u32,
    style: u32,
) -> u32 {
    SECTION.with(|b| {
        let mut b = b.borrow_mut();
        *b = if minor <= 1 {
            compose(seed, root, minor == 1, kind, bars, style).unwrap_or_default()
        } else {
            Vec::new()
        };
        b.len() as u32
    })
}
#[no_mangle]
pub extern "C" fn section_event(index: u32) -> u32 {
    SECTION.with(|b| {
        b.borrow()
            .get(index as usize)
            .map(|e| e.pack())
            .unwrap_or(u32::MAX)
    })
}
fn chunk(out: &mut Vec<u8>, body: &[u8]) {
    out.extend(b"MTrk");
    out.extend((body.len() as u32).to_be_bytes());
    out.extend(body);
}
/// Format 1: tempo track plus six independently editable instrument tracks.
pub fn arrangement_midi(bpm: u32, steps: u32, events: &[Event]) -> Option<Vec<u8>> {
    if !(40..=240).contains(&bpm) || !validate(events, steps) {
        return None;
    }
    let mut out = b"MThd\0\0\0\x06\0\x01\0\x07\x01\xe0".to_vec();
    let tempo = 60_000_000 / bpm;
    let mut control = vec![
        0,
        255,
        81,
        3,
        (tempo >> 16) as u8,
        (tempo >> 8) as u8,
        tempo as u8,
        0,
        255,
        88,
        4,
        4,
        2,
        24,
        8,
    ];
    vlq(steps * 120, &mut control);
    control.extend([255, 47, 0]);
    chunk(&mut out, &control);
    let names = ["Kick", "Snare", "Hi-hat", "Bass", "Harmony", "Melody"];
    for (t, name) in names.iter().enumerate() {
        let channel = if t < 3 { 9 } else { (t - 3) as u8 };
        let mut body = vec![0, 255, 3, name.len() as u8];
        body.extend(name.as_bytes());
        if t >= 3 {
            body.extend([0, 0xc0 | channel, [38, 89, 80][t - 3]]);
        }
        let mut messages = Vec::new();
        for e in events.iter().filter(|e| e.track == t as u32) {
            messages.push((e.step * 120, 0x90 | channel, e.note as u8, e.velocity as u8));
            messages.push(((e.step + e.duration) * 120, 0x80 | channel, e.note as u8, 0));
        }
        messages.sort_unstable();
        let mut last = 0;
        for (tick, status, note, vel) in messages {
            vlq(tick - last, &mut body);
            body.extend([status, note, vel]);
            last = tick;
        }
        vlq(steps * 120 - last, &mut body);
        body.extend([255, 47, 0]);
        chunk(&mut out, &body);
    }
    Some(out)
}
#[no_mangle]
pub extern "C" fn arrangement_begin(bpm: u32, steps: u32) -> u32 {
    MIDI.with(|b| b.borrow_mut().clear());
    EXPORT.with(|b| {
        let mut b = b.borrow_mut();
        *b = if (40..=240).contains(&bpm) && (1..=MAX_STEPS).contains(&steps) {
            Some((bpm, steps, Vec::new()))
        } else {
            None
        };
        u32::from(b.is_some())
    })
}
#[no_mangle]
pub extern "C" fn arrangement_add(
    step: u32,
    duration: u32,
    track: u32,
    note: u32,
    velocity: u32,
) -> u32 {
    EXPORT.with(|b| {
        let mut b = b.borrow_mut();
        let e = Event {
            step,
            duration,
            track,
            note,
            velocity,
        };
        if let Some((_, steps, events)) = b.as_mut() {
            if e.valid(*steps) && events.len() < MAX_EVENTS {
                events.push(e);
                return 1;
            }
        }
        *b = None;
        0
    })
}
#[no_mangle]
pub extern "C" fn arrangement_finish() -> u32 {
    let bytes = EXPORT.with(|b| {
        b.borrow_mut()
            .take()
            .and_then(|(bpm, steps, e)| arrangement_midi(bpm, steps, &e))
            .unwrap_or_default()
    });
    MIDI.with(|b| {
        let mut b = b.borrow_mut();
        *b = bytes;
        b.len() as u32
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn seeded_sections_are_valid_and_tonal() {
        for seed in 0..100 {
            for root in 0..12 {
                for kind in 0..5 {
                    for minor in [false, true] {
                        let e = compose(seed, root, minor, kind, 8, seed % 4).unwrap();
                        assert!(validate(&e, 128));
                        assert_eq!(e, compose(seed, root, minor, kind, 8, seed % 4).unwrap());
                        for n in e.iter().filter(|n| n.track >= 3) {
                            assert!(scale(minor).contains(&((n.note + 12 - root) % 12)));
                        }
                    }
                }
            }
        }
    }
    #[test]
    fn chorus_denser_than_intro() {
        assert!(
            compose(1, 0, false, 2, 4, 0).unwrap().len()
                > compose(1, 0, false, 0, 4, 0).unwrap().len()
        )
    }
    #[test]
    fn invalid_and_overlap() {
        assert!(compose(0, 12, false, 0, 4, 0).is_none());
        let e = Event {
            step: 0,
            duration: 2,
            track: 3,
            note: 60,
            velocity: 90,
        };
        assert!(!validate(&[e, e], 16));
        assert!(!validate(&[Event { step: 16, ..e }], 16));
        assert!(!validate(&[Event { track: 6, ..e }], 16));
    }
    #[test]
    fn midi_header_and_tracks() {
        let e = compose(1, 0, true, 2, 4, 1).unwrap();
        let m = arrangement_midi(128, 64, &e).unwrap();
        assert_eq!(&m[..14], b"MThd\0\0\0\x06\0\x01\0\x07\x01\xe0");
        let mut i = 14;
        for _ in 0..7 {
            assert_eq!(&m[i..i + 4], b"MTrk");
            i += 8 + u32::from_be_bytes(m[i + 4..i + 8].try_into().unwrap()) as usize;
        }
        assert_eq!(i, m.len());
    }
    #[test]
    fn failed_transaction_cannot_export() {
        assert_eq!(arrangement_begin(120, 64), 1);
        assert_eq!(arrangement_add(0, 1, 0, 36, 90), 1);
        assert_eq!(arrangement_add(64, 1, 0, 36, 90), 0);
        assert_eq!(arrangement_finish(), 0);
        assert_eq!(super::super::midi_byte(0), 256);
    }
}
