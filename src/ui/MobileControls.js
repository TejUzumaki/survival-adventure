import { Icons } from './UIIcons.js';

export class MobileControls {
    constructor(container, audioManager) {
        this.container = container;
        this.audioManager = audioManager;
        this.buttons = {};
        this.isEditing = false; // true while the fullscreen layout editor runs

        const sat = 'env(safe-area-inset-top)';
        const sab = 'env(safe-area-inset-bottom)';
        const sar = 'env(safe-area-inset-right)';

        // Arc ("C" opening left) per the official layout: inventory highest
        // on the right edge, sprint bends inward, gather is the deepest point,
        // TOOL swings back right (crossed pickaxe+axe icon), jump at the tip.
        this.createButton('jump', 'JUMP', `bottom: calc(14px + ${sab}); right: calc(84px + ${sar});`, false, 'arrow-big-up');
        this.createButton('action', 'TOOL', `bottom: calc(48px + ${sab}); right: calc(18px + ${sar});`, false, 'tools');
        this.createButton('gather', 'GATHER', `bottom: calc(146px + ${sab}); right: calc(18px + ${sar});`, false, 'axe');
        this.createButton('sprint', 'SPRINT', `bottom: calc(218px + ${sab}); right: calc(52px + ${sar});`, true, 'zap');
        this.createButton('inventory', 'INV', `top: calc(60px + ${sat}); right: calc(15px + ${sar});`, false, 'backpack');

        this._applySavedLayout();
    }

    _buttonDefaults() {
        const sat = 'env(safe-area-inset-top)';
        const sab = 'env(safe-area-inset-bottom)';
        const sar = 'env(safe-area-inset-right)';
        return [
            ['jump', 'JUMP', `bottom: calc(14px + ${sab}); right: calc(84px + ${sar});`, false, 'arrow-big-up'],
            ['action', 'TOOL', `bottom: calc(48px + ${sab}); right: calc(18px + ${sar});`, false, 'tools'],
            ['gather', 'GATHER', `bottom: calc(146px + ${sab}); right: calc(18px + ${sar});`, false, 'axe'],
            ['sprint', 'SPRINT', `bottom: calc(218px + ${sab}); right: calc(52px + ${sar});`, true, 'zap'],
            ['inventory', 'INV', `top: calc(60px + ${sat}); right: calc(15px + ${sar});`, false, 'backpack']
        ];
    }

