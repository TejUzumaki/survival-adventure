import { Icons } from './UIIcons.js';

export class HUD {
    constructor(container) {
        this.container = container;

        // Resource chips + FPS (top-left) — icons instead of emoji
        this.element = document.createElement('div');
        this.element.id = 'hud';
        this.element.innerHTML = `
            <div id="hud-fps">FPS 60</div>
            <div class="hud-chip"><span class="chip-icon" data-icon="tree-pine"></span><span class="chip-count" id="hud-wood">0</span></div>
            <div class="hud-chip"><span class="chip-icon" data-icon="mountain"></span><span class="chip-count" id="hud-stone">0</span></div>
            <div id="health-bar" class="hud-bar"><div id="health-fill"></div></div>
            <div id="stamina-bar" class="hud-bar"><div id="stamina-fill"></div></div>
        `;
        this.container.appendChild(this.element);
        this.element.querySelectorAll('.chip-icon').forEach(async (el) => {
            await Icons.set(el, el.dataset.icon);
        });

        // Bar fills cached for cheap per-frame updates
        this.healthFill = this.element.querySelector('#health-fill');
        this.staminaFill = this.element.querySelector('#stamina-fill');
        this.staminaBarEl = this.element.querySelector('#stamina-bar');

        // Toast (e.g. "Inventory full!")
        this.toast = document.createElement('div');
        this.toast.id = 'hud-toast';
        this.toast.textContent = 'Inventory full!';
        this.container.appendChild(this.toast);
        this._toastTimer = null;

        // Equipped tool label
        this.toolLabel = document.createElement('div');
        this.toolLabel.id = 'hud-tool';
        this.container.appendChild(this.toolLabel);
        this._toolTimer = null;

        // Pause / play button (top center)
        this.pauseButton = document.createElement('div');
        this.pauseButton.id = 'btn-pause';
        this.pauseButton.className = 'game-btn';
        this.pauseButton.innerHTML = `<span class="btn-icon" data-icon="pause"></span>`;
        this.pauseButton.style.cssText = `
            position: absolute;
            top: calc(15px + env(safe-area-inset-top));
            left: 50%;
            transform: translateX(-50%);
            width: 48px; height: 48px;
        `;
        this.container.appendChild(this.pauseButton);
        Icons.set(this.pauseButton.querySelector('.btn-icon'), 'pause').catch(() => {});

        // Tap toggles pause; the game shows the pause menu when paused.
        this.pauseButton.addEventListener('pointerup', () => {
            window.dispatchEvent(new Event('game_pause'));
        });

        this.update([], 100, 100, 60, false);
    }

    update(resources, stamina, health, fps, isExhausted) {
        const wood = resources.find ? (resources.find(i => i && i.name === 'wood')?.count || 0) : (resources.wood || 0);
        const stone = resources.find ? (resources.find(i => i && i.name === 'stone')?.count || 0) : (resources.stone || 0);

        const woodEl = this.element.querySelector('#hud-wood');
        const stoneEl = this.element.querySelector('#hud-stone');
        const fpsEl = this.element.querySelector('#hud-fps');
        if (woodEl) woodEl.textContent = wood;
        if (stoneEl) stoneEl.textContent = stone;
        if (fpsEl) fpsEl.textContent = `FPS ${fps}`;

        if (this.healthFill) {
            this.healthFill.style.width = `${Math.max(0, Math.min(100, health))}%`;
            this.healthFill.classList.toggle('low', health < 30);
        }
        this.staminaFill.style.width = `${Math.max(0, Math.min(100, stamina))}%`;
        this.staminaFill.classList.toggle('low', stamina < 30);
        this.staminaBarEl.classList.toggle('exhausted', !!isExhausted);
    }

    // Reflect the paused state on the button: pause icon while playing,
    // play icon while paused.
    setPaused(paused) {
        Icons.set(this.pauseButton.querySelector('.btn-icon'), paused ? 'play' : 'pause').catch(() => {});
    }

    showToast(message, duration = 2000) {
        this.toast.textContent = message;
        this.toast.classList.add('show');
        clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => this.toast.classList.remove('show'), duration);
    }

    showTool(label, duration = 1500) {
        this.toolLabel.textContent = label;
        this.toolLabel.classList.add('show');
        clearTimeout(this._toolTimer);
        this._toolTimer = setTimeout(() => this.toolLabel.classList.remove('show'), duration);
    }

    // Show/hide during the start menu
    setVisible(visible) {
        this.element.style.display = visible ? 'flex' : 'none';
        this.toast.style.display = visible ? 'block' : 'none';
        this.toolLabel.style.display = visible ? 'block' : 'none';
        this.pauseButton.style.display = visible ? 'flex' : 'none';
    }
}
