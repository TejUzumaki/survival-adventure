// Save system: stores full game snapshots in localStorage under
// 'sa_saves' (array of up to 6 slots). Each save records the timestamp
// (date + time + weekday) shown in the load-save grid, plus everything
// needed to restore a run: player position/rotation, camera orbit,
// inventory items, equipped tool, harvested-resource keys.
const SAVE_KEY = 'sa_saves';
const MAX_SAVES = 6;

export class SaveSystem {
    static listSaves() {
        try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '[]'); }
        catch (e) { return []; }
    }

    static _writeSaves(list) {
        localStorage.setItem(SAVE_KEY, JSON.stringify(list));
    }

    // Build the save payload from live game references.
    static captureSave({ player, playerController, cameraController, inventorySystem, equipmentSystem, worldGenerator }) {
        return {
            id: Date.now(),
            savedAt: Date.now(),
            player: {
                x: player.position.x,
                y: player.position.y,
                z: player.position.z,
                rotY: player.rotation.y
            },
            stamina: playerController?.stamina ?? 100,
            health: playerController?.health ?? 100,
            camera: cameraController
                ? {
                    theta: cameraController.spherical.theta,
                    phi: cameraController.spherical.phi,
                    distance: cameraController.targetDistance
                }
                : null,
            inventory: (inventorySystem?.getItems() || []).map(item =>
                item ? { name: item.name, count: item.count } : null),
            equippedTool: equipmentSystem?.getCurrentTool() || null,
            harvested: [...(worldGenerator?._harvested || [])]
        };
    }

    // Prepend the new save, cap the list, persist, return the saved slot.
    static save(slot) {
        const list = SaveSystem.listSaves();
        list.unshift(slot);
        while (list.length > MAX_SAVES) list.pop();
        SaveSystem._writeSaves(list);
        return slot;
    }

    static deleteSave(id) {
        const list = SaveSystem.listSaves().filter(s => s.id !== id);
        SaveSystem._writeSaves(list);
    }

    // "Dec 13, 2026" style date label for the load grid.
    static dateLabel(timestamp) {
        return new Date(timestamp).toLocaleDateString(undefined,
            { year: 'numeric', month: 'short', day: 'numeric' });
    }

    // "14:35" style time label.
    static timeLabel(timestamp) {
        return new Date(timestamp).toLocaleTimeString(undefined,
            { hour: '2-digit', minute: '2-digit' });
    }

    // Weekday name ("Saturday") — the "day" the game was played.
    static dayLabel(timestamp) {
        return new Date(timestamp).toLocaleDateString(undefined, { weekday: 'long' });
    }

    static summary(slot) {
        let wood = 0, stone = 0;
        (slot.inventory || []).forEach(i => {
            if (!i) return;
            if (i.name === 'wood') wood = i.count;
            if (i.name === 'stone') stone = i.count;
        });
        return { wood, stone };
    }
}
