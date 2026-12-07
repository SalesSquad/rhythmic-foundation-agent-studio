//! Bounded deterministic stereo PCM rendering for Music IR. Not a real-time engine.
use crate::composition::{validate, Event};
use std::cell::RefCell;
pub const RATE: u32 = 24000;
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Metrics {
    pub frames: usize,
    pub peak: f32,
    pub rms: f32,
    pub dc: f32,
    pub gain: f32,
    pub clipped: usize,
}
pub(crate) fn render_raw(
    bpm: u32,
    steps: u32,
    events: &[Event],
    stem: Option<u32>,
    rate: u32,
) -> Option<Vec<f32>> {
    if ![RATE,48000].contains(&rate) || !(40..=240).contains(&bpm) || !validate(events, steps) || stem.is_some_and(|s| s >= 6) {
        return None;
    }
    let at = |s: u32| ((u64::from(s) * 60 * u64::from(rate)) / (4 * u64::from(bpm))) as usize;
    let frames = at(steps);
    if frames == 0 || frames > rate as usize * if rate == RATE { 300 } else { 120 } {
        return None;
    }
    if rate == 48000 && events.iter().try_fold(0usize, |n,e| n.checked_add(at(e.step + e.duration) - at(e.step))).is_none_or(|n| n > 96_000_000) { return None; }
    let mut pcm = vec![0f32; frames * 2];
    for e in events.iter().filter(|e| stem.is_none_or(|s| s == e.track)) {
        let start = at(e.step);
        let end = at(e.step + e.duration);
        let len = end - start;
        if len == 0 {
            continue;
        }
        let freq = 440.0f32 * 2.0f32.powf((e.note as f32 - 69.) / 12.);
        let pan = [0., -0.18, 0.28, 0., -0.25, 0.25][e.track as usize];
        let gain =
            [0.35, 0.18, 0.09, 0.24, 0.10, 0.16][e.track as usize] * e.velocity as f32 / 127.;
        let left = (0.5f32 * (1. - pan)).sqrt();
        let right = (0.5f32 * (1. + pan)).sqrt();
        let mut rng = 0x9e3779b9u32 ^ e.step.wrapping_mul(65537) ^ e.note.wrapping_mul(257);
        let mut prev = 0.0f32;
        for i in 0..len {
            let t = i as f32 / rate as f32;
            let phase = std::f32::consts::TAU * freq * t;
            let harmonic = |h: f32| if freq*h < rate as f32 * 0.5 { (phase*h).sin() } else { 0. };
            let attack = (i as f32 / (rate as f32 * 0.004)).min(1.0);
            let release = ((len - 1 - i) as f32 / (rate as f32 * 0.012)).min(1.0);
            let amp = match e.track {
                0 => {
                    (std::f32::consts::TAU * (48. * t + 65. * 0.025 * (1. - (-t / 0.025).exp())))
                        .sin()
                        * (-t * 19.).exp()
                }
                1 | 2 => {
                    rng ^= rng << 13;
                    rng ^= rng >> 17;
                    rng ^= rng << 5;
                    let noise = (rng as f32 / u32::MAX as f32) * 2. - 1.;
                    let hp = noise - prev;
                    prev = noise;
                    if e.track == 1 {
                        (0.65 * noise + 0.35 * (std::f32::consts::TAU * 180. * t).sin())
                            * (-t * 19.).exp()
                    } else {
                        hp * 0.5 * (-t * 42.).exp()
                    }
                }
                3 => 0.8 * harmonic(1.) + 0.2 * harmonic(2.),
                4 => 0.85 * harmonic(1.) + 0.15 * harmonic(2.),
                _ => 0.75 * harmonic(1.) + 0.20 * harmonic(2.) + 0.05 * harmonic(3.),
            } * attack
                * release
                * gain;
            pcm[(start + i) * 2] += amp * left;
            pcm[(start + i) * 2 + 1] += amp * right;
        }
    }
    Some(pcm)
}
pub fn render(bpm:u32,steps:u32,events:&[Event],stem:Option<u32>)->Option<(Vec<i16>, Metrics)> {
    let pcm=render_raw(bpm,steps,events,stem,RATE)?;
    let frames=pcm.len()/2;
    let peak = pcm.iter().fold(0f32, |m, x| m.max(x.abs()));
    let scale = if peak > 0.90 { 0.90 / peak } else { 1. };
    let mut sq = 0f64;
    let mut sum = 0f64;
    let mut clipped = 0;
    let mut actual_peak = 0f32;
    let out = pcm
        .into_iter()
        .map(|x| {
            let v = x * scale;
            if v.abs() >= 1. {
                clipped += 1
            }
            let q = (v.clamp(-1., 1.) * 32767.).round() as i16;
            let f = q as f32 / 32767.;
            sq += f64::from(f) * f64::from(f);
            sum += f64::from(f);
            actual_peak = actual_peak.max(f.abs());
            q
        })
        .collect::<Vec<_>>();
    let m = Metrics {
        frames,
        peak: actual_peak,
        rms: (sq / out.len() as f64).sqrt() as f32,
        dc: (sum / out.len() as f64) as f32,
        gain: scale,
        clipped,
    };
    Some((out, m))
}
pub fn wav(pcm: &[i16]) -> Vec<u8> {
    let bytes = (pcm.len() * 2) as u32;
    let mut out = Vec::with_capacity(44 + bytes as usize);
    out.extend(b"RIFF");
    out.extend((36 + bytes).to_le_bytes());
    out.extend(b"WAVEfmt ");
    out.extend(16u32.to_le_bytes());
    out.extend(1u16.to_le_bytes());
    out.extend(2u16.to_le_bytes());
    out.extend(RATE.to_le_bytes());
    out.extend((RATE * 4).to_le_bytes());
    out.extend(4u16.to_le_bytes());
    out.extend(16u16.to_le_bytes());
    out.extend(b"data");
    out.extend(bytes.to_le_bytes());
    for x in pcm {
        out.extend(x.to_le_bytes())
    }
    out
}
type Request = Option<(u32, u32, Option<u32>, Vec<Event>)>;
thread_local! {static REQ:RefCell<Request>=const{RefCell::new(None)};static OUTPUT:RefCell<Vec<u8>>=const{RefCell::new(Vec::new())};static MEAS:RefCell<Option<Metrics>>=const{RefCell::new(None)};}
#[no_mangle]
pub extern "C" fn audio_begin(bpm: u32, steps: u32, stem: u32) -> u32 {
    OUTPUT.with(|v| v.borrow_mut().clear());
    MEAS.with(|v| *v.borrow_mut() = None);
    REQ.with(|r| {
        let mut r = r.borrow_mut();
        *r = if (40..=240).contains(&bpm) && (1..=768).contains(&steps) && stem <= 6 {
            Some((bpm, steps, (stem < 6).then_some(stem), Vec::new()))
        } else {
            None
        };
        u32::from(r.is_some())
    })
}
#[no_mangle]
pub extern "C" fn audio_add(step: u32, duration: u32, track: u32, note: u32, velocity: u32) -> u32 {
    REQ.with(|r| {
        let mut r = r.borrow_mut();
        let e = Event {
            step,
            duration,
            track,
            note,
            velocity,
        };
        if let Some((_, steps, _, events)) = r.as_mut() {
            if events.len() < 8192 && validate(&[e], *steps) {
                events.push(e);
                return 1;
            }
        }
        *r = None;
        0
    })
}
#[no_mangle]
pub extern "C" fn audio_finish() -> u32 {
    let result = REQ.with(|r| {
        r.borrow_mut()
            .take()
            .and_then(|(bpm, steps, stem, events)| render(bpm, steps, &events, stem))
    });
    if let Some((pcm, m)) = result {
        MEAS.with(|v| *v.borrow_mut() = Some(m));
        OUTPUT.with(|v| {
            let mut v = v.borrow_mut();
            *v = wav(&pcm);
            v.len() as u32
        })
    } else {
        0
    }
}
#[no_mangle]
pub extern "C" fn audio_ptr() -> *const u8 {
    OUTPUT.with(|v| v.borrow().as_ptr())
}
#[no_mangle]
pub extern "C" fn audio_metric(index: u32) -> f32 {
    MEAS.with(|v| {
        v.borrow()
            .map(|m| match index {
                0 => m.frames as f32,
                1 => m.peak,
                2 => m.rms,
                3 => m.dc,
                4 => m.gain,
                5 => m.clipped as f32,
                _ => f32::NAN,
            })
            .unwrap_or(f32::NAN)
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    fn tone() -> Event {
        Event {
            step: 0,
            duration: 16,
            track: 5,
            note: 69,
            velocity: 100,
        }
    }
    #[test]
    fn pitch_and_signal() {
        let (p, m) = render(120, 16, &[tone()], None).unwrap();
        assert_eq!(m.frames, 48000);
        assert!(m.rms > 0.01 && m.peak < 0.91 && m.dc.abs() < 0.001);
        assert_eq!(m.clipped, 0);
        let crossings = p
            .chunks_exact(2)
            .map(|p| p[0])
            .collect::<Vec<_>>()
            .windows(2)
            .filter(|w| w[0] <= 0 && w[1] > 0)
            .count();
        assert!((875..=885).contains(&crossings));
        assert_eq!(p[0], 0);
        assert_eq!(*p.last().unwrap(), 0);
    }
    #[test]
    fn deterministic_and_stem_isolation() {
        let e = crate::composition::compose(42, 0, true, 2, 2, 1).unwrap();
        let (a, m) = render(120, 32, &e, None).unwrap();
        assert_eq!((a.clone(), m), render(120, 32, &e, None).unwrap());
        assert_ne!(a, render(120, 32, &e, Some(0)).unwrap().0);
        let (silence, m) = render(120, 16, &[tone()], Some(0)).unwrap();
        assert!(silence.iter().all(|v| *v == 0));
        assert_eq!(m.rms, 0.);
    }
    #[test]
    fn wave_header_and_bounds() {
        let (p, m) = render(128, 16, &[tone()], None).unwrap();
        let b = wav(&p);
        assert_eq!(&b[..4], b"RIFF");
        assert_eq!(&b[8..12], b"WAVE");
        assert_eq!(
            u32::from_le_bytes(b[40..44].try_into().unwrap()) as usize,
            m.frames * 4
        );
        assert_eq!(b.len(), 44 + m.frames * 4);
        assert!(render(0, 16, &[], None).is_none());
        assert!(render(120, 16, &[tone(), tone()], None).is_none());
    }
}
