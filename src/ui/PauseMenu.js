import { Icons } from './UIIcons.js';
import { SaveSystem } from '../core/SaveSystem.js';

// Minecraft-style pause menu: translucent dark overlay, big centered
// buttons — SAVE ONLY / SAVE & QUIT / OPTIONS — plus RESUME at the top.
// "Save & Quit" returns to the start menu; plain "Save" keeps playing.
export class PauseMenu {
    constructor(container, handlers) {
        this.container = container;
        this.handlers = handlers; // { onResume, onSave, onSaveQuit, onOptions }
        this.isOpen = false;

        this.element = document.createElement('div');
        this.element.id = 'pause-menu';
        this.element.innerHTML = `
            <div class="pause-box">
                <h2 class="pause-title">PAUSED</h2>
                <div class="pause-buttons">
                    <button class="menu-btn" id="btn-resume"><span class="btn-icon" data-icon="play"></span><span>RESUME</span></button>
                    <button class="menu-btn" id="btn-save-only"><span class="btn-icon" data-icon="save"></span><span>SAVE ONLY</span></button>
                    <button class="menu-btn" id="btn-save-quit"><span class="btn-icon" data-icon="x"></span><span>SAVE &amp; QUIT</span></button>
                    <button class="menu-btn" id="btn-pause-options"><span class="btn-icon" data-icon="settings"></span><span>OPTIONS</span></button>
                </div>
                <div class="pause-version">v0.1.0 &mdash; Alpha</div>
            </div>
        `;
        container.appendChild(this.element);

        this.element.querySelector('#btn-resume').addEventListener('click', () => this.handlers.onResume?.());
        this.element.querySelector('#btn-save-only').addEventListener('click', () => this.handlers.onSave?.());
        this.element.querySelector('#btn-save-quit').addEventListener('click', () => this.handlers.onSaveQuit?.());
        this.element.querySelector('#btn-pause-options').addEventListener('click', () => this.handlers.onOptions?.());

        this.element.querySelectorAll('.btn-icon').forEach(async (el) => {
            await Icons.set(el, el.dataset.icon);
        });
    }

    open() { this.isOpen = true; this.element.classList.add('open'); }
    close() { this.isOpen = false; this.element.classList.remove('open'); }
    toggle() { this.isOpen ? this.close() : this.open(); }
    dispose() { this.element.remove(); }
}

// Load-save grid shown from the start menu: every save slot is a card
// with the date, time and weekday it was played, wood/stone counts, and
// buttons to LOAD the state or DELETE the slot.
export class LoadSaveGrid {
    constructor(container, handlers) {
        this.container = container;
        this.handlers = handlers; // { onLoad(saveSlot), onDelete(id), onClose }
        this.isOpen = false;

        this.element = document.createElement('div');
        this.element.id = 'load-save-grid';
        this.element.innerHTML = `
            <div class="saves-box">
                <h2 class="settings-title">LOAD GAME</h2>
                <div id="saves-list"></div>
                <button class="menu-btn small" id="btn-close-saves"><span class="btn-icon" data-icon="x"></span><span>CLOSE</span></button>
            </div>
        `;
        container.appendChild(this.element);

        this.element.querySelector('#btn-close-saves').addEventListener('click', () => this.handlers.onClose?.());
        this.element.querySelector('#btn-close-saves .btn-icon') &&
            Icons.set(this.element.querySelector('#btn-close-saves .btn-icon'), 'x').catch(() => {});
    }

    render() {
        const listEl = this.element.querySelector('#saves-list');
        const saves = SaveSystem.listSaves();
        listEl.innerHTML = '';

        if (!saves.length) {
            listEl.innerHTML = '<div class="preset-empty">No saved games yet — start a new game and save it.</div>';
            return;
        }

        saves.forEach(save => {
            const counts = SaveSystem.summary(save);
            const card = document.createElement('div');
            card.className = 'save-card';
            card.innerHTML = `
                <div class="save-date">
                    <span class="save-day">${SaveSystem.dayLabel(save.savedAt)}</span>
                    <span class="save-when">${SaveSystem.dateLabel(save.savedAt)} &bull; ${SaveSystem.timeLabel(save.savedAt)}</span>
                </div>
                <div class="save-stats">
                    <span class="save-stat"><span class="btn-icon" data-icon="tree-pine"></span> ${counts.wood}</span>
                    <span class="save-stat"><span class="btn-icon" data-icon="mountain"></span> ${counts.stone}</span>
                </div>
                <div class="save-actions">
                    <button class="preset-apply">LOAD</button>
                    <button class="preset-del">DELETE</button>
                </div>
            `;
            card.querySelector('.preset-apply').addEventListener('click', () => this.handlers.onLoad?.(save));
            card.querySelector('.preset-del').addEventListener('click', () => {
                SaveSystem.deleteSave(save.id);
                this.render();
            });
            listEl.appendChild(card);
        });

        // Fill the small stat icons
        listEl.querySelectorAll('.btn-icon').forEach(async (el) => {
            await Icons.set(el, el.dataset.icon);
        });
    }

    open() {
        this.isOpen = true;
        this.render();
        this.element.classList.add('open');
    }
    close() { this.isOpen = false; this.element.classList.remove('open'); }
    dispose() { this.element.remove(); }
}
