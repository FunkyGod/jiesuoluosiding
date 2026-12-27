// 抖音小站版音频：播放离线预渲染的 MP3，避免运行时合成
const SFX = ['tap', 'ding0', 'ding1', 'ding2', 'clear1', 'clear2', 'clear3', 'clear4', 'clear5', 'clear6', 'temp', 'drop', 'fail', 'win1', 'win3', 'buy'];

export class DouyinAudio {
  constructor() {
    this.muted = false;
    this.paused = false;
    this.unlocked = false;
    this.soundOn = true;
    this.musicOn = true;
    this.base = {};
    this.music = null;
    for (const n of SFX) {
      try {
        const a = new Audio('assets/audio/' + n + '.mp3');
        this.base[n] = a;
      } catch (e) { /* ignore */ }
    }
    try {
      this.music = new Audio('assets/audio/music.mp3');
      this.music.loop = true;
    } catch (e) { this.music = null; }
  }

  unlock() {
    this.unlocked = true;
    if (this.musicOn && !this.paused && !this.muted) this.startMusic();
  }

  startMusic() {
    if (!this.music || this.paused || this.muted) return;
    try {
      if (this.music.paused) {
        const p = this.music.play();
        if (p && p.catch) p.catch(() => {});
      }
    } catch (e) { /* ignore */ }
  }

  stopMusic() {
    if (!this.music) return;
    try { this.music.pause(); } catch (e) { /* ignore */ }
  }

  setSound(on) { this.soundOn = !!on; }
  setMusic(on) {
    this.musicOn = !!on;
    if (!this.musicOn) this.stopMusic();
    else if (this.unlocked && !this.paused && !this.muted) this.startMusic();
  }
  setMuted(m) { this.muted = !!m; if (this.muted) this.stopMusic(); }
  setPaused(p) {
    this.paused = !!p;
    if (this.paused) this.stopMusic();
    else if (this.musicOn && this.unlocked && !this.muted) this.startMusic();
  }

  play(name) {
    if (this.muted || this.paused || !this.soundOn) return;
    const base = this.base[name];
    if (!base) return;
    try {
      const a = base.cloneNode ? base.cloneNode(true) : new Audio(base.src);
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* ignore */ }
  }
}