    createButton(id, label, defaultPositionCss, isToggle = false, iconName = null) {
        const btn = document.createElement('div');
        btn.id = `btn-${id}`;
        btn.className = 'game-btn';
        btn.dataset.label = label;
        btn.innerHTML = `<span class="btn-icon" data-icon="${iconName}"></span>`;
        btn.style.cssText = `position: absolute; ${defaultPositionCss}`;
        this.container.appendChild(btn);
        Icons.set(btn.querySelector('.btn-icon'), iconName).catch(() => {});

        this.buttons[id] = { element: btn, active: false, isToggle: isToggle };

        let pressTimer = null;
        let isDragging = false;
        let pointerId = null;

        btn.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            pointerId = e.pointerId;
            btn.setPointerCapture(pointerId);

            // Hold 3 seconds to enter drag-and-place mode
            pressTimer = setTimeout(() => {
                isDragging = true;
                btn.classList.add('placing');
                if (navigator.vibrate) navigator.vibrate(100);
            }, 3000);
        });

        btn.addEventListener('pointermove', (e) => {
            if (!isDragging) return;
            e.preventDefault();
            const x = e.clientX - (btn.offsetWidth / 2);
            const y = e.clientY - (btn.offsetHeight / 2);
            btn.style.left = `${x}px`;
            btn.style.top = `${y}px`;
            btn.style.right = 'auto';
            btn.style.bottom = 'auto';
        });

        const endHandler = (e) => {
            e.preventDefault();
            e.stopPropagation();
            clearTimeout(pressTimer);
            try { btn.releasePointerCapture(pointerId); } catch (err) {}

            if (isDragging) {
                isDragging = false;
                btn.classList.remove('placing');
                this._saveButtonPosition(id, btn);
                return; // do not trigger while repositioning
            }

            // While the fullscreen layout editor is active, taps do nothing —
            // the editor's own capture-phase handler moves the button.
            if (this.isEditing) return;

            // ---- Normal tap ----
            this.audioManager?.playSound('click');

            if (id === 'jump') {
                // One real jump per press — never a toggle.
                window.dispatchEvent(new Event('game_jump'));
                return;
            }

            if (isToggle) {
                this.buttons[id].active = !this.buttons[id].active;
                btn.classList.toggle('active', this.buttons[id].active);
            } else {
                this.buttons[id].active = true;
                btn.classList.add('active');
                // For momentary buttons: fire once, then release.
                if (id === 'inventory') {
                    window.dispatchEvent(new Event('game_inventory'));
                }
                setTimeout(() => {
                    this.buttons[id].active = false;
                    btn.classList.remove('active');
                }, 120);
            }
        };

        btn.addEventListener('pointerup', endHandler);
        btn.addEventListener('pointercancel', endHandler);
    }

    // ---- Persistent layout ---------------------------------------------

    _saveButtonPosition(id, btn) {
        const rect = btn.getBoundingClientRect();
        const cRect = this.container.getBoundingClientRect();
        const layout = this._readLayout();
        layout[id] = {
            x: (rect.left - cRect.left) / cRect.width,
            y: (rect.top - cRect.top) / cRect.height
        };
        localStorage.setItem('sa_layout_active', JSON.stringify(layout));
    }

    _readLayout() {
        try { return JSON.parse(localStorage.getItem('sa_layout_active') || '{}'); }
        catch (e) { return {}; }
    }

    _applySavedLayout() {
        this.applyLayout(this._readLayout());
    }

    // Public: { buttonId: { x, y } } as 0..1 fractions of the screen.
    applyLayout(layout) {
        const cRect = this.container.getBoundingClientRect();
        Object.entries(this.buttons).forEach(([id, b]) => {
            const pos = layout[id];
            if (pos && typeof pos.x === 'number') {
                b.element.style.left = `${pos.x * cRect.width}px`;
                b.element.style.top = `${pos.y * cRect.height}px`;
                b.element.style.right = 'auto';
                b.element.style.bottom = 'auto';
            }
        });
    }

    // Snapshot the CURRENT on-screen button positions as a layout object.
    collectLayout() {
        const cRect = this.container.getBoundingClientRect();
        const layout = {};
        Object.entries(this.buttons).forEach(([id, b]) => {
            const r = b.element.getBoundingClientRect();
            layout[id] = {
                x: Math.min(1, Math.max(0, (r.left - cRect.left) / cRect.width)),
                y: Math.min(1, Math.max(0, (r.top - cRect.top) / cRect.height))
            };
        });
        return layout;
    }

    // Save the current on-screen arrangement as the active layout.
    persistCurrentLayout() {
        localStorage.setItem('sa_layout_active', JSON.stringify(this.collectLayout()));
    }

    resetLayout() {
        localStorage.removeItem('sa_layout_active');
        Object.values(this.buttons).forEach(b => {
            b.element.remove();
        });
        this.buttons = {};
        this._buttonDefaults().forEach(([id, label, css, toggle, icon]) =>
            this.createButton(id, label, css, toggle, icon));
    }

    // Show/hide all buttons (hidden in the start menu).
    setVisible(visible) {
        Object.values(this.buttons).forEach(b => {
            b.element.style.display = visible ? 'flex' : 'none';
        });
    }

    isPressed(id) { return this.buttons[id]?.active || false; }

    consumePress(id) {
        if (this.buttons[id]?.active && !this.buttons[id]?.isToggle) {
            this.buttons[id].active = false;
            return true;
        }
        return false;
    }
}
