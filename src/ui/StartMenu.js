import { Icons } from './UIIcons.js';

// Start menu: left-side dark gradient panel over the live game world,
// medieval font, New Game / Load Save / Settings buttons, leaf particles.
export class StartMenu {
    constructor(container, handlers) {
        this.container = container;
        this.handlers = handlers; // { onNewGame, onLoadSave, onSettings }
        this.element = document.createElement('div');
        this.element.id = 'start-menu';
        this.element.innerHTML = `
            <div class="menu-left-panel">
                <h1 class="game-title">Survival<br>Adventure</h1>
                <div class="menu-buttons">
                    <button class="menu-btn" id="btn-new-game"><span class="btn-icon" data-icon="play"></span><span>NEW GAME</span></button>
                    <button class="menu-btn" id="btn-load-save"><span class="btn-icon" data-icon="save"></span><span>LOAD SAVE</span></button>
                    <button class="menu-btn" id="btn-settings"><span class="btn-icon" data-icon="settings"></span><span>SETTINGS</span></button>
                </div>
                <div class="menu-version">v0.1.0 &mdash; Alpha</div>
            </div>
        `;
        container.appendChild(this.element);

        this.element.querySelector('#btn-new-game').addEventListener('click', () => this.handlers.onNewGame?.());
        this.element.querySelector('#btn-load-save').addEventListener('click', () => this.handlers.onLoadSave?.());
        this.element.querySelector('#btn-settings').addEventListener('click', () => this.handlers.onSettings?.());

        // Fill icon placeholders with real SVGs
        this.element.querySelectorAll('.btn-icon').forEach(async (el) => {
            await Icons.set(el, el.dataset.icon);
        });
    }

    show() { this.element.style.display = 'flex'; }
    hide() { this.element.style.display = 'none'; }
    dispose() { this.element.remove(); }
}
