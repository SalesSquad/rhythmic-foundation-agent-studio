//! Native preference training through Axiom's actual CPU graph and reverse-mode VJP.
//! Input: one tab-separated row of six features + normalized rating, no header.
use axiom_execution::{CpuGraph, Tensor};
use axiom_ir::{DType, Dimension, GraphBuilder, OperationKind, TensorShape, TensorType, ValueId};
use std::{collections::HashMap, error::Error, fs};
const D:usize=6;
type Row=([f32;D],f32);
const SOURCE:&str="514ab7baf9ab95c7e910c33c90512f93252d0291";
fn typ(d:&[u64])->TensorType{TensorType::new(TensorShape::new(d.iter().map(|n|Dimension::Static(*n)).collect()),DType::F32)}
fn graph(n:usize)->Result<(CpuGraph,ValueId,ValueId),Box<dyn Error>>{
 let mut b=GraphBuilder::new();
 let x=b.add_input("features",typ(&[n as u64,D as u64]))?;
 let w=b.add_input("weights",typ(&[D as u64,1]))?;
 let y=b.add_operation(OperationKind::MatMul,&[x,w],vec![typ(&[n as u64,1])],vec![])?[0];
 Ok((CpuGraph::prepare(b.build(),y)?,x,w))
}
fn inputs(rows:&[Row],x:ValueId,w:ValueId,weights:&[f32])->Result<HashMap<ValueId,Tensor>,Box<dyn Error>>{
 Ok(HashMap::from([(x,Tensor::new(vec![rows.len(),D],rows.iter().flat_map(|r|r.0).collect())?),(w,Tensor::new(vec![D,1],weights.to_vec())?)]))
}
fn loss(g:&CpuGraph,x:ValueId,w:ValueId,rows:&[Row],weights:&[f32])->Result<f64,Box<dyn Error>>{
 let p=g.evaluate(inputs(rows,x,w,weights)?)?;
 Ok(p.values().iter().zip(rows).map(|(p,r)|(f64::from(*p)-f64::from(r.1)).powi(2)).sum::<f64>()/rows.len() as f64)
}
fn parse(s:&str)->Result<Vec<Row>,Box<dyn Error>>{
 if s.len()>100_000{return Err("dataset too large".into())}
 let mut rows:Vec<Row>=Vec::new();let mut counts:Vec<u32>=Vec::new();
 for line in s.lines().filter(|l|!l.trim().is_empty()){
  let v=line.split('\t').map(str::parse::<f32>).collect::<Result<Vec<_>,_>>()?;
  if v.len()!=D+1||v[0]!=1.||v.iter().any(|x|!x.is_finite()||*x<0.||*x>1.){return Err("invalid feature or rating".into())}
  let x:[f32;D]=v[..D].try_into()?;
  if let Some(i)=rows.iter().position(|r|r.0==x){counts[i]+=1;rows[i].1+=(v[D]-rows[i].1)/counts[i] as f32}else{rows.push((x,v[D]));counts.push(1)}
  if counts.iter().sum::<u32>()>200{return Err("too many rows".into())}
 }
 if rows.len()<12{return Err("at least 12 distinct feature vectors required".into())}
 Ok(rows)
}
fn fixture()->Vec<Row>{
 (0..60).map(|i|{let a=((i*17)%61) as f32/60.;let b=((i*23+5)%61) as f32/60.;let c=((i*37+7)%61) as f32/60.;let d=((i*11+19)%61) as f32/60.;let e=((i*7+4)%61) as f32/60.;([1.,a,b,c,d,e],0.1+0.35*a+0.15*b+0.1*c+0.15*d+0.05*e)}).collect()
}
fn main()->Result<(),Box<dyn Error>>{
 let arg=std::env::args().nth(1).ok_or("dataset TSV or --fixture required")?;
 let synthetic=arg=="--fixture";
 let rows=if synthetic{fixture()}else{parse(&fs::read_to_string(arg)?)?};
 let n=rows.len()/3;
 let mut groups:[Vec<Row>;3]=std::array::from_fn(|_|Vec::new());
 for (i,r) in rows.into_iter().take(n*3).enumerate(){groups[i%3].push(r)}
 let [train,validation,test]=groups;
 let (g,x,w)=graph(n)?;
 let mean=train.iter().map(|r|r.1).sum::<f32>()/n as f32;
 let baseline=vec![mean,0.,0.,0.,0.,0.];let mut weights=baseline.clone();let mut best=weights.clone();
 let mut best_val=loss(&g,x,w,&validation,&weights)?;
 for _ in 0..500{
  let ins=inputs(&train,x,w,&weights)?;let pred=g.evaluate(ins.clone())?;
  let seed=Tensor::new(vec![n,1],pred.values().iter().zip(&train).map(|(p,r)|2.*(p-r.1)/n as f32).collect())?;
  let grad=g.vjp(ins,seed)?.input_gradients.remove(&w).ok_or("missing gradient")?;
  for (p,d) in weights.iter_mut().zip(grad.values()){*p=(*p-0.18*d).clamp(-4.,4.)}
  let val=loss(&g,x,w,&validation,&weights)?;
  if val<best_val{best_val=val;best=weights.clone()}
 }
 let base=loss(&g,x,w,&test,&baseline)?;let test_loss=loss(&g,x,w,&test,&best)?;
 if !test_loss.is_finite()||test_loss>=base||best_val>=loss(&g,x,w,&validation,&baseline)?{return Err("held-out improvement gate failed; no model exported".into())}
 println!("{{\"version\":1,\"features\":\"rhythm-density-v1\",\"backend\":\"axiom-cpu\",\"source\":\"{}\",\"fixture\":{},\"weights\":{:?},\"trainRows\":{},\"validationMse\":{},\"testMse\":{},\"baselineMse\":{}}}",SOURCE,synthetic,best,n,best_val,test_loss,base);
 Ok(())
}
