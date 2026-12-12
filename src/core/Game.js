import * as THREE from 'three';
import { AssetManager } from './AssetManager.js';
import { SceneManager } from './SceneManager.js';
import { InputManager } from './InputManager.js';
import { PlayerController } from '../player/PlayerController.js';
import { AnimationController } from '../player/AnimationController.js';
import { CameraController } from '../camera/CameraController.js';
import { CompanionSystem } from '../companion/CompanionSystem.js';
import { MobileControls } from '../ui/MobileControls.js';
import { HUD } from '../ui/HUD.js';
import { InventoryUI } from '../ui/InventoryUI.js';
import { WorldGenerator } from '../world/WorldGenerator.js';
import { EquipmentSystem } from '../inventory/EquipmentSystem.js';
import { ResourceSystem } from '../resources/ResourceSystem.js';
import { InventorySystem } from '../inventory/InventorySystem.js';
import { AudioManager } from '../audio/AudioManager.js';

export class Game {
    constructor() {
        this.container = document.getElementById('game-container');
        this.uiOverlay = document.getElementById('ui-overlay');

        this.renderer = null;
        this.camera = null;

        this.sceneManager = null;
        this.assetManager = null;
        this.inputManager = null;
        this.playerController = null;
        this.animationController = null;
        this.cameraController = null;
        this.companionSystem = null;
        this.mobileControls = null;
        this.hud = null;
        this.inventoryUI = null;
        this.worldGenerator = null;
        this.equipmentSystem = null;
        this.resourceSystem = null;
        this.inventorySystem = null;
        this.audioManager = null;

        this.clock = new THREE.Clock();
        this.isRunning = false;
        this.delta = 0;
        this.timeStep = 1 / 60;
        this.maxSubSteps = 5;

        this.fps = 60;
        this.frames = 0;
        this.prevTime = performance.now();
        this.lowFpsTimer = 0;

        this.animate = this.animate.bind(this);
        this.onResize = this.onResize.bind(this);
    }

