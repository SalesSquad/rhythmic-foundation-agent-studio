import Foundation
import CoreML
import CryptoKit

// Minimal, public Core ML protobuf schema encoder for a fixed 6 -> 1 inner product.
// No private APIs, no third-party converter and no dependency on model training.
func varint(_ n: UInt64) -> Data {
 var n=n, d=Data()
 while n>=128 { d.append(UInt8(n&127)|128); n >>= 7 }
 d.append(UInt8(n)); return d
}
func number(_ field: UInt64,_ value: UInt64)->Data {varint(field<<3)+varint(value)}
func bytes(_ field: UInt64,_ value: Data)->Data {varint((field<<3)|2)+varint(UInt64(value.count))+value}
func string(_ field: UInt64,_ value:String)->Data {bytes(field,Data(value.utf8))}
func floats(_ weights:[Float])->Data {
 var d=Data()
 for w in weights {var v=w.bitPattern.littleEndian;d.append(Data(bytes:&v,count:4))}
 return bytes(1,d)
}
func feature(_ name:String,_ size:UInt64)->Data{
 string(1,name)+bytes(3,bytes(5,number(1,size)+number(2,65568)))
}
func makeModel(_ weights:[Float])->Data{
 let desc=bytes(1,feature("features",6))+bytes(10,feature("score",1))
 let inner=number(1,6)+number(2,1)+bytes(20,floats(weights))
 let layer=string(1,"preference")+string(2,"features")+string(3,"score")+bytes(140,inner)
 let network=bytes(1,layer)+number(5,1)
 return number(1,4)+bytes(2,desc)+bytes(500,network)
}
func check(_ condition:Bool,_ message:String)throws{if !condition{throw NSError(domain:"RhythmicQualification",code:1,userInfo:[NSLocalizedDescriptionKey:message])}}
func probe() async throws {
 try check(CommandLine.arguments.count==2,"Model JSON path required")
 let url=URL(fileURLWithPath:CommandLine.arguments[1])
 let modelData=try Data(contentsOf:url)
 let obj=try JSONSerialization.jsonObject(with:modelData) as? [String:Any]
 guard let obj,let raw=obj["weights"] as? [Double],let fixture=obj["fixture"] as? Bool else{throw NSError(domain:"RhythmicQualification",code:2)}
 try check(raw.count==6 && raw.allSatisfy{$0.isFinite && abs($0)<=4},"Invalid weights")
 try check(obj["version"] as? Int==1 && obj["features"] as? String=="rhythm-density-v1" && obj["backend"] as? String=="axiom-cpu" && obj["source"] as? String=="514ab7baf9ab95c7e910c33c90512f93252d0291","Unsupported model identity")
 let w=raw.map(Float.init)
 let tmp=FileManager.default.temporaryDirectory.appendingPathComponent("rhythmic-coreml-"+UUID().uuidString,isDirectory:true)
 try FileManager.default.createDirectory(at:tmp,withIntermediateDirectories:false)
 defer {try? FileManager.default.removeItem(at:tmp)}
 let path=tmp.appendingPathComponent("preference.mlmodel")
 let data=makeModel(w);try data.write(to:path)
 let compiled=try await MLModel.compileModel(at:path)
 defer{try? FileManager.default.removeItem(at:compiled)}
 var routes:[String:Any]=[:]
 for (name,unit):(String,MLComputeUnits) in [("CPU_ONLY",.cpuOnly),("CPU_AND_NE",.cpuAndNeuralEngine)] {
  let config=MLModelConfiguration();config.computeUnits=unit
  let model=try MLModel(contentsOf:compiled,configuration:config)
  var maxError:Double=0;var timings:[Double]=[]
  for i in 0..<132 {
   let f:[Float]=[1]+(1...5).map{Float((i*(17+$0*6)+$0*11)%137)/136}
   let arr=try MLMultiArray(shape:[6],dataType:.float32)
   for j in 0..<6 {arr[j]=NSNumber(value:f[j])}
   let provider=try MLDictionaryFeatureProvider(dictionary:["features":arr])
   let t=DispatchTime.now().uptimeNanoseconds
   let out=try await model.prediction(from:provider)
   let dt=Double(DispatchTime.now().uptimeNanoseconds-t)/1e6
   guard let a=out.featureValue(for:"score")?.multiArrayValue else{throw NSError(domain:"RhythmicQualification",code:3)}
   try check(a.count==1,"Output shape mismatch")
   let expected=zip(f,w).map{Double($0.0)*Double($0.1)}.reduce(0,+)
   let value=a[0].doubleValue
   try check(value.isFinite,"Nonfinite prediction");maxError=max(maxError,abs(value-expected))
   if i>=4{timings.append(dt)}
  }
  try check(maxError<0.003,"Prediction parity failed")
  var plan:[[String:Any]]=[]
  do {
   let p=try await MLComputePlan.load(contentsOf:compiled,configuration:config)
   if case .neuralNetwork(let nn)=p.modelStructure {
    for l in nn.layers {if let usage=p.deviceUsage(for:l){
     plan.append(["preferred":String(describing:usage.preferred),"supported":usage.supported.map{String(describing:$0)}])
    }}
   }
  } catch {plan=[["error":String(describing:error)]]}
  timings.sort()
  routes[name]=["calls":timings.count,"maxAbsError":maxError,"medianMs":timings[timings.count/2],"p95Ms":timings[121],"plan":plan]
 }
 let report:[String:Any]=["scope":"native Core ML prediction; CPU_AND_NE permits fallback; compute plan is anticipated placement, not a physical trace","fixture":fixture,"modelSha256":SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined(),"weightsArtifactSha256":SHA256.hash(data:modelData).map{String(format:"%02x",$0)}.joined(),"routes":routes]
 let result=try JSONSerialization.data(withJSONObject:report,options:[.sortedKeys,.prettyPrinted])
 print(String(decoding:result,as:UTF8.self))
}
try await probe()
