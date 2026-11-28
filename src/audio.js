/* 聲音：
   1. 如果 public/audio/ 裡有 bgm_intro.mp3、bgm_space.mp3，就播這兩首（自己挑的音樂）
   2. 沒有的話，用 Web Audio 即時合成比較安靜的背景音
   音效（分離、Link Start 充能、提示音）一律即時合成 */
export const AU = (() => {
  let ctx = null, master, introBus, spaceBus, sfx, rev, noiseBuf, rumbleG, padF, padV = [], spF, spV = [];
  let muted = false, mode = "intro", lvl = 0, step = 0, nextT = 0, spChord = -1, spNext = 0, chimeNext = 0;
  let files = { intro: null, space: null };     // <audio> 元素（有自選音樂時）
  const VOL = 0.5, BEAT = 60 / 84, S8 = BEAT / 2;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const PROG = [[45, [57, 60, 64]], [41, [57, 60, 65]], [48, [55, 60, 64]], [43, [55, 59, 62]]];   // Am F C G
  const SPROG = [[50, 57, 64, 66], [47, 54, 62, 66], [43, 50, 59, 62], [45, 52, 61, 64]];          // D Bm G A
  const CHIME = [74, 76, 78, 81, 83, 86];
  const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  function impulse(sec, decay) {
    const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  async function probe(url) {   // 檔案存在才用
    try { const r = await fetch(url, { method: "HEAD" }); return r.ok && /audio|mpeg|octet/.test(r.headers.get("content-type") || "audio"); } catch { return false; }
  }
  function fileTrack(url, bus) {
    const a = new Audio(url); a.loop = true; a.crossOrigin = "anonymous"; a.preload = "auto";
    ctx.createMediaElementSource(a).connect(bus); return a;
  }
  function init(base) {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 4; comp.connect(ctx.destination);
    master = G(0, comp); master.gain.setTargetAtTime(muted ? 0 : VOL, ctx.currentTime, 0.8);
    rev = ctx.createConvolver(); rev.buffer = impulse(3.6, 2.4); rev.connect(G(0.55, master));
    introBus = G(1, master); spaceBus = G(0, master); sfx = G(1, master);
    introBus.connect(G(0.25, rev)); spaceBus.connect(G(0.7, rev)); sfx.connect(G(0.35, rev));
    const n = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) nd[i] = Math.random() * 2 - 1;
    const bn = ctx.createBuffer(1, n, ctx.sampleRate), bd = bn.getChannelData(0); let last = 0;
    for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.5; }
    const bs = ctx.createBufferSource(); bs.buffer = bn; bs.loop = true; const blp = ctx.createBiquadFilter(); blp.type = "lowpass"; blp.frequency.value = 150;
    rumbleG = G(0, master); bs.connect(blp); blp.connect(rumbleG); bs.start();
    // 合成背景音（自選音樂載到就淡掉）
    padF = ctx.createBiquadFilter(); padF.type = "lowpass"; padF.frequency.value = 520; padF.Q.value = 0.5; padF.connect(G(0.028, introBus));
    for (let i = 0; i < 6; i++) { const o = ctx.createOscillator(); o.type = i % 2 ? "triangle" : "sawtooth"; o.detune.value = i % 2 ? 7 : -7; o.frequency.value = mtof(PROG[0][1][i >> 1]); o.connect(padF); o.start(); padV.push(o); }
    spF = ctx.createBiquadFilter(); spF.type = "lowpass"; spF.frequency.value = 1000; spF.connect(G(0.045, spaceBus));
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06; lfo.connect(G(420, spF.frequency)); lfo.start();
    for (let i = 0; i < 8; i++) { const o = ctx.createOscillator(); o.type = i % 2 ? "triangle" : "sine"; o.detune.value = i % 2 ? 6 : -4; o.frequency.value = mtof(SPROG[0][i >> 1]); o.connect(spF); o.start(); spV.push(o); }
    nextT = ctx.currentTime + 0.1; spNext = ctx.currentTime; chimeNext = ctx.currentTime + 2;
    setInterval(sched, 40);
    // 自選音樂
    Promise.all([probe(base + "audio/bgm_intro.mp3"), probe(base + "audio/bgm_space.mp3")]).then(([a, b]) => {
      if (a) { files.intro = fileTrack(base + "audio/bgm_intro.mp3", introBus); if (mode === "intro") files.intro.play().catch(() => {}); }
      if (b) { files.space = fileTrack(base + "audio/bgm_space.mp3", spaceBus); if (mode === "space") files.space.play().catch(() => {}); }
    });
  }
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function noise(t, dur, type, f, q, peak, to, f2) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (q) fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = G(0, to); env(g, t, 0.004, peak, dur); s.connect(fl); fl.connect(g); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function tone(t, f, type, a, d, peak, to, f2) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    const g = G(0, to); env(g, t, a, peak, d); o.connect(g); o.start(t); o.stop(t + a + d + 0.05); return o;
  }
  function sched() {
    const now = ctx.currentTime;
    if (mode === "intro") {
      if (files.intro) return;
      while (nextT < now + 0.25) {   // 八分音符；只有柔和的貝斯、鐘琴和低鼓
        const t = nextT, st = step % 64, ci = Math.floor(st / 16), [root, ch] = PROG[ci];
        if (st % 16 === 0) padV.forEach((o, i) => o.frequency.setTargetAtTime(mtof(ch[i >> 1]), t, 0.25));
        if (st % 4 === 0) {
          const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = mtof(root - 12);
          const g = G(0, introBus); env(g, t, 0.02, lvl >= 1 ? 0.09 : 0.06, 1.1); o.connect(g); o.start(t); o.stop(t + 1.2);
        }
        if (lvl >= 1 && st % 2 === 0) tone(t, mtof(ch[(st >> 1) % 3] + 12), "sine", 0.005, 0.5, 0.018, introBus);
        if (lvl >= 2 && st % 8 === 0) tone(t, 90, "sine", 0.004, 0.5, 0.11, introBus, 40);
        nextT += S8; step++;
      }
    } else {
      return;                                       // 太空：安靜
      if (files.space) return;
      if (now >= spNext) { spChord = (spChord + 1) % 4; spV.forEach((o, i) => o.frequency.setTargetAtTime(mtof(SPROG[spChord][i >> 1]), now, 1.6)); spNext = now + 9; }
      if (now >= chimeNext) { tone(now + 0.05, mtof(CHIME[Math.floor(Math.random() * CHIME.length)]), "sine", 0.01, 2.8, 0.02, spaceBus); chimeNext = now + 2.5 + Math.random() * 4; }
    }
  }
  function useFiles(m) {
    if (files.intro) { if (m === "intro") files.intro.play().catch(() => {}); else setTimeout(() => mode !== "intro" && files.intro.pause(), 1500); }
    if (files.space) { if (m === "space") { files.space.currentTime = 0; files.space.play().catch(() => {}); } else setTimeout(() => mode !== "space" && files.space.pause(), 1500); }
    if (files.intro || files.space) padF.disconnect();
  }
  return {
    init, get on() { return !!ctx; }, get muted() { return muted; },
    toggle() { muted = !muted; if (ctx) master.gain.setTargetAtTime(muted ? 0 : VOL, ctx.currentTime, 0.15); return muted; },
    intro(p, s) {
      if (!ctx || mode !== "intro") return;
      lvl = p < 0.16 ? 0 : p < 0.22 ? 1 : p < 0.6 ? 2 : 1;
      padF.frequency.setTargetAtTime(p < 0.6 ? 520 + p * 700 : 1100, ctx.currentTime, 0.4);
      rumbleG.gain.setTargetAtTime(0.5 * s.flame * (1 - 0.85 * s.vac) + 0.04 * s.flame2, ctx.currentTime, 0.12);
    },
    sep() { if (!ctx) return; const t = ctx.currentTime; tone(t, 90, "sine", 0.003, 0.35, 0.2, sfx, 38); noise(t, 0.6, "highpass", 2500, 0, 0.04, sfx, 5000); },
    ign() { if (!ctx) return; noise(ctx.currentTime, 0.9, "lowpass", 900, 0.5, 0.1, sfx, 150); },
    fairing() { if (!ctx) return; const t = ctx.currentTime; tone(t, 140, "sine", 0.002, 0.2, 0.12, sfx, 60); noise(t, 0.4, "bandpass", 1800, 1, 0.05, sfx, 600); },
    link() {    // 聚光 → 白光 → 光線衝刺（充能聲）→ 系統檢查
      if (!ctx) return; const t = ctx.currentTime;
      mode = "space"; rumbleG.gain.setTargetAtTime(0, t + 0.9, 0.08);
      introBus.gain.setTargetAtTime(0.5, t, 0.3); introBus.gain.setTargetAtTime(0, t + 0.95, 0.05);
      tone(t, 55, "sine", 0.9, 0.2, 0.12, sfx, 110);
      noise(t, 0.95, "highpass", 300, 0, 0.05, sfx, 6000);
      const t1 = t + 0.95;
      noise(t1, 1.6, "lowpass", 9000, 0.3, 0.2, sfx, 200);
      [69, 73, 76, 81, 88].forEach(m => tone(t1, mtof(m), "sine", 0.01, 2.6, 0.032, sfx));
      const t2 = t + 1.15, d = 1.5;
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 5; bp.frequency.setValueAtTime(400, t2); bp.frequency.exponentialRampToValueAtTime(5200, t2 + d);
      const am = G(0); am.gain.setValueAtTime(0, t2); am.gain.linearRampToValueAtTime(0.1, t2 + d * 0.9); am.gain.linearRampToValueAtTime(0, t2 + d + 0.03);
      const trem = G(0.5), tg = ctx.createGain(); tg.gain.value = 0.5; trem.connect(tg.gain);
      const lfo = ctx.createOscillator(); lfo.frequency.setValueAtTime(7, t2); lfo.frequency.exponentialRampToValueAtTime(38, t2 + d); lfo.connect(trem);
      bp.connect(tg); tg.connect(am); am.connect(sfx);
      [-14, 14].forEach(dt => { const o = ctx.createOscillator(); o.type = "sawtooth"; o.detune.value = dt; o.frequency.setValueAtTime(220, t2); o.frequency.exponentialRampToValueAtTime(1760, t2 + d); o.connect(bp); o.start(t2); o.stop(t2 + d + 0.05); });
      lfo.start(t2); lfo.stop(t2 + d + 0.05);
      noise(t2, d, "bandpass", 3000, 1.2, 0.05, sfx, 500);
      tone(t2 + d, 1760, "square", 0.002, 0.07, 0.035, sfx); noise(t2 + d, 0.04, "highpass", 4000, 0, 0.07, sfx);
      [2.75, 3.05, 3.35].forEach((k, i) => tone(t + k, i < 2 ? 1320 : 1980, "square", 0.003, i < 2 ? 0.07 : 0.22, 0.028, sfx));
      spaceBus.gain.setValueAtTime(0, t);          // 太空不放背景音樂（只留音效）
    },
    toIntro() {
      if (!ctx) return; const t = ctx.currentTime; mode = "intro"; nextT = t + 0.1;
      spaceBus.gain.setTargetAtTime(0, t, 0.5); introBus.gain.setTargetAtTime(1, t + 0.2, 0.6); useFiles("intro");
    },
  };
})();
