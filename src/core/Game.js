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
import { StartMenu } from '../ui/StartMenu.js';
import { SettingsPanel } from '../ui/SettingsPanel.js';
import { LeafParticles } from '../ui/LeafParticles.js';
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
        this.mobileControls = null;
        this.hud = null;
        this.inventoryUI = null;
        this.startMenu = null;
        this.settingsPanel = null;
        this.worldGenerator = null;
        this.equipmentSystem = null;
        this.resourceSystem = null;
        this.inventorySystem = null;
        this.audioManager = null;

        // menu-mode companion (menu background only, removed in gameplay)
        this.menuCompanion = null;

        this.clock = new THREE.Clock();
        this.isRunning = false;
        this.state = 'loading'; // loading -> menu -> game
        this.delta = 0;
        this.timeStep = 1 / 60;
        this.maxSubSteps = 5;

        // Slow orbit camera angle for the menu background
        this.menuCamAngle = 0.6;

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

        this.inventorySystem = new InventorySystem();
        this.hud = new HUD(this.container);
        this.inventoryUI = new InventoryUI(this.container);

        this.worldGenerator = new WorldGenerator(this.sceneManager.scene, this.assetManager, this.inventorySystem, this.audioManager);
        this.resourceSystem = new ResourceSystem(this.sceneManager.scene, null, null, this.inventorySystem, this.audioManager);
        this.worldGenerator.setResourceSystem(this.resourceSystem);

        this.setLoadProgress(0.05, 'Generating world...');
        await this.worldGenerator.generate();
        this._scatterLoadingFloats();
        this.setLoadProgress(0.35, 'Loading characters...');

        await this.loadInitialAssets();
        await this._setupMenu();

        window.addEventListener('game_jump', () => {
            if (this.state === 'game') this.playerController?.jump();
        });
        window.addEventListener('game_inventory', () => this.inventoryUI.toggle());
        window.addEventListener('resize', this.onResize);
        window.addEventListener('contextmenu', e => e.preventDefault());

        window.addEventListener('inventory_swap', (e) => {
            this.inventorySystem.swapItems(e.detail.a, e.detail.b);
            this.inventoryUI.update(this.inventorySystem.getItems());
        });

        window.addEventListener('inventory_full', () => {
            this.hud.showToast('Inventory full!');
        });
    }

    async loadInitialAssets() {
        try {
            const playerGltf = await this.assetManager.loadGLTF('/assets/characters/UAL1_Standard_RM.glb', 'player');
            this.setLoadProgress(0.6, 'Preparing player...');
            this.player = playerGltf.scene;
            AssetManager.setupShadows(this.player);
            this.sceneManager.add(this.player);
            this.player.position.y = this.worldGenerator.getHeightAt(0, 0);
            this.player.rotation.y = Math.PI; // face the camera in the menu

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
            // Menu-only companion (no follow system, no per-frame cost in game)
            this.menuCompanion = new CompanionSystem(this.companion, companionGltf.animations);
            this.menuCompanion.placeNear(this.player, this.worldGenerator);
        } catch (error) {
            console.error("Failed to load initial assets", error);
            this.setLoadProgress(1, 'Failed to load assets');
        }
    }

    // ---- Menu ----------------------------------------------------------

    async _setupMenu() {
        this._setGameplayUIVisible(false);

        this.leafParticles = new LeafParticles(this.container);

        this.startMenu = new StartMenu(this.container, {
            onNewGame: () => this._startNewGame(),
            onLoadSave: () => this.hud.showToast('No save data yet'),
            onSettings: () => this.settingsPanel.toggle()
        });

        this.mobileControls = new MobileControls(this.container, this.audioManager);
        this.mobileControls.setVisible(false);

        this.settingsPanel = new SettingsPanel(this.container, { mobileControls: this.mobileControls });

        this.state = 'menu';
        this.hideLoadingScreen();
    }

    async _startNewGame() {
        // Enter fullscreen on the user gesture that started the game.
        try {
            const el = document.documentElement;
            if (!document.fullscreenElement && el.requestFullscreen) {
                await el.requestFullscreen({ navigationUI: 'hide' });
            } else if (!document.fullscreenElement && el.webkitRequestFullscreen) {
                el.webkitRequestFullscreen();
            }
        } catch (e) {
            console.warn('Fullscreen request rejected (needs user gesture):', e.message);
        }

        this.state = 'starting';

        // Clean menu-only scenery
        this.leafParticles?.dispose();
        this.startMenu?.dispose();
        this.menuCompanion?.dispose();
        this.menuCompanion = null;

        // Player turns forward for gameplay
        this.player.rotation.y = 0;

        // Camera controller takes over from the menu orbit
        this.cameraController = new CameraController(this.camera, this.container, this.player, this.worldGenerator);

        this.mobileControls.setVisible(true);
        this._setGameplayUIVisible(true);

        this.state = 'game';
        this.hud.showTool('Tap TOOL to equip the axe');
    }

    _setGameplayUIVisible(visible) {
        this.hud.setVisible?.(visible);
        this.inventoryUI.element.style.display = 'none';
        this.inventoryUI.isOpen = false;
    }

    // ---- Loading screen helpers ----------------------------------------

    // Scatter existing PNGs from the environment pack around the loading
    // screen with varying opacity — soft moss/leaf/foliage look.
    _scatterLoadingFloats() {
        const host = document.getElementById('loading-floats');
        if (!host) return;
        const pngs = ['Grass.png', 'Flowers.png', 'Leaves_TwistedTree.png', 'Bark_NormalTree.png'];
        const count = 8;
        for (let i = 0; i < count; i++) {
            const img = document.createElement('img');
            img.src = `/assets/environment/glTF/${pngs[i % pngs.length]}`;
            img.style.left = `${5 + Math.random() * 85}%`;
            img.style.top = `${5 + Math.random() * 85}%`;
            const size = 60 + Math.random() * 120;
            img.style.width = `${size}px`;
            img.style.height = 'auto';
            img.style.opacity = `${0.08 + Math.random() * 0.2}`;
            img.style.animationDuration = `${7 + Math.random() * 8}s`;
            img.style.animationDelay = `${-Math.random() * 8}s`;
            host.appendChild(img);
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
            setTimeout(() => screen.remove(), 700);
        }
    }

    _attachResourceTargets() {
        if (this.resourceSystem) {
            this.resourceSystem.player = this.player;
            this.resourceSystem.worldGenerator = this.worldGenerator;
        }
    }

    // ---- Loop ------------------------------------------------------------

    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.clock.start();
        requestAnimationFrame(this.animate);
    }

    stop() { this.isRunning = false; }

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

            if (this.state === 'game' && this.fps < 30) {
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

        if (this.state === 'menu') {
            this._updateMenuScene(delta);
            return;
        }

        if (this.state !== 'game') return;

        // ---- Gameplay ----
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
                const actualSprint = isSprinting && this.playerController.stamina > 0 && !this.playerController.isExhausted;
                this.animationController.update(delta, {
                    isMoving: this.inputManager.isMoving(),
                    isSprinting: actualSprint,
                    isJumping: this.playerController.isJumping
                });
            }
        }

        if (this.resourceSystem) this.resourceSystem.update(delta);

        this.hud.update(this.inventorySystem.getItems(), this.playerController.stamina, this.fps,
            this.playerController.isExhausted);
        if (this.inventoryUI.isOpen) {
            this.inventoryUI.update(this.inventorySystem.getItems());
        }
    }

    // Slow orbit around the idle player + companion for the menu backdrop.
    _updateMenuScene(delta) {
        this.menuCamAngle += delta * 0.08;

        const px = this.player.position.x, pz = this.player.position.z;
        const py = this.worldGenerator.getHeightAt(px, pz);
        const radius = 4.5;
        const height = py + 2.2;

        this.camera.position.set(
            px + Math.sin(this.menuCamAngle) * radius,
            height,
            pz + Math.cos(this.menuCamAngle) * radius
        );
        this.camera.lookAt(px, py + 1.1, pz);

        if (this.animationController) {
            this.animationController.update(delta, { isMoving: false, isSprinting: false, isJumping: false });
        }
        this.menuCompanion?.update(delta);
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
