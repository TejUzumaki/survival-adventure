export class InputManager {
    constructor(container) {
        this.container = container;
        this.moveVector = { x: 0, y: 0 };

        this.joystickZone = document.createElement('div');
        this.joystickZone.id = 'joystick-zone';

        this.joystickBase = document.createElement('div');
        this.joystickBase.id = 'joystick-base';

        this.joystickKnob = document.createElement('div');
        this.joystickKnob.id = 'joystick-knob';

        this.joystickBase.appendChild(this.joystickKnob);
        this.joystickZone.appendChild(this.joystickBase);
        this.container.appendChild(this.joystickZone);

        this.joystickActive = false;
        this.touchId = null;
        this.maxDistance = 60;

        this.initStyles();
        this.bindEvents();
    }

    initStyles() {
        // Always-visible joystick, docked bottom-left.
        this.joystickZone.style.cssText = `
            position: absolute;
            bottom: 0;
            left: 0;
            width: 46%;
            height: 70%;
            z-index: 100;
            pointer-events: auto;
        `;

        this.joystickBase.style.cssText = `
            position: absolute;
            bottom: calc(34px + env(safe-area-inset-bottom));
            left: calc(34px + env(safe-area-inset-left));
            width: 140px;
            height: 140px;
            border-radius: 50%;
            background: rgba(0, 0, 0, 0.3);
            border: 3px solid rgba(255, 255, 255, 0.5);
            transform: translate(0, 0);
            backdrop-filter: blur(2px);
            box-shadow: 0 4px 14px rgba(0, 0, 0, 0.4);
        `;

        this.joystickKnob.style.cssText = `
            position: absolute;
            top: 50%;
            left: 50%;
            width: 60px;
            height: 60px;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.85);
            border: 2px solid rgba(255, 255, 255, 1);
            transform: translate(-50%, -50%);
            box-shadow: 0 4px 6px rgba(0,0,0,0.3);
        `;
    }

    bindEvents() {
        // The docked base is now the anchor: touches anywhere in the zone
        // still steer, but the base itself never teleports around.
        this.joystickZone.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.changedTouches[0];
            this.touchId = touch.identifier;
            this.joystickActive = true;
        }, { passive: false });

        this.joystickZone.addEventListener('touchmove', (e) => {
            e.preventDefault();
            if (!this.joystickActive) return;

            for (let i = 0; i < e.changedTouches.length; i++) {
                const touch = e.changedTouches[i];
                if (touch.identifier === this.touchId) {
                    const baseRect = this.joystickBase.getBoundingClientRect();
                    const centerX = baseRect.left + baseRect.width / 2;
                    const centerY = baseRect.top + baseRect.height / 2;

                    let deltaX = touch.clientX - centerX;
                    let deltaY = touch.clientY - centerY;

                    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

                    if (distance > this.maxDistance) {
                        deltaX = (deltaX / distance) * this.maxDistance;
                        deltaY = (deltaY / distance) * this.maxDistance;
                    }

                    this.joystickKnob.style.left = `calc(50% + ${deltaX}px)`;
                    this.joystickKnob.style.top = `calc(50% + ${deltaY}px)`;

                    this.moveVector.x = deltaX / this.maxDistance;
                    this.moveVector.y = deltaY / this.maxDistance;
                    break;
                }
            }
        }, { passive: false });

        const endHandler = (e) => {
            e.preventDefault();
            for (let i = 0; i < e.changedTouches.length; i++) {
                if (e.changedTouches[i].identifier === this.touchId) {
                    this.joystickActive = false;
                    this.touchId = null;
                    this.moveVector = { x: 0, y: 0 };
                    // Knob springs back to the docked centre; base stays visible.
                    this.joystickKnob.style.left = '50%';
                    this.joystickKnob.style.top = '50%';
                    break;
                }
            }
        };

        this.joystickZone.addEventListener('touchend', endHandler, { passive: false });
        this.joystickZone.addEventListener('touchcancel', endHandler, { passive: false });
    }

    getMovementVector() {
        return this.moveVector;
    }

    isMoving() {
        return this.moveVector.x !== 0 || this.moveVector.y !== 0;
    }

    // The docked joystick is part of the gameplay HUD: shown in-game,
    // hidden behind the start menu so menu taps work normally.
    setVisible(visible) {
        this.joystickBase.style.display = visible ? 'block' : 'none';
    }
}
