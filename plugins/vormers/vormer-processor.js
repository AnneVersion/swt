/* Vormers: het deel dat niet met gewone Web Audio-knopen kan.
   Een ringbuffer van vier seconden per kanaal; daaruit lezen we
   - gewoon (snelheid 1),
   - vertraagd (snelheid < 1: halve tijd, bandstop),
   - of in een lus (stotter: een stukje blijft herhalen zolang de curve hoog staat),
   en daarna de kraak: minder bits en minder samples per seconde.
   Alle parameters zijn a-rate, zodat setValueCurveAtTime ze per sample stuurt. */
class VormerProcessor extends AudioWorkletProcessor {
    static get parameterDescriptors() {
        return [
            { name: 'snelheid', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'a-rate' },
            { name: 'stotter', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'a-rate' },
            { name: 'stuk', defaultValue: 0.125, minValue: 0.005, maxValue: 2, automationRate: 'k-rate' },
            { name: 'bits', defaultValue: 16, minValue: 1, maxValue: 16, automationRate: 'a-rate' },
            { name: 'houd', defaultValue: 1, minValue: 1, maxValue: 64, automationRate: 'a-rate' }
        ];
    }
    constructor() {
        super();
        this.n = Math.ceil(sampleRate * 4);
        this.buf = [new Float32Array(this.n), new Float32Array(this.n)];
        this.schrijf = 0; this.lees = 0; this.inLus = false; this.lusStart = 0; this.lusPos = 0;
        this.houdTeller = 0; this.houdWaarde = [0, 0];
    }
    process(inputs, outputs, p) {
        const inp = inputs[0], out = outputs[0]; if (!out || !out.length) return true;
        const kan = Math.min(2, out.length), frames = out[0].length, n = this.n;
        const sn = p.snelheid, st = p.stotter, bits = p.bits, houd = p.houd, stuk = Math.max(16, Math.floor(p.stuk[0] * sampleRate));
        for (let i = 0; i < frames; i++) {
            for (let c = 0; c < kan; c++) { const src = inp && inp[c] ? inp[c] : (inp && inp[0] ? inp[0] : null); this.buf[c][this.schrijf] = src ? src[i] : 0; }
            const snel = sn.length > 1 ? sn[i] : sn[0], stot = (st.length > 1 ? st[i] : st[0]) > 0.5;
            let pos;
            if (stot) {
                if (!this.inLus) { this.inLus = true; this.lusStart = (this.schrijf - stuk + n) % n; this.lusPos = 0; }
                pos = (this.lusStart + this.lusPos) % n; this.lusPos = (this.lusPos + 1) % stuk;
            } else {
                this.inLus = false;
                if (snel >= 0.999) { this.lees = this.schrijf; pos = this.lees; }
                else { this.lees = (this.lees + snel) % n; pos = this.lees; }
            }
            const i0 = Math.floor(pos), i1 = (i0 + 1) % n, fr = pos - i0;
            const b = bits.length > 1 ? bits[i] : bits[0], h = houd.length > 1 ? houd[i] : houd[0];
            const q = Math.pow(2, Math.max(1, b) - 1), hStap = Math.max(1, Math.round(h));
            for (let c = 0; c < kan; c++) {
                let x = this.buf[c][i0] * (1 - fr) + this.buf[c][i1] * fr;
                if (b < 15.9) x = Math.round(x * q) / q;
                if (hStap > 1) { if (c === 0 && this.houdTeller === 0) { this.houdWaarde[0] = x; } else if (c === 0) x = this.houdWaarde[0]; if (c === 1) { if (this.houdTeller === 0) this.houdWaarde[1] = x; else x = this.houdWaarde[1]; } }
                out[c][i] = x;
            }
            if (hStap > 1) this.houdTeller = (this.houdTeller + 1) % hStap; else this.houdTeller = 0;
            this.schrijf = (this.schrijf + 1) % n;
        }
        for (let c = kan; c < out.length; c++) out[c].set(out[0]);
        return true;
    }
}
registerProcessor('vormer-processor', VormerProcessor);
