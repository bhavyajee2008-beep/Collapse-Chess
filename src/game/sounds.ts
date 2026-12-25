// Synthesized Web Audio sound effects tailored for Collapse Chess (no external assets)

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export type SoundKind =
  | 'move'
  | 'capture'
  | 'check'
  | 'promote'
  | 'collapse'
  | 'warning'
  | 'gameStart'
  | 'gameOver'
  | 'lowTime';

export function playSound(kind: SoundKind, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  switch (kind) {
    case 'move': {
      // Crisp wooden piece knock
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240 + Math.random() * 24, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.065);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.085);
      break;
    }

    case 'capture': {
      // Sharper double-snap capture
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.09);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1200, now);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
      break;
    }

    case 'check': {
      // Alert rising dyad
      const notes = [520, 740];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.055);
        gain.gain.setValueAtTime(0.14, now + idx * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.055);
        osc.stop(now + idx * 0.055 + 0.18);
      });
      break;
    }

    case 'promote': {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.05);
        gain.gain.setValueAtTime(0.12, now + idx * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.05);
        osc.stop(now + idx * 0.05 + 0.24);
      });
      break;
    }

    case 'collapse': {
      // 1) Crisp staggered brittle chalk fracture snaps (0 - 380ms)
      const crackTimes = [0, 0.07, 0.14, 0.21, 0.3, 0.39];
      crackTimes.forEach((offset, idx) => {
        const snapLen = Math.floor(ctx.sampleRate * 0.045);
        const snapBuf = ctx.createBuffer(1, snapLen, ctx.sampleRate);
        const data = snapBuf.getChannelData(0);
        for (let i = 0; i < snapLen; i++) {
          const env = Math.exp(-i / (snapLen * 0.22));
          data[i] = (Math.random() * 2 - 1) * env;
        }
        const src = ctx.createBufferSource();
        src.buffer = snapBuf;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1900 + idx * 240 + Math.random() * 320, now + offset);
        bp.Q.setValueAtTime(2.6, now + offset);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.22 - idx * 0.016, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);

        src.connect(bp);
        bp.connect(g);
        g.connect(ctx.destination);
        src.start(now + offset);
      });

      // 2) Powdery chalk crumble & falling debris cascade
      const crumbleLen = Math.floor(ctx.sampleRate * 1.45);
      const crumbleBuf = ctx.createBuffer(1, crumbleLen, ctx.sampleRate);
      const crumbleOut = crumbleBuf.getChannelData(0);
      for (let i = 0; i < crumbleLen; i++) {
        crumbleOut[i] = Math.random() * 2 - 1;
      }
      const crumble = ctx.createBufferSource();
      crumble.buffer = crumbleBuf;

      const crumbleFilter = ctx.createBiquadFilter();
      crumbleFilter.type = 'bandpass';
      crumbleFilter.frequency.setValueAtTime(1150, now + 0.18);
      crumbleFilter.frequency.exponentialRampToValueAtTime(260, now + 1.55);
      crumbleFilter.Q.setValueAtTime(0.85, now + 0.18);

      const crumbleGain = ctx.createGain();
      crumbleGain.gain.setValueAtTime(0.001, now);
      crumbleGain.gain.linearRampToValueAtTime(0.18, now + 0.25);
      crumbleGain.gain.exponentialRampToValueAtTime(0.001, now + 1.58);

      crumble.connect(crumbleFilter);
      crumbleFilter.connect(crumbleGain);
      crumbleGain.connect(ctx.destination);
      crumble.start(now);

      // 3) Soft hollow ceramic clink & gentle slate settle thud as 6x6 rises
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(135, now + 0.08);
      sub.frequency.exponentialRampToValueAtTime(48, now + 1.15);
      subGain.gain.setValueAtTime(0.14, now + 0.08);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(now + 0.08);
      sub.stop(now + 1.25);

      const settle = ctx.createOscillator();
      const settleGain = ctx.createGain();
      settle.type = 'sine';
      settle.frequency.setValueAtTime(110, now + 1.58);
      settle.frequency.exponentialRampToValueAtTime(52, now + 1.9);
      settleGain.gain.setValueAtTime(0.001, now + 1.56);
      settleGain.gain.linearRampToValueAtTime(0.12, now + 1.6);
      settleGain.gain.exponentialRampToValueAtTime(0.001, now + 1.95);
      settle.connect(settleGain);
      settleGain.connect(ctx.destination);
      settle.start(now + 1.56);
      settle.stop(now + 1.98);
      break;
    }

    case 'warning': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(310, now);
      osc.frequency.linearRampToValueAtTime(270, now + 0.14);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
      break;
    }

    case 'gameStart': {
      [392, 523.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.15, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.27);
      });
      break;
    }

    case 'gameOver': {
      [523.25, 440, 392].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.11);
        gain.gain.setValueAtTime(0.14, now + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.11);
        osc.stop(now + idx * 0.11 + 0.36);
      });
      break;
    }

    case 'lowTime': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
      break;
    }
  }
}
