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
        `;
        this.container.appendChild(this.element);
        this.element.querySelectorAll('.chip-icon').forEach(async (el) => {
            await Icons.set(el, el.dataset.icon);
        });

        // Stamina Bar
        this.staminaContainer = document.createElement('div');
        this.staminaContainer.id = 'stamina-bar';
        this.staminaFill = document.createElement('div');
        this.staminaFill.id = 'stamina-fill';
        this.staminaContainer.appendChild(this.staminaFill);
        this.container.appendChild(this.staminaContainer);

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

        this.update([], 100, 60, false);
    }

    update(resources, stamina, fps, isExhausted) {
        const wood = resources.find ? (resources.find(i => i && i.name === 'wood')?.count || 0) : (resources.wood || 0);
        const stone = resources.find ? (resources.find(i => i && i.name === 'stone')?.count || 0) : (resources.stone || 0);

        const woodEl = this.element.querySelector('#hud-wood');
        const stoneEl = this.element.querySelector('#hud-stone');
        const fpsEl = this.element.querySelector('#hud-fps');
        if (woodEl) woodEl.textContent = wood;
        if (stoneEl) stoneEl.textContent = stone;
        if (fpsEl) fpsEl.textContent = `FPS ${fps}`;

        this.staminaFill.style.width = `${Math.max(0, Math.min(100, stamina))}%`;
        this.staminaFill.classList.toggle('low', stamina < 30);
        this.staminaContainer.classList.toggle('exhausted', !!isExhausted);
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
        this.staminaContainer.style.display = visible ? 'block' : 'none';
        this.toast.style.display = visible ? 'block' : 'none';
        this.toolLabel.style.display = visible ? 'block' : 'none';
    }
}
