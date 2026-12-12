import { Icons } from './UIIcons.js';

export class MobileControls {
    constructor(container, audioManager) {
        this.container = container;
        this.audioManager = audioManager;
        this.buttons = {};

        const sat = 'env(safe-area-inset-top)';
        const sab = 'env(safe-area-inset-bottom)';
        const sar = 'env(safe-area-inset-right)';

        this.createButton('jump', 'JUMP', `bottom: calc(18px + ${sab}); right: calc(18px + ${sar});`, false, 'arrow-big-up');
        this.createButton('gather', 'GATHER', `bottom: calc(90px + ${sab}); right: calc(18px + ${sar});`, false, 'axe');
        this.createButton('action', 'TOOL', `bottom: calc(162px + ${sab}); right: calc(18px + ${sar});`, false, 'backpack');
        this.createButton('sprint', 'SPRINT', `bottom: calc(234px + ${sab}); right: calc(18px + ${sar});`, true, 'zap');
        this.createButton('inventory', 'INV', `top: calc(15px + ${sat}); right: calc(15px + ${sar});`, false, 'backpack');

        this._applySavedLayout();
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
        // Save whatever was applied so it persists.
        if (Object.keys(layout).length) {
            localStorage.setItem('sa_layout_active', JSON.stringify(layout));
        }
    }

    resetLayout() {
        localStorage.removeItem('sa_layout_active');
        Object.values(this.buttons).forEach(b => b.element.remove());
        this.buttons = {};
        const sat = 'env(safe-area-inset-top)';
        const sab = 'env(safe-area-inset-bottom)';
        const sar = 'env(safe-area-inset-right)';
        this.createButton('jump', 'JUMP', `bottom: calc(18px + ${sab}); right: calc(18px + ${sar});`, false, 'arrow-big-up');
        this.createButton('gather', 'GATHER', `bottom: calc(90px + ${sab}); right: calc(18px + ${sar});`, false, 'axe');
        this.createButton('action', 'TOOL', `bottom: calc(162px + ${sab}); right: calc(18px + ${sar});`, false, 'backpack');
        this.createButton('sprint', 'SPRINT', `bottom: calc(234px + ${sab}); right: calc(18px + ${sar});`, true, 'zap');
        this.createButton('inventory', 'INV', `top: calc(15px + ${sat}); right: calc(15px + ${sar});`, false, 'backpack');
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
