class AudioManager {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }

    playOscillator(freq, type, duration, volume = 0.1) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        
        gain.gain.setValueAtTime(volume, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playCollect() {
        this.playOscillator(880, 'square', 0.1);
        setTimeout(() => this.playOscillator(1320, 'square', 0.1), 50);
    }

    playJump() {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.frequency.setValueAtTime(200, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(800, this.ctx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.3);
    }

    playKill() {
        this.playOscillator(150, 'sawtooth', 0.2, 0.2);
    }

    playDamage() {
        this.playOscillator(200, 'sawtooth', 0.5, 0.2);
        setTimeout(() => this.playOscillator(100, 'sawtooth', 0.5, 0.2), 100);
    }

    playSparkle() {
        this.playOscillator(1500, 'sine', 0.05, 0.05);
        setTimeout(() => this.playOscillator(1800, 'sine', 0.05, 0.05), 50);
        setTimeout(() => this.playOscillator(2100, 'sine', 0.05, 0.05), 100);
    }
}

const audio = new AudioManager();
