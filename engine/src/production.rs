//! 48 kHz/24-bit bounded offline mixing with coherent stem gain.
use crate::{audio::{render_raw,Metrics},composition::{validate,Event}};
use std::cell::RefCell;
pub const RATE:u32=48_000;
pub const MAX_FRAMES:usize=RATE as usize*120;
#[derive(Clone,Copy,Debug,PartialEq)]
pub struct TrackMix {pub gain_db:f32,pub pan:f32,pub cutoff:f32,pub ratio:f32,pub mute:bool}
impl Default for TrackMix {fn default()->Self{Self{gain_db:0.,pan:0.,cutoff:22000.,ratio:1.,mute:false}}}
impl TrackMix {fn valid(self)->bool{(-60. ..=12.).contains(&self.gain_db)&&(-1. ..=1.).contains(&self.pan)&&(100. ..=22000.).contains(&self.cutoff)&&(1. ..=8.).contains(&self.ratio)}}
fn process(pcm:&mut [f32],m:TrackMix) {
    if m.mute {pcm.fill(0.);return}
    let gain=10f32.powf(m.gain_db/20.);
    let l=(1.-m.pan).min(1.);let r=(1.+m.pan).min(1.);
    let alpha=1.-(-std::f32::consts::TAU*m.cutoff/RATE as f32).exp();
    let attack=1.-(-1./(RATE as f32*0.010)).exp();
    let release=1.-(-1./(RATE as f32*0.120)).exp();
    let mut lp=[0f32;2];let mut env=0f32;
    for frame in pcm.chunks_exact_mut(2) {
        for c in 0..2 {lp[c]+=alpha*(frame[c]-lp[c]);frame[c]=lp[c]*gain;}
        let peak=frame[0].abs().max(frame[1].abs());
        env+=(if peak>env {attack}else{release})*(peak-env);
        let reduction=if env>0.18 && m.ratio>1. { (0.18+(env-0.18)/m.ratio)/env }else{1.};
        frame[0]*=reduction*l;frame[1]*=reduction*r;
    }
}
/// Same global gain for mix and every stem; quantization is the only sum discrepancy.
pub fn render(bpm:u32,steps:u32,events:&[Event],settings:[TrackMix;6],stem:Option<u32>)->Option<(Vec<u8>,Metrics)> {
    if !(40..=240).contains(&bpm)||!validate(events,steps)||settings.iter().any(|m|!m.valid())||stem.is_some_and(|s|s>=6){return None}
    let frames=(u64::from(steps)*60*u64::from(RATE)/(4*u64::from(bpm))) as usize;
    if frames==0||frames>MAX_FRAMES{return None}
    let mut mix=vec![0f32;frames*2];let mut selected=None;let mut stem_peak=0f32;
    for (t,setting) in settings.into_iter().enumerate() {
        let mut track=render_raw(bpm,steps,events,Some(t as u32),RATE)?;
        process(&mut track,setting);
        stem_peak=track.iter().fold(stem_peak,|m,v|m.max(v.abs()));
        for (sum,sample) in mix.iter_mut().zip(&track){*sum+=*sample}
        if stem==Some(t as u32){selected=Some(track)}
    }
    let peak=mix.iter().fold(stem_peak,|m,v|m.max(v.abs()));
    if !peak.is_finite(){return None}
    let scale=if peak>0.89{0.89/peak}else{1.};
    let pcm=selected.unwrap_or(mix);
    let bytes=(pcm.len()*3) as u32;
    let mut out=Vec::with_capacity(44+bytes as usize);
    out.extend(b"RIFF");out.extend((36+bytes).to_le_bytes());out.extend(b"WAVEfmt ");
    out.extend(16u32.to_le_bytes());out.extend(1u16.to_le_bytes());out.extend(2u16.to_le_bytes());
    out.extend(RATE.to_le_bytes());out.extend((RATE*6).to_le_bytes());out.extend(6u16.to_le_bytes());out.extend(24u16.to_le_bytes());
    out.extend(b"data");out.extend(bytes.to_le_bytes());
    let mut actual_peak=0f32;let mut sq=0f64;let mut sum=0f64;let mut clipped=0;
    for sample in pcm {
        let v=sample*scale;if !v.is_finite(){return None}if v.abs()>=1.{clipped+=1}
        let q=(v.clamp(-1.,1.)*8_388_607.).round() as i32;
        let f=q as f32/8_388_607.;
        actual_peak=actual_peak.max(f.abs());sq+=f64::from(f)*f64::from(f);sum+=f64::from(f);
        out.extend(&q.to_le_bytes()[..3]);
    }
    Some((out,Metrics{frames,peak:actual_peak,rms:(sq/(frames*2) as f64).sqrt() as f32,dc:(sum/(frames*2) as f64) as f32,gain:scale,clipped}))
}
struct Request{bpm:u32,steps:u32,stem:Option<u32>,settings:[TrackMix;6],events:Vec<Event>}
thread_local!{static REQ:RefCell<Option<Request>>=const{RefCell::new(None)};static OUTPUT:RefCell<Vec<u8>>=const{RefCell::new(Vec::new())};static MEAS:RefCell<Option<Metrics>>=const{RefCell::new(None)};}
#[no_mangle]pub extern "C" fn production_begin(bpm:u32,steps:u32,stem:u32)->u32{
 OUTPUT.with(|v|v.borrow_mut().clear());MEAS.with(|v|*v.borrow_mut()=None);
 REQ.with(|r|{let mut r=r.borrow_mut();*r=if (40..=240).contains(&bpm)&&(1..=768).contains(&steps)&&stem<=6&&u64::from(steps)*60*u64::from(RATE)/(4*u64::from(bpm))<=MAX_FRAMES as u64 {Some(Request{bpm,steps,stem:(stem<6).then_some(stem),settings:[TrackMix::default();6],events:Vec::new()})}else{None};u32::from(r.is_some())})
}
#[no_mangle]pub extern "C" fn production_track(track:u32,gain_db:f32,pan:f32,cutoff:f32,ratio:f32,mute:u32)->u32{
 REQ.with(|r|{let mut r=r.borrow_mut();let m=TrackMix{gain_db,pan,cutoff,ratio,mute:mute==1};if let Some(req)=r.as_mut(){if track<6&&mute<=1&&m.valid(){req.settings[track as usize]=m;return 1}}*r=None;0})
}
#[no_mangle]pub extern "C" fn production_add(step:u32,duration:u32,track:u32,note:u32,velocity:u32)->u32{
 REQ.with(|r|{let mut r=r.borrow_mut();let e=Event{step,duration,track,note,velocity};if let Some(req)=r.as_mut(){if req.events.len()<8192&&validate(&[e],req.steps){req.events.push(e);return 1}}*r=None;0})
}
fn finish(range:Option<(u32,u32)>)->u32{
 OUTPUT.with(|v|v.borrow_mut().clear());MEAS.with(|v|*v.borrow_mut()=None);
 let result=REQ.with(|r|r.borrow_mut().take().and_then(|r|{
  let frames=u64::from(r.steps)*60*u64::from(RATE)/(4*u64::from(r.bpm));
  if range.is_some_and(|(start,end)|start>=end||u64::from(end)>frames){return None}
  let (bytes,m)=render(r.bpm,r.steps,&r.events,r.settings,r.stem)?;
  if let Some((start,end))=range{
   let (bytes,q)=crate::pcm_range::select_range(&bytes,start as usize,end as usize)?;
   Some((bytes,Metrics{frames:q.frames,peak:q.peak,rms:q.rms,dc:q.dc,gain:m.gain,clipped:q.clipped}))
  }else{Some((bytes,m))}
 }));
 if let Some((bytes,m))=result{MEAS.with(|v|*v.borrow_mut()=Some(m));OUTPUT.with(|v|{let mut v=v.borrow_mut();*v=bytes;v.len() as u32})}else{0}
}
#[no_mangle]pub extern "C" fn production_finish()->u32{finish(None)}
#[no_mangle]pub extern "C" fn production_finish_range(start:u32,end:u32)->u32{finish(Some((start,end)))}
#[no_mangle]pub extern "C" fn production_ptr()->*const u8{OUTPUT.with(|v|v.borrow().as_ptr())}
#[no_mangle]pub extern "C" fn production_metric(index:u32)->f32{
 MEAS.with(|v|v.borrow().map(|m|match index{0=>m.frames as f32,1=>m.peak,2=>m.rms,3=>m.dc,4=>m.gain,5=>m.clipped as f32,_=>f32::NAN}).unwrap_or(f32::NAN))
}
#[cfg(test)]mod tests{
 use super::*;
 fn sample(b:&[u8])->i32{let sign=if b[2]&128!=0{255}else{0};i32::from_le_bytes([b[0],b[1],b[2],sign])}
 #[test]fn coherent_stems(){
  let e=crate::composition::compose(42,0,true,2,2,1).unwrap();
  let mut m=[TrackMix::default();6];m[0].gain_db=12.;m[3].ratio=4.;m[5].pan=0.6;
  let (mix,metrics)=render(120,32,&e,m,None).unwrap();
  let stems=(0..6).map(|t|render(120,32,&e,m,Some(t)).unwrap()).collect::<Vec<_>>();
  assert_eq!(metrics.frames,192000);assert_eq!(metrics.clipped,0);assert!(metrics.peak<=0.891);
  assert_eq!(u32::from_le_bytes(mix[24..28].try_into().unwrap()),48000);assert_eq!(u16::from_le_bytes(mix[34..36].try_into().unwrap()),24);
  for (_,s) in &stems{assert_eq!(s.gain,metrics.gain);assert_eq!(s.clipped,0);assert!(s.peak<=0.891)}
  for i in (44..mix.len()).step_by(3){let sum=stems.iter().map(|(b,_)|sample(&b[i..i+3])).sum::<i32>();assert!((sum-sample(&mix[i..i+3])).abs()<=5);}
 }
 #[test]fn range_ffi_preserves_bytes_and_clears_failed_result(){
  let e=Event{step:0,duration:16,track:5,note:69,velocity:100};
  let (full,metrics)=render(120,16,&[e],[TrackMix::default();6],None).unwrap();
  assert_eq!(production_begin(120,16,6),1);assert_eq!(production_add(e.step,e.duration,e.track,e.note,e.velocity),1);
  assert_eq!(production_finish_range(123,456),44+333*6);
  OUTPUT.with(|v|assert_eq!(&v.borrow()[44..],&full[44+123*6..44+456*6]));
  assert_eq!(production_metric(0),333.);assert_eq!(production_metric(4),metrics.gain);
  assert_eq!(production_finish_range(123,456),0);assert!(production_metric(0).is_nan());OUTPUT.with(|v|assert!(v.borrow().is_empty()));
  assert_eq!(production_begin(120,16,6),1);assert_eq!(production_finish_range(5,5),0);assert!(production_metric(0).is_nan());
  assert_eq!(production_finish(),0);
 }
 #[test]fn invalid_settings_and_mute(){
  let mut m=[TrackMix::default();6];m[0].gain_db=f32::NAN;assert!(render(120,16,&[],m,None).is_none());
  assert_eq!(production_begin(40,768,6),0);assert_eq!(production_begin(120,16,6),1);assert_eq!(production_track(0,0.,0.,99.,1.,0),0);assert_eq!(production_finish(),0);
  let e=Event{step:0,duration:1,track:0,note:36,velocity:100};let mut m=[TrackMix::default();6];m[0].mute=true;
  let (b,s)=render(120,16,&[e],m,None).unwrap();assert_eq!(s.rms,0.);assert!(b[44..].iter().all(|v|*v==0));
 }
}
