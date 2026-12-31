/**
 * Battle World — Realistic Procedural World War Web Audio Engine
 * Authentic layered weapon & battlefield sound synthesis:
 *  - Machine Gun (경량차량): rapid sharp metallic crack + casing ping
 *  - Autocannon (장갑차): heavy mechanical thump-thump breech kick
 *  - Tank Cannon (전차): massive sub-bass boom + shockwave crack + metallic ring
 *  - MLRS Rocket Salvo (다연장로켓): screaming rocket ignition whoosh + multi-blast artillery detonation
 *  - Resupply/Charge ticks, bolt-lock Ready chime, radio vehicle-switch squelch,
 *    armor ricochet, fiery vehicle destruction, air-raid showdown siren, military brass fanfare!
 */
window.BattleAudio = (() => {
  const SOUND_KEY = 'battle_world_sound_enabled_v1';
  let ctx = null;
  let enabled = true;
  try {
    const saved = localStorage.getItem(SOUND_KEY);
    if (saved === '0' || saved === 'false') enabled = false;
  } catch {}
  let lastAiFireMs = 0;
  let lastObsHitMs = 0;
  let lastNearMissMs = 0;

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) {
        ctx.suspend().catch(() => {});
      } else if (enabled && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    });
  }

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function init() {
    ensureCtx();
  }

  function isEnabled() {
    return enabled;
  }

  function toggle() {
    enabled = !enabled;
    try { localStorage.setItem(SOUND_KEY, enabled ? '1' : '0'); } catch {}
    if (!enabled && ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    } else if (enabled && ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return enabled;
  }

  function playTone(freq, duration, type = 'sine', gainVal = 0.14, endFreq = null, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(22, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  function playNoise(duration, filterFreq = 1200, gainVal = 0.14, delay = 0, endFilterFreq = null, q = 1.0, filterType = 'bandpass') {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const sampleCount = Math.max(256, Math.floor(c.sampleRate * duration));
    const buf = c.createBuffer(1, sampleCount, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    src.buffer = buf;

    const filter = c.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    if (endFilterFreq !== null) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFilterFreq), now + duration);
    }
    filter.Q.setValueAtTime(q, now);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(now);
    src.stop(now + duration + 0.025);
  }

  return {
    init,
    isEnabled,
    toggle,
    click() {
      playTone(540, 0.055, 'triangle', 0.085, 780);
    },
    selectUnit() {
      // Tactical walkie-talkie squelch + lock confirmation beep!
      playNoise(0.055, 2800, 0.06, 0, 1800, 2.2);
      playTone(720, 0.06, 'square', 0.06, 980, 0.02);
      playTone(1080, 0.085, 'triangle', 0.09, 1240, 0.07);
    },
    matchReady() {
      // Military bugle attention call
      playTone(392, 0.14, 'sawtooth', 0.075);
      playTone(523.25, 0.18, 'sawtooth', 0.08, null, 0.14);
    },
    matchStart() {
      // Dramatic artillery start horn + distant thunder
      playTone(523.25, 0.14, 'sawtooth', 0.09, 659.25);
      playTone(783.99, 0.28, 'sawtooth', 0.095, 783.99, 0.11);
      playNoise(0.24, 340, 0.14, 0, 110, 0.7, 'lowpass');
    },
    chargeTick(progress = 0.5) {
      // Mechanical ammo belt / hydraulic breech reload click rising in pitch
      const p = Math.max(0, Math.min(1, progress));
      playNoise(0.04, 2100 + p * 1100, 0.055, 0, 1200, 2.2);
      playTone(220 + p * 180, 0.045, 'sawtooth', 0.04, 170 + p * 120);
    },
    weaponReady() {
      // Crisp metallic bolt-action CHK-CLACK + radar ready ping!
      playNoise(0.05, 3200, 0.09, 0, 1400, 2.4);
      playTone(340, 0.05, 'square', 0.07, 520, 0.03);
      playNoise(0.055, 2400, 0.08, 0.065, 1100, 1.8);
      playTone(987.77, 0.13, 'triangle', 0.11, 1318.5, 0.09);
    },

    // ==================== 4 AUTHENTIC WEAPON SOUNDS ====================
    fireWeapon(unitType, isPlayer = true) {
      const now = Date.now();
      if (!isPlayer) {
        if (now - lastAiFireMs < 65) return;
        lastAiFireMs = now;
      }
      const vol = isPlayer ? 1.0 : 0.48;

      if (unitType === 'light') {
        // Machine Gun: crisp sharp ballistic crack + metallic snap!
        playNoise(0.075, 2400, 0.19 * vol, 0, 620, 0.9, 'bandpass');
        playTone(310, 0.055, 'sawtooth', 0.11 * vol, 85);
        playTone(1850, 0.035, 'triangle', 0.035 * vol, 1200, 0.02); // brass ping
      } else if (unitType === 'apc') {
        // Autocannon: heavy rhythmic mechanical THUMP + muzzle bark!
        playNoise(0.13, 1250, 0.22 * vol, 0, 290, 0.85, 'bandpass');
        playTone(175, 0.12, 'sawtooth', 0.16 * vol, 52);
        playTone(460, 0.06, 'square', 0.06 * vol, 140);
      } else if (unitType === 'tank') {
        // Main Battle Tank Cannon: massive deep chest-thumping BOOM + shockwave!
        playNoise(0.36, 480, 0.30 * vol, 0, 95, 0.7, 'lowpass');
        playNoise(0.12, 2200, 0.18 * vol, 0, 480, 0.9, 'bandpass');
        playTone(125, 0.28, 'sine', 0.24 * vol, 30);
        playTone(210, 0.14, 'sawtooth', 0.12 * vol, 42);
      } else {
        // MLRS Rocket Ignition: roaring jet-rocket whoosh-screech!
        playNoise(0.28, 1800, 0.16 * vol, 0, 4200, 1.4, 'bandpass');
        playNoise(0.26, 650, 0.14 * vol, 0.02, 260, 0.8, 'lowpass');
        playTone(320, 0.24, 'sawtooth', 0.075 * vol, 920);
      }
    },

    mlrsImpact(isPlayerOwner = true) {
      // Catastrophic MLRS multi-rocket artillery blast wave!
      const vol = isPlayerOwner ? 1.0 : 0.65;
      playNoise(0.52, 420, 0.32 * vol, 0, 75, 0.65, 'lowpass');
      playNoise(0.26, 1500, 0.20 * vol, 0.02, 240, 0.9, 'bandpass');
      playTone(105, 0.42, 'sine', 0.26 * vol, 26);
      playNoise(0.34, 600, 0.22 * vol, 0.09, 110, 0.75, 'lowpass');
      playTone(88, 0.32, 'triangle', 0.18 * vol, 28, 0.09);
    },

    nearMiss() {
      const now = Date.now();
      if (now - lastNearMissMs < 360) return;
      lastNearMissMs = now;
      // Supersonic bullet/shell whizz!
      playNoise(0.11, 3800, 0.08, 0, 1100, 2.5);
      playTone(1250, 0.09, 'sine', 0.045, 440);
    },

    hitObstacle() {
      const now = Date.now();
      if (now - lastObsHitMs < 65) return;
      lastObsHitMs = now;
      // Concrete/sandbag heavy impact thud + debris
      playNoise(0.15, 760, 0.15, 0, 240, 0.85);
      playTone(145, 0.11, 'triangle', 0.13, 55);
    },

    hitArmor(isEnemyHit = true) {
      // Metallic armor hit clang (survived damage!)
      playNoise(0.11, 2200, 0.14, 0, 620, 1.8);
      playTone(isEnemyHit ? 780 : 420, 0.09, 'square', 0.09, isEnemyHit ? 380 : 210);
      playTone(1420, 0.12, 'triangle', 0.07, 680, 0.015);
    },

    destroyVehicle(isEnemyKo = true, isControlledHit = false) {
      // Fiery armored vehicle detonation!
      playNoise(0.42, 520, 0.26, 0, 88, 0.7, 'lowpass');
      playNoise(0.24, 1800, 0.16, 0.02, 340, 1.0, 'bandpass');
      playTone(118, 0.32, 'sine', 0.22, 28);
      if (isControlledHit) {
        playTone(240, 0.28, 'sawtooth', 0.13, 68, 0.03);
      } else if (isEnemyKo) {
        // Satisfying tactical kill confirmation chime over explosion!
        playTone(660, 0.10, 'triangle', 0.10, 990, 0.07);
        playTone(1046.5, 0.16, 'sine', 0.09, 1318, 0.13);
      }
    },

    obstaclesClear() {
      // Air-raid showdown siren + demolition artillery blast!
      playNoise(0.45, 580, 0.24, 0, 90, 0.7, 'lowpass');
      playTone(110, 0.36, 'sawtooth', 0.16, 36);
      playTone(460, 0.32, 'sawtooth', 0.10, 820, 0.06);
      playTone(820, 0.34, 'sawtooth', 0.10, 520, 0.38);
    },

    itemSpawn() {
      // Supply air-drop whistle + radar beacon ping
      playTone(980, 0.18, 'sine', 0.08, 520);
      playTone(1174.66, 0.12, 'triangle', 0.09, 1567.98, 0.12);
    },

    itemPickup(isInvincible = true) {
      if (isInvincible) {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          playTone(f, 0.16, 'triangle', 0.12, null, idx * 0.06);
        });
      } else {
        [440, 587.33, 880, 1174.66].forEach((f, idx) => {
          playTone(f, 0.13, 'sawtooth', 0.08, f * 1.15, idx * 0.055);
        });
      }
    },

    shieldBlock() {
      // Heavy reactive-armor metallic deflect ping!
      playTone(1180, 0.09, 'sine', 0.12, 1820);
      playTone(1820, 0.13, 'triangle', 0.09, 1280, 0.025);
    },

    tensionBeat(urgent = false) {
      playTone(urgent ? 90 : 72, 0.12, 'sine', urgent ? 0.12 : 0.08, 44);
      if (urgent) {
        playTone(860, 0.055, 'square', 0.065, 640, 0.02);
      }
    },

    roomJoin() {
      playTone(523.25, 0.1, 'triangle', 0.11);
      playTone(659.25, 0.12, 'triangle', 0.11, null, 0.08);
      playTone(783.99, 0.16, 'triangle', 0.12, null, 0.16);
    },

    tick(urgent = false) {
      playTone(urgent ? 940 : 660, 0.06, 'sine', urgent ? 0.11 : 0.07);
    },

    win() {
      // Triumphant military brass victory fanfare
      const notes = [392, 523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        playTone(n, idx === 4 ? 0.42 : 0.18, 'triangle', 0.14, null, idx * 0.1);
        playTone(n * 0.5, idx === 4 ? 0.42 : 0.18, 'sawtooth', 0.05, null, idx * 0.1);
      });
    },

    grandChampion() {
      const seq = [
        [392, 0.00, 0.16], [523.25, 0.10, 0.16], [659.25, 0.20, 0.16],
        [783.99, 0.32, 0.30], [659.25, 0.54, 0.15], [783.99, 0.68, 0.20],
        [1046.5, 0.86, 0.60], [783.99, 0.86, 0.60], [523.25, 0.86, 0.60]
      ];
      seq.forEach(([f, d, dur]) => {
        playTone(f, dur, 'triangle', 0.13, null, d);
        playTone(f * 0.5, dur, 'sawtooth', 0.045, null, d);
      });
    },

    lose() {
      // Solemn military retreat bugle
      const notes = [440, 392, 349.23, 293.66];
      notes.forEach((n, idx) => {
        playTone(n, 0.24, 'sine', 0.12, null, idx * 0.12);
      });
    },

    draw() {
      playTone(440, 0.16, 'triangle', 0.11);
      playTone(440, 0.22, 'triangle', 0.11, null, 0.18);
    },

    // ==================== NEW FRONTLINE COMMAND SFX ====================
    deployUnit() {
      // Heavy armored ramp drop + radio confirm chime
      playNoise(0.11, 900, 0.12, 0, 260, 0.9, 'lowpass');
      playTone(320, 0.08, 'sawtooth', 0.07, 480, 0.02);
      playTone(740, 0.12, 'triangle', 0.10, 980, 0.07);
    },

    flagCapture(isAlly = true) {
      if (isAlly) {
        [523.25, 659.25, 783.99].forEach((f, idx) => {
          playTone(f, 0.14, 'triangle', 0.11, null, idx * 0.065);
        });
      } else {
        playTone(420, 0.15, 'sawtooth', 0.09, 280);
        playTone(310, 0.22, 'sawtooth', 0.09, 210, 0.12);
      }
    },

    dashBoost() {
      // Turbine jet whoosh + bass kick
      playNoise(0.24, 1400, 0.18, 0, 3600, 1.3, 'bandpass');
      playTone(160, 0.20, 'sawtooth', 0.12, 520);
    },

    hqAlarm() {
      playTone(680, 0.14, 'square', 0.075, 520);
      playTone(680, 0.14, 'square', 0.075, 520, 0.19);
    },

    hqExplode() {
      // Earth-shattering Fortress detonation!
      playNoise(0.85, 340, 0.36, 0, 60, 0.6, 'lowpass');
      playNoise(0.45, 1600, 0.24, 0.05, 220, 0.85, 'bandpass');
      playTone(95, 0.65, 'sine', 0.30, 22);
      playTone(72, 0.55, 'sawtooth', 0.16, 24, 0.12);
    },

    mineBlast() {
      // Metallic pressure-plate click followed by massive buried anti-tank mine detonation!
      playTone(1680, 0.035, 'square', 0.12, 920);
      playNoise(0.55, 390, 0.34, 0.03, 72, 0.65, 'lowpass');
      playNoise(0.28, 1950, 0.22, 0.04, 280, 0.95, 'bandpass');
      playTone(112, 0.44, 'sine', 0.28, 24, 0.03);
      playTone(180, 0.24, 'sawtooth', 0.14, 38, 0.05);
    }
  };
})();
