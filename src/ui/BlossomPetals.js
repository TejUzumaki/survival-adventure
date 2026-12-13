// Cherry-blossom petals for the loading screen — same leaf SVG shape as
// the menu leaves, recoloured pink / red / yellow. Petals spawn at random
// intervals and enter ONLY from the top or the left edge, always drifting
// downward (never upward), so the wind feels like it blows from
// top-left rather than from every direction. Pure CSS animation, no
// per-frame JS.
const PETAL_COLORS = ['#f7a8c4', '#ef5f8e', '#e0457a', '#f2d478', '#e8b84a'];

export class BlossomPetals {
    constructor(host, count = 16) {
        this.host = host;
        this.element = document.createElement('div');
        this.element.id = 'blossom-petals';

        for (let i = 0; i < count; i++) {
            this._spawnPetal();
        }

        this.host.appendChild(this.element);
    }

    _spawnPetal() {
        const petal = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        petal.setAttribute('viewBox', '0 0 24 24');
        petal.classList.add('petal');

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.07-3.04 9.34-8.4 10.95z');
        path.setAttribute('fill', PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)]);
        petal.appendChild(path);

        const size = 8 + Math.random() * 10;
        petal.style.width = `${size}px`;
        petal.style.height = `${size}px`;
        petal.style.opacity = `${0.35 + Math.random() * 0.4}`;

        // Two entry directions only: from the TOP (falls straight down,
        // drifting right) or from the LEFT (blown in from the left side,
        // also falling down). Both end below the bottom of the screen.
        const fromTop = Math.random() < 0.65;

        if (fromTop) {
            petal.style.left = `${Math.random() * 100}%`;
            petal.style.top = `-20px`;
            petal.style.setProperty('--drift-x', `${30 + Math.random() * 90}px`);
        } else {
            petal.style.left = `-20px`;
            petal.style.top = `${Math.random() * 50}%`;
            petal.style.setProperty('--drift-x', `${60 + Math.random() * 140}px`);
        }

        petal.style.setProperty('--rot', `${140 + Math.random() * 320}deg`);

        const duration = 7 + Math.random() * 9;
        petal.style.animationDuration = `${duration}s`;
        petal.style.animationDelay = `${-Math.random() * duration}s`; // random phase offset

        this.element.appendChild(petal);
        return petal;
    }

    dispose() { this.element.remove(); }
}
