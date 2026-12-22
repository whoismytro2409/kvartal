/* КВАРТАЛ — original synthesized UI earcons. No audio downloads, no autoplay. */
(function () {
  'use strict';
  const storageKey = 'KV_SOUND_MUTED';
  let muted = false;
  try { muted = localStorage.getItem(storageKey) === '1'; } catch (_) {}
  let audio = null, master = null, unlocked = false, resumePromise = null;
  let active = 0, pending = null;
  const last = Object.create(null);
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);
  function init() {
    if (audio) return true;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return false;
      audio = new Audio();
      master = audio.createGain();
      master.gain.value = muted ? 0 : .32;
      const compressor = audio.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = .006;
      compressor.release.value = .20;
      master.connect(compressor);
      compressor.connect(audio.destination);
      return true;
    } catch (_) {
      audio = null;
      master = null;
      return false;
    }
  }
  function unlock() {
    if (!init()) return Promise.resolve(false);
    unlocked = true;
    if (audio.state === 'running') return Promise.resolve(true);
    if (!resumePromise) {
      try {
        resumePromise = Promise.resolve(audio.resume())
          .then(() => {
            resumePromise = null;
            if (pending && audio.state === 'running' && !muted) {
              const name = pending;
              pending = null;
              play(name);
            }
            return audio.state === 'running';
          })
          .catch(() => { resumePromise = null; pending = null; return false; });
      } catch (_) {
        resumePromise = null;
        return Promise.resolve(false);
      }
    }
    return resumePromise;
  }
  // All levels set conservatively; the compressor and master enforce aggregate volume.
  function tone(note, seconds, delay, volume, shape, glideTo) {
    if (!audio || active >= 12) return;
    const start = audio.currentTime + .025 + delay;
    const end = start + seconds;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = shape || 'sine';
    oscillator.frequency.setValueAtTime(midi(note), start);
    if (glideTo != null) oscillator.frequency.exponentialRampToValueAtTime(midi(glideTo), end);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002, volume), start + Math.min(.018, seconds * .20));
    gain.gain.exponentialRampToValueAtTime(.0001, end);
    oscillator.connect(gain);
    gain.connect(master);
    active++;
    oscillator.onended = () => {
      active = Math.max(0, active - 1);
      try { oscillator.disconnect(); gain.disconnect(); } catch (_) {}
    };
    oscillator.start(start);
    oscillator.stop(end + .015);
  }
  const cues = {
    tap: () => tone(76, .064, 0, .037, 'sine'),
    place: () => {
      tone(60, .125, 0, .083, 'triangle');
      tone(67, .155, .055, .063, 'sine');
      tone(72, .105, .10, .036, 'sine');
    },
    undo: () => {
      tone(69, .093, 0, .060, 'triangle');
      tone(64, .130, .072, .046, 'sine');
    },
    success: () => {
      // The crossing resolves into a warm C-major-sixth voicing.
      tone(60, .30, 0, .045, 'triangle');
      tone(64, .26, .075, .046, 'sine');
      tone(67, .27, .15, .056, 'sine');
      tone(69, .38, .225, .05, 'sine');
      tone(72, .44, .30, .052, 'sine');
    },
    fail: () => {
      // Soft descending notes rather than a startling buzzer.
      tone(57, .16, 0, .064, 'sine', 55);
      tone(52, .23, .11, .045, 'triangle');
    },
    level: () => {
      tone(55, .19, 0, .048, 'triangle');
      tone(62, .22, .09, .046, 'sine');
      tone(67, .28, .18, .05, 'triangle');
      tone(74, .28, .27, .030, 'sine');
    },
    scan: () => {
      tone(64, .09, 0, .032, 'sine', 67);
      tone(67, .09, .10, .034, 'sine', 69);
      tone(69, .15, .20, .035, 'sine', 72);
    }
  };
  function play(name) {
    if (!Object.prototype.hasOwnProperty.call(cues, name) || muted || !unlocked || !audio) return false;
    if (audio.state !== 'running') {
      // Only a user-initiated unlock may resume the context.
      if (resumePromise) pending = name;
      return false;
    }
    const now = audio.currentTime;
    const gap = name === 'tap' ? .085 : ['success','fail','level','scan'].includes(name) ? .40 : .13;
    if (last[name] != null && now - last[name] < gap) return false;
    last[name] = now;
    try { cues[name](); return true; } catch (_) { return false; }
  }
  function mute(value) {
    muted = Boolean(value);
    if (muted) pending = null;
    try { localStorage.setItem(storageKey, muted ? '1' : '0'); } catch (_) {}
    if (master && audio) {
      try {
        master.gain.cancelScheduledValues(audio.currentTime);
        master.gain.setTargetAtTime(muted ? 0 : .32, audio.currentTime, .018);
      } catch (_) { try { master.gain.value = muted ? 0 : .32; } catch (_) {} }
    }
    return muted;
  }
  // A backgrounded Safari may suspend audio; UI invokes unlock on subsequent user gestures.
  window.KVSound = Object.freeze({unlock, play, mute, isMuted: () => muted});
})();
