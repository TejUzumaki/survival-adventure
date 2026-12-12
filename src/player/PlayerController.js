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

        // Stamina
        this.maxStamina = 100;
        this.stamina = 100;
        this.staminaDrain = 25; 
        this.staminaRegen = 15; 
        this.isExhausted = false; // Cooldown flag

        this.raycaster = new THREE.Raycaster();
        this.downVector = new THREE.Vector3(0, -1, 0);
        
        this._tempMove = new THREE.Vector3();
        this._tempForward = new THREE.Vector3();
        this._tempRight = new THREE.Vector3();
        this._targetRotation = new THREE.Quaternion();
    }

    update(delta, inputVector, isSprinting) {
        // Jump fix: apply gravity BEFORE the ground check. Previously the
        // ground check ran first in the same frame as jump() and zeroed
        // the freshly-set velocityY, which made the jump feel dead/toggled.
        this._handleGravity(delta);
        this._handleGroundCheck();
        
        const isMoving = inputVector.x !== 0 || inputVector.y !== 0;
        
        // Stamina & Exhaustion Logic
        if (this.isExhausted) {
            this.stamina += this.staminaRegen * delta;
            if (this.stamina >= this.maxStamina) {
                this.isExhausted = false; // Fully recovered
            }
        } else if (isSprinting && isMoving && this.stamina > 0) {
            this.stamina -= this.staminaDrain * delta;
            if (this.stamina <= 0) {
                this.stamina = 0;
                this.isExhausted = true; // Enter cooldown
            }
        } else {
            this.stamina += this.staminaRegen * delta;
            if (this.stamina > this.maxStamina) this.stamina = this.maxStamina;
        }

        const actualSprint = isSprinting && this.stamina > 0 && !this.isExhausted;

        this._handleMovement(delta, inputVector, actualSprint);
        
        if (this.mesh.position.y < -10) {
            this.mesh.position.set(0, 20, 0);
            this.velocityY = 0;
        }
    }

    _handleGroundCheck() {
        const terrainHeight = this.worldGenerator.getHeightAt(this.mesh.position.x, this.mesh.position.z);
        // Small tolerance so a jump impulse lifts us out of range on the
        // very first physics step.
        if (this.isGrounded && this.mesh.position.y <= terrainHeight + 0.05) {
            this.mesh.position.y = terrainHeight;
            this.velocityY = Math.max(0, this.velocityY);
            if (this.velocityY === 0 && !this.isJumping) {
                this.isGrounded = true;
                this.isJumping = false;
            }
        } else {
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
