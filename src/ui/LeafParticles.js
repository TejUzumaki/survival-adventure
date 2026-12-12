// Floating leaf particles for the start menu. Pure CSS animation on a
// handful of small leaf SVGs — cheap, no per-frame JS.
export class LeafParticles {
    constructor(container, count = 14) {
        this.element = document.createElement('div');
        this.element.id = 'leaf-particles';

        for (let i = 0; i < count; i++) {
            const leaf = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            leaf.setAttribute('viewBox', '0 0 24 24');
            leaf.classList.add('leaf');

            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', 'M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.07-3.04 9.34-8.4 10.95z');
            leaf.appendChild(path);

            const size = 10 + Math.random() * 14;
            leaf.style.width = `${size}px`;
            leaf.style.height = `${size}px`;
            leaf.style.left = `${Math.random() * 100}%`;
            leaf.style.opacity = `${0.25 + Math.random() * 0.5}`;
            leaf.style.animationDuration = `${9 + Math.random() * 14}s`;
            leaf.style.animationDelay = `${-Math.random() * 20}s`;
            leaf.style.setProperty('--drift', `${-40 + Math.random() * 80}px`);
            leaf.style.setProperty('--rot', `${180 + Math.random() * 360}deg`);

            this.element.appendChild(leaf);
        }
        container.appendChild(this.element);
    }

    dispose() { this.element.remove(); }
}
