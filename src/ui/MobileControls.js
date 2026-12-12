export class MobileControls {
    constructor(container, audioManager) {
        this.container = container;
        this.audioManager = audioManager;
        this.buttons = {};

        // safe-area insets keep buttons clear of gesture-nav bars.
        const sat = 'env(safe-area-inset-top)';
        const sab = 'env(safe-area-inset-bottom)';
        const sar = 'env(safe-area-inset-right)';

        this.createButton('jump', 'JUMP', `bottom: calc(18px + ${sab}); right: calc(18px + ${sar});`);
        this.createButton('gather', 'GATHER', `bottom: calc(90px + ${sab}); right: calc(18px + ${sar});`);
        this.createButton('action', 'TOOL', `bottom: calc(162px + ${sab}); right: calc(18px + ${sar});`);
        this.createButton('sprint', 'SPRINT', `bottom: calc(234px + ${sab}); right: calc(18px + ${sar});`, true);
        this.createButton('inventory', 'INV', `top: calc(15px + ${sat}); right: calc(15px + ${sar});`);
    }

    createButton(id, label, defaultPositionCss, isToggle = false) {
        const btn = document.createElement('div');
        btn.id = `btn-${id}`;
        btn.innerText = label;

        const savedPos = localStorage.getItem(`ui_pos_${id}`);
        const positionCss = savedPos ? JSON.parse(savedPos) : null;

        btn.style.cssText = `
            position: absolute;
            ${positionCss ? `left: ${positionCss.x}px; top: ${positionCss.y}px;` : defaultPositionCss}
            width: 64px; height: 64px; border-radius: 50%;
            background: rgba(0, 0, 0, 0.5); border: 2px solid rgba(255, 255, 255, 0.7);
            color: white; display: flex; align-items: center; justify-content: center;
            font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.03em;
            z-index: 150; pointer-events: auto; user-select: none;
            -webkit-tap-highlight-color: transparent; backdrop-filter: blur(2px);
            touch-action: none;
        `;
        this.container.appendChild(btn);
        this.buttons[id] = { element: btn, active: false, isToggle: isToggle };

        let pressTimer = null;
        let isDragging = false;
        let pointerId = null;

        btn.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            pointerId = e.pointerId;
            btn.setPointerCapture(pointerId); // Capture pointer so pointerleave doesn't break it

            // Start 3-second timer to enter drag mode
            pressTimer = setTimeout(() => {
                isDragging = true;
                btn.style.borderColor = '#ff0000';
                if (navigator.vibrate) navigator.vibrate(100);
            }, 3000);
        });

        btn.addEventListener('pointermove', (e) => {
            if (isDragging) {
                e.preventDefault();
                const x = e.clientX - (btn.offsetWidth / 2);
                const y = e.clientY - (btn.offsetHeight / 2);
                btn.style.left = `${x}px`;
                btn.style.top = `${y}px`;
                btn.style.right = 'auto';
                btn.style.bottom = 'auto';
            }
        });

        const endHandler = (e) => {
            e.preventDefault();
            e.stopPropagation();
            clearTimeout(pressTimer);

            try { btn.releasePointerCapture(pointerId); } catch(err) {}

            if (isDragging) {
                isDragging = false;
                btn.style.borderColor = 'rgba(255, 255, 255, 0.7)';
                const rect = btn.getBoundingClientRect();
                localStorage.setItem(`ui_pos_${id}`, JSON.stringify({ x: rect.left, y: rect.top }));
                return; // Do not toggle if we were dragging
            }

            // Normal Tap Logic
            this.audioManager.playSound('click');
            if (id === 'jump') window.dispatchEvent(new Event('game_jump'));

            if (isToggle) {
                this.buttons[id].active = !this.buttons[id].active;
                if (this.buttons[id].active) {
                    btn.style.background = 'rgba(255, 255, 255, 0.8)';
                    btn.style.color = 'black';
                } else {
                    btn.style.background = 'rgba(0, 0, 0, 0.5)';
                    btn.style.color = 'white';
                }
            } else {
                this.buttons[id].active = true;
                btn.style.background = 'rgba(255, 255, 255, 0.8)';
                btn.style.color = 'black';
                setTimeout(() => {
                    if (!this.buttons[id].active) {
                        btn.style.background = 'rgba(0, 0, 0, 0.5)';
                        btn.style.color = 'white';
                    }
                }, 100);
            }
        };

        btn.addEventListener('pointerup', endHandler);
        btn.addEventListener('pointercancel', endHandler);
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
