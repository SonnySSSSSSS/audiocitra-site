// AudioWorklet processor for the try-it players (Akasa, Lahari). tryit.js appends it to the engine's Emscripten glue with
// ENGINE_MODULE set to that glue's factory and loads both as one Blob module. The C API is the same under each prefix (akasa_, lahari_). The wasm bytes arrive in processorOptions; nothing is fetched in here.
class EngineProcessor extends AudioWorkletProcessor {
  constructor(opts) {
    super();
    this.ready = false;
    const bytes = opts.processorOptions.wasm, P = opts.processorOptions.prefix;                    // this glue has no wasmBinary path, so instantiate it here
    const self = this;
    ENGINE_MODULE({ instantiateWasm(info, done) { WebAssembly.instantiate(bytes, info).then(r => { self.mem = Object.values(r.instance.exports).find(x => x instanceof WebAssembly.Memory); done(r.instance); }); return {}; } }).then(M => {
      this.M = M;
      this.h = M[`_${P}_create`](sampleRate);
      if (!M[`_${P}_check_table`](this.h)) { this.port.postMessage({ error: "table" }); return; }
      this.pL = M._malloc(128 * 4); this.pR = M._malloc(128 * 4);
      this.load = M[`_${P}_load_preset`]; this.mix = M[`_${P}_set_mix`]; this.proc = M[`_${P}_process`];
      this.ready = true;
      this.port.postMessage({ ready: true });
    }, e => this.port.postMessage({ error: String(e) }));
    this.port.onmessage = e => {
      const d = e.data; if (!this.ready) return;
      if ("preset" in d) this.load(this.h, d.preset);   // Akasa rebuilds (the tail restarts, as in the plug-in); Lahari also applies the preset's own Mix
      if ("mix" in d) this.mix(this.h, d.mix);
      if ("gain" in d) this.gainTo = d.gain;            // the loudness match (tryit.js): wet only, glided so a change never clicks
    };
    this.gain = 1; this.gainTo = 1;
  }
  process(inputs, outputs) {
    const out = outputs[0]; if (!out || !out.length) return true;
    const n = out[0].length;
    if (!this.ready || n > 128) { for (const c of out) c.fill(0); return true; }
    const inp = inputs[0];
    // a view on the wasm memory itself, renewed when a preset load grows it (the glue's HEAPF32 can go stale here)
    const heapNow = () => (this.heap && this.heap.buffer === this.mem.buffer) ? this.heap : (this.heap = new Float32Array(this.mem.buffer));
    let heap = heapNow(), l = this.pL >> 2, r = this.pR >> 2;
    if (inp && inp.length) { heap.set(inp[0], l); heap.set(inp[1] || inp[0], r); }
    else { heap.fill(0, l, l + n); heap.fill(0, r, r + n); }
    this.proc(this.h, this.pL, this.pR, n);
    heap = heapNow();                                             // memory may have grown
    const oL = out[0], oR = out[1] || out[0];
    let g = this.gain; const gt = this.gainTo, glide = 1 - Math.exp(-1 / (0.05 * sampleRate));
    for (let k = 0; k < n; k++) {                                // hard ceiling at -1 dBFS: nothing louder ever leaves the page
      g += (gt - g) * glide;
      const a = heap[l + k] * g, b = heap[r + k] * g;
      oL[k] = a > 0.891 ? 0.891 : a < -0.891 ? -0.891 : a;
      oR[k] = b > 0.891 ? 0.891 : b < -0.891 ? -0.891 : b;
    }
    this.gain = g;
    return true;
  }
}
registerProcessor("engine", EngineProcessor);
