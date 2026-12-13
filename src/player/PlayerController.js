import * as THREE from 'three';

export class PlayerController {
    constructor(scene, camera, mesh, worldGenerator) {
        this.scene = scene;
        this.camera = camera;
        this.mesh = mesh;
        this.worldGenerator = worldGenerator;

        this.walkSpeed = 5.5;
        this.sprintSpeed = 9.0;
        this.rotationSpeed = 15.0;
        this.gravity = -20.0;
        this.jumpForce = 8.0;
        this.isGrounded = true;
        this.velocityY = 0;
        this.isJumping = false;

        // Health (shown as the red HUD bar; damage sources to come)
        this.maxHealth = 100;
        this.health = 100;

        // Stamina
        this.maxStamina = 100;
        this.stamina = 100;
        this.staminaDrain = 8;           // was 25: sprint now lasts ~12.5s vs 4s
        this.staminaRegenStanding = 150; // 10x the old 15 — refills in ~0.7s when still
        this.staminaRegenWalking = 60;   // slower when moving; still 4x the old rate
        this.staminaRegenExhausted = 30; // exhausted cooldown: deliberate recovery
        this.isExhausted = false; // Cooldown flag

        this.raycaster = new THREE.Raycaster();
        this.downVector = new THREE.Vector3(0, -1, 0);

        this._tempMove = new THREE.Vector3();
        this._tempForward = new THREE.Vector3();
        this._tempRight = new THREE.Vector3();
        this._targetRotation = new THREE.Quaternion();
    }

    update(delta, inputVector, isSprinting) {
        // Order matters: gravity moves us first, then the ground check
        // resolves penetration in the SAME frame, so a falling player
        // lands on the surface instead of tunneling through it.
        this._handleGravity(delta);
        this._handleGroundCheck();

        const isMoving = inputVector.x !== 0 || inputVector.y !== 0;

        // Stamina & Exhaustion Logic — regen depends on what the player
        // is doing: standing still recovers fastest, walking recovers at
        // an intermediate rate, sprinting drains. Exhausted forces a
        // slower cooldown recovery before sprinting is allowed again.
        if (this.isExhausted) {
            this.stamina += this.staminaRegenExhausted * delta;
            if (this.stamina >= this.maxStamina) {
                this.stamina = this.maxStamina;
                this.isExhausted = false; // Fully recovered
            }
        } else if (isSprinting && isMoving && this.stamina > 0) {
            this.stamina -= this.staminaDrain * delta;
            if (this.stamina <= 0) {
                this.stamina = 0;
                this.isExhausted = true; // Enter cooldown
            }
        } else {
            const rate = isMoving ? this.staminaRegenWalking : this.staminaRegenStanding;
            this.stamina += rate * delta;
            if (this.stamina > this.maxStamina) this.stamina = this.maxStamina;
        }

        const actualSprint = isSprinting && this.stamina > 0 && !this.isExhausted;

        this._handleMovement(delta, inputVector, actualSprint);

        if (this.mesh.position.y < -10) {
            this.mesh.position.set(0, 20, 0);
            this.velocityY = 0;
        }
    }

    // Landing fix: the old check required isGrounded to already be true,
    // but jump() sets it false — so an airborne player could never land
    // and fell through the terrain. Now we land whenever we are at/below
    // the surface while moving downward (or resting on it), regardless of
    // the previous grounded flag.
    _handleGroundCheck() {
        const terrainHeight = this.worldGenerator.getHeightAt(this.mesh.position.x, this.mesh.position.z);

        if (this.mesh.position.y <= terrainHeight + 0.05 && this.velocityY <= 0) {
            // Solid ground: snap to the surface and stand on it.
            this.mesh.position.y = terrainHeight;
            this.velocityY = 0;
            this.isGrounded = true;
            this.isJumping = false; // animation returns to idle/walk
        } else if (this.mesh.position.y > terrainHeight + 0.05) {
            this.isGrounded = false;
        }
    }

    _handleGravity(delta) {
        if (!this.isGrounded) {
            this.velocityY += this.gravity * delta;
            this.mesh.position.y += this.velocityY * delta;
        }
    }

    jump() {
        if (this.isGrounded && !this.isJumping) {
            this.velocityY = this.jumpForce;
            this.isGrounded = false;
            this.isJumping = true;
        }
    }

    _handleMovement(delta, inputVector, isSprinting) {
        const speed = isSprinting ? this.sprintSpeed : this.walkSpeed;

        this.camera.getWorldDirection(this._tempForward);
        this._tempForward.y = 0;
        this._tempForward.normalize();

        this._tempRight.crossVectors(this._tempForward, this.mesh.up).normalize();

        this._tempMove.set(0, 0, 0);
        this._tempMove.addScaledVector(this._tempForward, -inputVector.y);
        this._tempMove.addScaledVector(this._tempRight, inputVector.x);

        if (this._tempMove.lengthSq() > 0) {
            this._tempMove.normalize();

            const playerRadius = 0.5;

            // Slide along obstacles: try full move first; if blocked, try
            // X-only and Z-only steps so the player glides around trees
            // instead of sticking dead against them.
            const tryMove = (nx, nz) => {
                for (const collider of this.worldGenerator.colliders) {
                    const dx = nx - collider.x;
                    const dz = nz - collider.z;
                    const distSq = dx * dx + dz * dz;
                    const minDist = collider.radius + playerRadius;
                    if (distSq < minDist * minDist) return false;
                }
                return true;
            };

            const nextX = this.mesh.position.x + this._tempMove.x * speed * delta;
            const nextZ = this.mesh.position.z + this._tempMove.z * speed * delta;

            if (tryMove(nextX, nextZ)) {
                this.mesh.position.x = nextX;
                this.mesh.position.z = nextZ;
            } else {
                const slideX = this.mesh.position.x + this._tempMove.x * speed * delta;
                const slideZ = this.mesh.position.z + this._tempMove.z * speed * delta;
                if (tryMove(slideX, this.mesh.position.z)) this.mesh.position.x = slideX;
                if (tryMove(this.mesh.position.x, slideZ)) this.mesh.position.z = slideZ;
            }

            const targetAngle = Math.atan2(this._tempMove.x, this._tempMove.z);
            this._targetRotation.setFromEuler(new THREE.Euler(0, targetAngle, 0, 'YXZ'));
            this.mesh.quaternion.slerp(this._targetRotation, this.rotationSpeed * delta);
        }
    }
}
