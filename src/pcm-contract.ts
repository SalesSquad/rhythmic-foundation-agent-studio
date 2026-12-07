// Canonical V4 Rust production PCM contract. No generic WAV parser or mastering claim.
export const MAX_PRODUCTION_FRAMES = 48_000 * 120
export const MAX_PRODUCTION_BYTES = 44 + MAX_PRODUCTION_FRAMES * 6
export function validateProductionBuffer(ptr: number, size: number, memoryBytes: number): void {
 if (![ptr,size,memoryBytes].every(Number.isSafeInteger) || ptr < 0 || size < 50 || size > MAX_PRODUCTION_BYTES || (size-44)%6 !== 0 || memoryBytes < size || ptr > memoryBytes-size) throw Error('Invalid production buffer')
}
export function validateProductionPcm(bytes: Uint8Array, metrics: readonly number[]): void {
 validateProductionBuffer(0,bytes.byteLength,bytes.byteLength)
 const v = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const tag = (offset: number, s: string) => [...s].every((c,i)=>v.getUint8(offset+i)===c.charCodeAt(0))
 if (!tag(0,'RIFF') || v.getUint32(4,true)!==bytes.byteLength-8 || !tag(8,'WAVE') || !tag(12,'fmt ') || v.getUint32(16,true)!==16 || v.getUint16(20,true)!==1 || v.getUint16(22,true)!==2 || v.getUint32(24,true)!==48000 || v.getUint32(28,true)!==288000 || v.getUint16(32,true)!==6 || v.getUint16(34,true)!==24 || !tag(36,'data') || v.getUint32(40,true)!==bytes.byteLength-44) throw Error('Invalid production WAV header')
 const [frames,peak,rms,dc,gain,clipped] = metrics
 if (metrics.length!==6 || !metrics.every(Number.isFinite) || !Number.isSafeInteger(frames) || frames!==(bytes.byteLength-44)/6 || peak<0 || peak>0.891 || rms<0 || rms>peak+1e-6 || Math.abs(dc)>rms+1e-6 || gain<=0 || gain>1 || clipped!==0) throw Error('Invalid production metrics')
}
