import * as THREE from 'three';

export class WorldGenerator {
    constructor(scene, assetManager, inventorySystem, audioManager) {
        this.scene = scene;
        this.assetManager = assetManager;
        this.inventorySystem = inventorySystem;
        this.audioManager = audioManager;
        this.terrainSize = 200;
        this.terrainSegments = 150;
        this.terrainMesh = null;
        this.colliders = []; // Store collision data {x, z, radius}

        this.seed = 12345;
        // Resources harvested this session are remembered so a reloaded
        // page does not respawn already-felled trees/rocks (mini persistence).
        this._harvested = new Set(JSON.parse(localStorage.getItem('sa_harvested') || '[]'));

        // Seeded RNG so prop placement is identical every reload
        // (terrain is already fixed-seed; this keeps world consistent).
        let s = this.seed;
        this.rng = () => {
            s = (s * 1103515245 + 12345) & 0x7fffffff;
            return s / 0x7fffffff;
        };
    }

    async generate() {
        this._generateTerrain();
        await this._populateEnvironment();
    }

    _getTerrainHeight(x, z) {
        // Tropical rolling hills with small bumps
        const h1 = Math.sin(x * 0.1) * Math.cos(z * 0.1) * 1.5;
        const h2 = Math.sin(x * 0.05 + z * 0.05) * 1.0;
        const h3 = Math.sin(x * 0.5) * Math.cos(z * 0.5) * 0.2; // Small bumps
        return (h1 + h2 + h3) * 0.5;
    }

    _generateTerrain() {
        const geo = new THREE.PlaneGeometry(this.terrainSize, this.terrainSize, this.terrainSegments, this.terrainSegments);
        geo.rotateX(-Math.PI / 2);

        const pos = geo.attributes.position;
        const colors = new Float32Array(pos.count * 3);

        const colorTop = new THREE.Color(0x4a7a3a); // Lush green
        const colorBottom = new THREE.Color(0x3a5f2a); // Darker green

        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = pos.getZ(i);
            const y = this._getTerrainHeight(x, z);
            pos.setY(i, y);

            // Add color variation based on height
            const mixedColor = colorBottom.clone().lerp(colorTop, (y + 1.5) / 3.0);
            colors[i * 3] = mixedColor.r;
            colors[i * 3 + 1] = mixedColor.g;
            colors[i * 3 + 2] = mixedColor.b;
        }

        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geo.computeVertexNormals();

