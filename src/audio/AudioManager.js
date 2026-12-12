export class AudioManager {
    constructor() {
        this.ctx = null;
        this.initialized = false;
        this._unlockBound = null;
    }

    init() {
        if (this.initialized) return;
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.initialized = true;
            // Android/Chrome starts the context suspended until a user
            // gesture; resume it on the first touch anywhere on the page.
            if (this.ctx.state === 'suspended') this._registerUnlock();
        } catch(e) {
            console.warn("Web Audio API not supported.");
        }
    }

    _registerUnlock() {
        this._unlockBound = () => this.resume();
        window.addEventListener('pointerdown', this._unlockBound, { once: true, passive: true });
        window.addEventListener('touchstart', this._unlockBound, { once: true, passive: true });
    }

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
    }

    playSound(type) {
        if (!this.initialized) this.init();
        if (!this.ctx) return;
        this.resume(); // belt and braces: autoplay policy may suspend later

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        if (type === 'chop') {
            osc.type = 'square';
            osc.frequency.setValueAtTime(150, this.ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(50, this.ctx.currentTime + 0.1);
            gain.gain.setValueAtTime(0.5, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);
            osc.start(this.ctx.currentTime);
            osc.stop(this.ctx.currentTime + 0.15);
        } else if (type === 'click') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(800, this.ctx.currentTime);
            gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.05);
            osc.start(this.ctx.currentTime);
            osc.stop(this.ctx.currentTime + 0.05);
        } else if (type === 'pickup') {
            // Short rising chime for collected resources.
            osc.type = 'sine';
            osc.frequency.setValueAtTime(500, this.ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(900, this.ctx.currentTime + 0.12);
            gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);
            osc.start(this.ctx.currentTime);
            osc.stop(this.ctx.currentTime + 0.2);
        }
    }
}