    async init() {
        this.renderer = new THREE.WebGLRenderer({
            antialias: false, powerPreference: 'high-performance', stencil: false, depth: true
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.container.appendChild(this.renderer.domElement);

        this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.set(0, 5, 10);

        this.sceneManager = new SceneManager();
        this.assetManager = new AssetManager();
        this.inputManager = new InputManager(this.container);

        this.audioManager = new AudioManager();
        this.audioManager.init();

        this.mobileControls = new MobileControls(this.container, this.audioManager);

        this.inventorySystem = new InventorySystem();
        this.hud = new HUD(this.container);
        this.inventoryUI = new InventoryUI(this.container);

        this.worldGenerator = new WorldGenerator(this.sceneManager.scene, this.assetManager, this.inventorySystem, this.audioManager);

        // ResourceSystem created early; player and worldGenerator are
        // attached as soon as they exist (see _attachResourceTargets).
        this.resourceSystem = new ResourceSystem(this.sceneManager.scene, null, null, this.inventorySystem, this.audioManager);
        this.worldGenerator.setResourceSystem(this.resourceSystem);

        this.setLoadProgress(0.05, 'Generating world...');
        await this.worldGenerator.generate();
        this.setLoadProgress(0.35, 'Loading characters...');

        await this.loadInitialAssets();

        window.addEventListener('game_jump', () => this.playerController?.jump());
        window.addEventListener('resize', this.onResize);
        window.addEventListener('contextmenu', e => e.preventDefault());

        // Listen for inventory swaps
        window.addEventListener('inventory_swap', (e) => {
            this.inventorySystem.swapItems(e.detail.a, e.detail.b);
            this.inventoryUI.update(this.inventorySystem.getItems());
        });

        // Listen for inventory-full feedback from ResourceSystem
        window.addEventListener('inventory_full', () => {
            this.hud.showToast('Inventory full!');
        });

        this.hideLoadingScreen();
    }

    async loadInitialAssets() {
        try {
            const playerGltf = await this.assetManager.loadGLTF('/assets/characters/UAL1_Standard_RM.glb', 'player');
            this.setLoadProgress(0.6, 'Preparing player...');
            this.player = playerGltf.scene;
            AssetManager.setupShadows(this.player);
            this.sceneManager.add(this.player);
            this.player.position.y = this.worldGenerator.getHeightAt(0, 0);

            this.animationController = new AnimationController(this.player, playerGltf.animations);
            this.playerController = new PlayerController(this.sceneManager.scene, this.camera, this.player, this.worldGenerator);
            this.equipmentSystem = new EquipmentSystem(this.player, this.assetManager);

            this._attachResourceTargets();

            this.setLoadProgress(0.85, 'Loading companion...');
            const companionGltf = await this.assetManager.loadGLTF('/assets/characters/RobotExpressive (1).glb', 'companion');
            this.companion = companionGltf.scene;
            this.companion.scale.set(0.15, 0.15, 0.15);
            AssetManager.setupShadows(this.companion);
            this.sceneManager.add(this.companion);

            this.cameraController = new CameraController(this.camera, this.container, this.player, this.worldGenerator);
            this.companionSystem = new CompanionSystem(this.companion, companionGltf.animations, this.player, this.worldGenerator);
        } catch (error) {
            console.error("Failed to load initial assets", error);
            this.setLoadProgress(1, 'Failed to load assets');
        }
    }

    _attachResourceTargets() {
        // ResourceSystem needs the live player and world generator for
        // harvesting (find nearby resource, remove its collider on fall).
        if (this.resourceSystem) {
            this.resourceSystem.player = this.player;
            this.resourceSystem.worldGenerator = this.worldGenerator;
        }
    }

    setLoadProgress(fraction, label) {
        const fill = document.getElementById('loading-fill');
        const text = document.getElementById('loading-text');
        const pct = Math.round(fraction * 100);
        if (fill) fill.style.width = `${pct}%`;
        if (text) text.textContent = label ? `${label} ${pct}%` : `Loading... ${pct}%`;
    }

    hideLoadingScreen() {
        const screen = document.getElementById('loading-screen');
        if (screen) {
            screen.classList.add('hidden');
            setTimeout(() => screen.remove(), 600);
        }
    }

    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.clock.start();
        requestAnimationFrame(this.animate);
    }

    stop() {
        this.isRunning = false;
    }

    animate() {
        if (!this.isRunning) return;
        requestAnimationFrame(this.animate);

        let frameDelta = this.clock.getDelta();
        if (frameDelta > 0.25) frameDelta = 0.25;

        this.delta += frameDelta;

        let subSteps = 0;
        while (this.delta >= this.timeStep && subSteps < this.maxSubSteps) {
            this.update(this.timeStep);
            this.delta -= this.timeStep;
            subSteps++;
        }

        this.render();
    }

    update(delta) {
        this.frames++;
        const now = performance.now();
        if (now >= this.prevTime + 1000) {
            this.fps = Math.round((this.frames * 1000) / (now - this.prevTime));
            this.prevTime = now;
            this.frames = 0;

            if (this.fps < 30) {
                this.lowFpsTimer += 1;
                if (this.lowFpsTimer >= 2 && this.renderer.getPixelRatio() > 1) {
                    console.warn("Low FPS detected. Lowering pixel ratio.");
                    this.renderer.setPixelRatio(1);
                    this.lowFpsTimer = 0;
                }
            } else {
                this.lowFpsTimer = 0;
            }
        }

        if (this.cameraController) this.cameraController.update(delta);

        if (this.playerController && this.inputManager) {
            const moveVector = this.inputManager.getMovementVector();
            const isSprinting = this.mobileControls.isPressed('sprint');

            if (this.mobileControls.consumePress('action')) {
                const currentTool = this.equipmentSystem.getCurrentTool();
                let nextTool = null;
                let nextLabel = 'Empty hands';
                if (currentTool === null) { nextTool = 'axe'; nextLabel = 'Axe equipped'; }
                else if (currentTool === 'axe') { nextTool = 'pickaxe'; nextLabel = 'Pickaxe equipped'; }
                else { nextTool = null; nextLabel = 'Empty hands'; }

                const equipPromise = nextTool
                    ? this.equipmentSystem.equip(nextTool)
                    : Promise.resolve(this.equipmentSystem.unequip());
                equipPromise.then(() => this.hud?.showTool(nextLabel)).catch(() => {});
            }

            if (this.mobileControls.consumePress('gather')) {
                const equippedTool = this.equipmentSystem.getCurrentTool();
                this.animationController.triggerAttack();

                setTimeout(() => {
                    this.resourceSystem?.harvest(equippedTool);
                }, 300);
            }

            this.playerController.update(delta, moveVector, isSprinting);

            if (this.animationController) {
                // Pass actual sprint state to animations to prevent stutter
                const actualSprint = isSprinting && this.playerController.stamina > 0 && !this.playerController.isExhausted;
                this.animationController.update(delta, {
                    isMoving: this.inputManager.isMoving(),
                    isSprinting: actualSprint,
                    isJumping: this.playerController.isJumping
                });
            }
        }

        if (this.companionSystem) this.companionSystem.update(delta);
        if (this.resourceSystem) this.resourceSystem.update(delta);

        this.hud.update(this.inventorySystem.getItems(), this.playerController.stamina, this.fps,
            this.playerController.isExhausted);
        if (this.inventoryUI.isOpen) {
            this.inventoryUI.update(this.inventorySystem.getItems());
        }
    }

    render() {
        if (this.renderer && this.sceneManager && this.camera) {
            this.renderer.render(this.sceneManager.scene, this.camera);
        }
    }

    onResize() {
        const width = window.innerWidth;
        const height = window.innerHeight;
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height);
    }
}
