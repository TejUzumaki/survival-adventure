export class InventorySystem {
    constructor() {
        // 12 slots (null means empty). Starts genuinely empty —
        // no test items shipped to players.
        this.items = new Array(12).fill(null);
    }

    addItem(itemName, amount) {
        // Try to add to existing stack
        for (let i = 0; i < this.items.length; i++) {
            if (this.items[i] && this.items[i].name === itemName) {
                this.items[i].count += amount;
                return true;
            }
        }
        // Find empty slot
        for (let i = 0; i < this.items.length; i++) {
            if (!this.items[i]) {
                this.items[i] = { name: itemName, count: amount };
                return true;
            }
        }
        // No space: caller can show "Inventory full" feedback.
        return false;
    }

    swapItems(index1, index2) {
        const temp = this.items[index1];
        this.items[index1] = this.items[index2];
        this.items[index2] = temp;
    }

    getItems() {
        return this.items;
    }
}
