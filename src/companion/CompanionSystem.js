import * as THREE from 'three';
import { AnimationController } from '../player/AnimationController.js';

// Menu-only companion: no follow logic, no game-loop cost. Stands next to
// the player in the start-menu background and plays its idle animation.
// (In-game companion is removed; it will return later as a craftable
// entity the player builds from metal.)
export class CompanionSystem {
    constructor(companionMesh, animations) {
        this.companion = companionMesh;
        this.animationController = new AnimationController(companionMesh, animations);
    }

    placeNear(playerMesh, worldGenerator) {
        this.companion.position.set(
            playerMesh.position.x + 0.9,
            worldGenerator.getHeightAt(playerMesh.position.x + 0.9, playerMesh.position.z + 0.6),
            playerMesh.position.z + 0.6
        );
        this.companion.rotation.y = Math.PI * 0.12; // face slightly toward the camera
    }

    update(delta) {
        this.animationController.update(delta, { isMoving: false, isSprinting: false, isJumping: false });
    }

    dispose() {
        this.companion.parent?.remove(this.companion);
    }
}
