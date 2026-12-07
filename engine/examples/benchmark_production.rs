//! Identical deterministic fixture for native/Wasm offline CPU comparison.
use rhythmic_engine::{composition::compose,production::{render,TrackMix}};
use std::{fs,time::Instant};
fn main(){
 let out=std::env::args().nth(1).expect("output WAV path");
 let events=compose(42,0,true,2,2,1).expect("fixture");
 let settings=[TrackMix::default();6];
 for _ in 0..3{std::hint::black_box(render(120,32,&events,settings,None).expect("warmup"));}
 let mut times=Vec::new();let mut result=None;
 for _ in 0..21{
  let t=Instant::now();let rendered=render(120,32,&events,settings,None).expect("render");
  times.push(t.elapsed().as_secs_f64()*1000.);result=Some(rendered);
 }
 times.sort_by(f64::total_cmp);let (wav,m)=result.unwrap();
 fs::write(out,&wav).expect("write fixture");
 println!("{{\"kernel\":\"pcm48-v1\",\"bucket\":\"2bars-120bpm-chorus-seed42\",\"route\":\"native-cpu\",\"calls\":21,\"p95Ms\":{},\"medianMs\":{},\"frames\":{},\"events\":{},\"peak\":{},\"rms\":{},\"clipped\":{}}}",times[19],times[10],m.frames,events.len(),m.peak,m.rms,m.clipped);
}
