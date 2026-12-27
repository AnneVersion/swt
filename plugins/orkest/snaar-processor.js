/* Snaar: een geplukte snaar (Karplus-Strong) als AudioWorklet.
   Een ringbuffer ter lengte van één trilling, gevuld met een ruisstoot (de pluk); elke ronde wordt
   het signaal een beetje zachter (verval) en doffer (demping, een gemiddelde van twee buren).
   In een gewone DelayNode kan dat niet voor hoge tonen: een terugkoppellus is daar minstens 128
   samples lang. Hier kan de lus zo kort zijn als nodig. */
class SnaarProcessor extends AudioWorkletProcessor {
    static get parameterDescriptors() {
        return [
            { name: 'freq', defaultValue: 220, minValue: 20, maxValue: 5000, automationRate: 'k-rate' },
            { name: 'verval', defaultValue: 0.996, minValue: 0.5, maxValue: 0.99999, automationRate: 'k-rate' },
            { name: 'demping', defaultValue: 0.5, minValue: 0, maxValue: 1, automationRate: 'k-rate' }
        ];
    }
    constructor() {
        super();
        this.buf = new Float32Array(8192); this.pos = 0; this.len = 200; this.actief = false; this.stil = 0;
        this.port.onmessage = e => {
            const m = e.data;
            if (m.pluk) {
                this.len = Math.max(2, Math.min(8191, Math.round(sampleRate / m.freq)));
                let last = 0; const kleur = Math.max(0.02, Math.min(1, m.kleur || 0.5));
                for (let i = 0; i < this.len; i++) { const r = Math.random() * 2 - 1; last += (r - last) * kleur; this.buf[i] = last * (m.sterkte || 0.8); }
                this.pos = 0; this.actief = true; this.stil = 0;
            }
            if (m.stop) this.actief = false;
        };
    }
    process(inputs, outputs, p) {
        const out = outputs[0]; if (!out || !out.length) return true;
        const o = out[0];
        if (!this.actief) { o.fill(0); for (let c = 1; c < out.length; c++) out[c].set(o); return true; }
        const len = this.len, verval = p.verval[0], demp = p.demping[0] * 0.5;
        const wil = Math.max(2, Math.min(8191, Math.round(sampleRate / p.freq[0])));
        if (wil !== len) { this.len = wil; if (this.pos >= wil) this.pos = 0; }
        let energie = 0;
        for (let i = 0; i < o.length; i++) {
            const a = this.buf[this.pos], b = this.buf[(this.pos + 1) % this.len];
            const y = verval * ((1 - demp) * a + demp * (a + b) * 0.5);
            this.buf[this.pos] = y; o[i] = a; energie += a * a;
            this.pos = (this.pos + 1) % this.len;
        }
        for (let c = 1; c < out.length; c++) out[c].set(o);
        if (energie < 1e-9) { if (++this.stil > 200) this.actief = false; } else this.stil = 0;
        return true;
    }
}
registerProcessor('snaar-processor', SnaarProcessor);
