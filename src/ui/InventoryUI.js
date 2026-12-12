import { Icons } from './UIIcons.js';

export class InventoryUI {
    constructor(container) {
        this.container = container;
        this.isOpen = false;
        this.selectedSlot = -1; // For drag/drop logic

        this.element = document.createElement('div');
        this.element.id = 'inventory-ui';
        this.container.appendChild(this.element);
    }

    toggle() {
        this.isOpen = !this.isOpen;
        this.element.style.display = this.isOpen ? 'flex' : 'none';
        this.selectedSlot = -1; // Reset selection on close
    }

    async update(items) {
        if (!this.isOpen) return;

        let html = `<h2>Inventory</h2>`;
        html += `<div class="inv-grid">`;

        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            const isSelected = this.selectedSlot === i;

            // SVG icons per resource type
            const icon = item
                ? (item.name === 'wood' ? 'tree-pine' : item.name === 'stone' ? 'mountain' : 'hand')
                : null;

            html += `
                <div class="inv-slot ${isSelected ? 'selected' : ''}" data-index="${i}">
                    ${item
                        ? `<span class="slot-icon" data-icon="${icon}"></span>
                           <span class="slot-count">${item.count}</span>`
                        : `<span class="slot-empty"></span>`}
                </div>
            `;
        }

        html += `</div>`;
        html += `<button class="inv-close"><span class="btn-icon" data-icon="x"></span><span>CLOSE</span></button>`;

        this.element.innerHTML = html;

        // Fill icon placeholders with real SVG markup
        this.element.querySelectorAll('[data-icon]').forEach(async (el) => {
            await Icons.set(el, el.dataset.icon);
        });

        this.element.querySelector('.inv-close').addEventListener('click', () => this.toggle());

        const slots = this.element.querySelectorAll('.inv-slot');
        slots.forEach(slot => {
            slot.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                const index = parseInt(slot.dataset.index);

                if (this.selectedSlot === -1) {
                    // Selecting a slot
                    if (items[index]) {
                        this.selectedSlot = index;
                        this.update(items);
                    }
                } else {
                    // Swapping
                    if (this.selectedSlot !== index) {
                        window.dispatchEvent(new CustomEvent('inventory_swap', { detail: { a: this.selectedSlot, b: index } }));
                    }
                    this.selectedSlot = -1;
                    this.update(items);
                }
            });
        });
    }
}
