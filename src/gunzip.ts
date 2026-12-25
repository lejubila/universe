/** Unpacks a gzip file. Safari before 16.4 cannot do it by itself: there a small library is fetched first. */
export async function gunzip(r: Response): Promise<ArrayBuffer> {
  if (typeof DecompressionStream === 'function' && r.body) return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const [{ gunzipSync }, b] = await Promise.all([import('three/addons/libs/fflate.module.js'), r.arrayBuffer()]), o = gunzipSync(new Uint8Array(b)) as Uint8Array
  return o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength) as ArrayBuffer
}
