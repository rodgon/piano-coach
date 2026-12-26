/**
 * AudioWorkletProcessor that downsamples native iPadOS/desktop audio
 * (typically 48 kHz or 44.1 kHz) to 22,050 Hz mono using a lightweight
 * box-filter anti-aliasing accumulator and emits overlapping hop chunks
 * to the main thread for spectral piano pitch verification.
 */
class PitchCaptureProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const targetRate = (options.processorOptions && options.processorOptions.targetSampleRate) || 22050;
    const hopSize = (options.processorOptions && options.processorOptions.hopSize) || 512;
    this.ratio = sampleRate / targetRate;
    this.hopSize = hopSize;
    this.buffer = new Float32Array(hopSize);
    this.writeIndex = 0;
    this.phase = 0;
    this.sum = 0;
    this.count = 0;
    this.active = true;

    this.port.onmessage = (event) => {
      if (event.data && event.data.type === 'STOP') {
        this.active = false;
      } else if (event.data && event.data.type === 'START') {
        this.active = true;
      }
    };
  }

  process(inputs) {
    if (!this.active) return true;
    const input = inputs[0];
    if (!input || input.length === 0) return true;

    const channel0 = input[0];
    if (!channel0 || channel0.length === 0) return true;

    // Average multiple channels if stereo mic input arrives
    const hasSecond = input.length > 1 && input[1] && input[1].length === channel0.length;

    for (let i = 0; i < channel0.length; i++) {
      const s = hasSecond ? 0.5 * (channel0[i] + input[1][i]) : channel0[i];
      this.sum += s;
      this.count += 1;
      this.phase += 1;

      if (this.phase >= this.ratio) {
        this.phase -= this.ratio;
        const avg = this.sum / this.count;
        this.sum = 0;
        this.count = 0;

        this.buffer[this.writeIndex++] = avg;
        if (this.writeIndex >= this.hopSize) {
          const out = new Float32Array(this.buffer);
          this.port.postMessage({ type: 'SAMPLES', samples: out }, [out.buffer]);
          this.writeIndex = 0;
        }
      }
    }

    return true;
  }
}

registerProcessor('pitch-capture', PitchCaptureProcessor);