        const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: false });
        this.terrainMesh = new THREE.Mesh(geo, mat);
        this.terrainMesh.receiveShadow = true;
        this.scene.add(this.terrainMesh);
    }

    // Called by Game after ResourceSystem exists; registration then
    // flows through here so harvesting works on placed trees/rocks.
    setResourceSystem(resourceSystem) {
        this.resourceSystem = resourceSystem;
    }

    // Nearest already-registered resource mesh within propRange — props
    // spawned close to a tree/rock are parented to it (see placeAsset).
    _findHostForResourceAt(x, z, propRange = 2.0) {
        if (!this.resourceSystem) return null;
        let best = null, bestDist = propRange;
        for (const res of this.resourceSystem.resources) {
            if (res.userData.isFalling) continue;
            const dx = res.position.x - x, dz = res.position.z - z;
            const d = Math.sqrt(dx * dx + dz * dz);
            if (d < bestDist) { bestDist = d; best = res; }
        }
        return best;
    }

    async _populateEnvironment() {
        const assetsToLoad = [
            'CommonTree_1.gltf', 'CommonTree_2.gltf', 'CommonTree_3.gltf',
            'Pine_1.gltf', 'Pine_2.gltf',
            'Rock_Medium_1.gltf', 'Rock_Medium_2.gltf',
            'Bush_Common.gltf', 'Bush_Common_Flowers.gltf',
            'Mushroom_Common.gltf', 'Mushroom_Laetiporus.gltf',
            'Fern_1.gltf', 'Grass_Common_Tall.gltf', 'Pebble_Round_1.gltf'
        ];

        const loadedAssets = [];
        for (const assetName of assetsToLoad) {
            try {
                const path = `/assets/environment/glTF/${assetName}`;
                const gltf = await this.assetManager.loadGLTF(path, assetName);
                loadedAssets.push({ name: assetName, scene: gltf.scene });
            } catch (e) {
                console.warn(`Failed to load ${assetName}`, e);
            }
        }

        // Helper to add asset, register collider, and register as a
        // harvestable resource (trees -> 'tree', rocks -> 'rock').
        // Non-collider props placed near a resource become its children so
        // they fall/vanish together with it (no floating mushrooms when a
        // tree is chopped).
        const placeAsset = (asset, x, z, scale, resourceType = null) => {
            const clone = asset.scene.clone();
            const y = this._getTerrainHeight(x, z);

            clone.position.set(x, y, z);
            clone.rotation.y = this.rng() * Math.PI * 2;
            clone.scale.set(scale, scale, scale);

            clone.traverse(o => {
                if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
            });

            if (!resourceType) {
                const host = this._findHostForResourceAt(x, z);
                if (host) {
                    // Attach as child: follows the host when it falls.
                    const local = clone.position.clone().sub(host.position);
                    clone.position.copy(local);
                    host.add(clone);
                    return clone;
                }
            }

            this.scene.add(clone);

            if (resourceType) {
                const radius = scale * 1.0;
                const key = `${resourceType}:${x.toFixed(1)},${z.toFixed(1)}`;

                if (this._harvested.has(key)) {
                    // Already felled in a previous session: do not respawn.
                    this.scene.remove(clone);
                    return null;
                }

                this.colliders.push({ x, z, radius, resourceKey: key });
                if (this.resourceSystem) {
                    this.resourceSystem.registerResource(clone, resourceType);
                }
                return clone;
            }
            return clone;
        };

        const treeAssets = loadedAssets.filter(a => a.name.includes('CommonTree') || a.name.includes('Pine'));

        // Create dense forest clusters (each cluster picks its own random
        // tree type instead of always the first one).
        for (let i = 0; i < 10; i++) {
            const centerX = (this.rng() - 0.5) * 150;
            const centerZ = (this.rng() - 0.5) * 150;
            const treeType = treeAssets.length > 0
                ? treeAssets[Math.floor(this.rng() * treeAssets.length)]
                : null;

            if (treeType) {
                for (let j = 0; j < 8; j++) {
                    const offsetX = (this.rng() - 0.5) * 20;
                    const offsetZ = (this.rng() - 0.5) * 20;
                    const x = centerX + offsetX;
                    const z = centerZ + offsetZ;
                    const scale = 0.8 + this.rng() * 0.6;
                    placeAsset(treeType, x, z, scale, 'tree');
                }

                // Add bushes and ferns around trees
                const undergrowth = loadedAssets.filter(a => a.name.includes('Bush') || a.name.includes('Fern'));
                undergrowth.forEach(plant => {
                    for (let k = 0; k < 5; k++) {
                        const x = centerX + (this.rng() - 0.5) * 25;
                        const z = centerZ + (this.rng() - 0.5) * 25;
                        placeAsset(plant, x, z, 0.8 + this.rng() * 0.4, null);
                    }
                });
            }
        }

        // Scatter Rocks, Mushrooms, and Pebbles randomly
        const rocks = loadedAssets.filter(a => a.name.includes('Rock_Medium'));
        const mushrooms = loadedAssets.filter(a => a.name.includes('Mushroom'));
        const pebbles = loadedAssets.filter(a => a.name.includes('Pebble'));
        const grass = loadedAssets.filter(a => a.name.includes('Grass'));

        for (let i = 0; i < 40; i++) {
            const x = (this.rng() - 0.5) * 180;
            const z = (this.rng() - 0.5) * 180;

            if (rocks.length > 0) placeAsset(rocks[Math.floor(this.rng() * rocks.length)], x, z, 0.8 + this.rng() * 0.6, 'rock');
            if (mushrooms.length > 0) placeAsset(mushrooms[Math.floor(this.rng() * mushrooms.length)], x + 1, z + 1, 0.5 + this.rng() * 0.3, null);
            if (pebbles.length > 0) placeAsset(pebbles[Math.floor(this.rng() * pebbles.length)], x - 1, z - 1, 0.3 + this.rng() * 0.2, null);
            if (grass.length > 0) placeAsset(grass[Math.floor(this.rng() * grass.length)], x + 2, z - 1, 0.6 + this.rng() * 0.4, null);
        }
    }

    getHeightAt(x, z) {
        return this._getTerrainHeight(x, z);
    }
}
