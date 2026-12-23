// A real rain recording as an endless, seamless loop. decode(bytes) gives the sound a little longer than the loop; its end is blended into its beginning.
// Why not computed: drops made of ringing tones sound like water in a drain, and rain that falls on sand has no tone at all.
const BLEND = .6;
export async function rainLoop(C, bytes) {
  const src = await C.decodeAudioData(bytes.slice().buffer), sr = src.sampleRate, x = Math.round(sr * BLEND), n = src.length - x, out = C.createBuffer(src.numberOfChannels, n, sr);
  for (let c = 0; c < src.numberOfChannels; c++) { const a = src.getChannelData(c), b = out.getChannelData(c); b.set(a.subarray(0, n)); for (let i = 0; i < x; i++) b[i] = a[i] * Math.sqrt(i / x) + a[n + i] * Math.sqrt(1 - i / x); }
  return out;
}
