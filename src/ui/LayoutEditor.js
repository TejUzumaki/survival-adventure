import { Icons } from './UIIcons.js';

// Fullscreen layout editor: instead of a small rectangle with fake
// mirrors, the REAL game buttons become draggable directly on the
// fullscreen game view while a translucent overlay with hints and
// controls sits at the bottom. What you drag is exactly what you play.
export class LayoutEditor {
    constructor(container, mobileControls) {
        this.container = container;
        this.mobileControls = mobileControls;
        this.isActive = false;
        this._dragSetup = new Set(); // button ids already wired

        this.element = document.createElement('div');
        this.element.id = 'layout-editor-overlay';
        this.element.innerHTML = `
            <div class="layout-editor-hint">DRAG THE BUTTONS ANYWHERE ON THE SCREEN</div>
            <div class="layout-editor-bar">
                <button class="menu-btn small" id="btn-le-save"><span class="btn-icon" data-icon="save"></span><span>SAVE</span></button>
                <button class="menu-btn small" id="btn-le-reset"><span class="btn-icon" data-icon="rotate-ccw"></span><span>RESET DEFAULT</span></button>
                <button class="menu-btn small" id="btn-le-done"><span class="btn-icon" data-icon="x"></span><span>DONE</span></button>
            </div>
        `;
        container.appendChild(this.element);

        this.element.querySelector('#btn-le-save').addEventListener('click', () => this._savePreset());
        this.element.querySelector('#btn-le-reset').addEventListener('click', () => {
            this.mobileControls.resetLayout();
            this._wireRealButtons();
        });
        this.element.querySelector('#btn-le-done').addEventListener('click', () => this.end());

        this.element.querySelectorAll('.btn-icon').forEach(async (el) => {
            await Icons.set(el, el.dataset.icon);
        });
    }

    begin() {
        this.isActive = true;
        this.mobileControls.isEditing = true;
        this.element.classList.add('active');
        this.mobileControls.setVisible(true);
        this._wireRealButtons();
    }

    end() {
        this.isActive = false;
        this.mobileControls.isEditing = false;
        Object.values(this.mobileControls.buttons).forEach(b =>
            b.element.classList.remove('editing'));
        this.element.classList.remove('active');
        // Persist whatever arrangement is on screen right now.
        this.mobileControls.persistCurrentLayout();
    }

    // Make the actual game buttons draggable while editing. Taps are
    // suppressed during the edit so nothing triggers (no jumps, no menus).
    _wireRealButtons() {
        Object.entries(this.mobileControls.buttons).forEach(([id, b]) => {
            b.element.classList.add('editing');

            if (this._dragSetup.has(id)) return;
            this._dragSetup.add(id);

            b.element.addEventListener('pointerdown', (e) => {
                if (!this.isActive) return;
                e.preventDefault();
                e.stopPropagation();
                b.element.setPointerCapture(e.pointerId);

                const move = (ev) => {
                    if (!this.isActive) return;
                    ev.preventDefault();
                    ev.stopPropagation();
                    const half = b.element.offsetWidth / 2;
                    const cRect = this.container.getBoundingClientRect();
                    const x = Math.min(cRect.width - b.element.offsetWidth, Math.max(0, ev.clientX - cRect.left - half));
                    const y = Math.min(cRect.height - b.element.offsetHeight, Math.max(0, ev.clientY - cRect.top - half));
                    b.element.style.left = `${x}px`;
                    b.element.style.top = `${y}px`;
                    b.element.style.right = 'auto';
                    b.element.style.bottom = 'auto';
                };
                const up = () => {
                    b.element.removeEventListener('pointermove', move);
                    b.element.removeEventListener('pointerup', up);
                };
                b.element.addEventListener('pointermove', move);
                b.element.addEventListener('pointerup', up);
            }, { capture: true });
        });
    }

    _savePreset() {
        const layout = this.mobileControls.collectLayout();
        const name = prompt('Preset name:', 'My layout');
        if (!name) return;
        const presets = this._loadPresets();
        presets[name] = layout;
        localStorage.setItem('sa_layout_presets', JSON.stringify(presets));
    }

    _loadPresets() {
        try { return JSON.parse(localStorage.getItem('sa_layout_presets') || '{}'); }
        catch (e) { return {}; }
    }

    dispose() {
        this.end();
        this.element.remove();
    }
}
