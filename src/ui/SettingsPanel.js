import { Icons } from './UIIcons.js';
import { LayoutEditor } from './LayoutEditor.js';

// Settings panel: full-screen overlay with tabs.
//  - Layout tab: "EDIT ON GAME SCREEN" launches the fullscreen layout
//    editor where the REAL game buttons are dragged directly on the game
//    view (no more tiny rectangle with mirror dots).
//  - Map tab: toggle minimap view mode (placeholder for later map render).
export class SettingsPanel {
    constructor(container, { mobileControls, layoutEditor, onClose }) {
        this.container = container;
        this.mobileControls = mobileControls;
        this.layoutEditor = layoutEditor;
        this.onClose = onClose;
        this.isOpen = false;

        this.element = document.createElement('div');
        this.element.id = 'settings-panel';
        this.element.innerHTML = `
            <div class="settings-box">
                <h2 class="settings-title">SETTINGS</h2>
                <div class="settings-tabs">
                    <button class="settings-tab active" data-tab="layout">Layout</button>
                    <button class="settings-tab" data-tab="map">Map View</button>
                </div>

                <div class="settings-body" data-page="layout">
                    <p class="settings-hint">Arrange the game buttons on the real game screen. Presets are stored on this device.</p>
                    <div class="settings-actions">
                        <button class="menu-btn small" id="btn-edit-layout"><span class="btn-icon" data-icon="move"></span><span>EDIT ON GAME SCREEN</span></button>
                    </div>
                    <div class="preset-row">
                        <input type="text" id="preset-name" placeholder="Preset name" maxlength="24">
                        <button class="menu-btn small" id="btn-save-preset"><span class="btn-icon" data-icon="save"></span><span>SAVE PRESET</span></button>
                    </div>
                    <div id="preset-list"></div>
                </div>

                <div class="settings-body" data-page="map" style="display:none">
                    <p class="settings-hint">Choose how the map is shown during the game.</p>
                    <div class="map-options">
                        <button class="map-option active" data-map="none"><span class="btn-icon" data-icon="x"></span><span>Hidden</span></button>
                        <button class="map-option" data-map="minimap"><span class="btn-icon" data-icon="map"></span><span>Minimap (corner)</span></button>
                        <button class="map-option" data-map="full"><span class="btn-icon" data-icon="mountain"></span><span>Full map</span></button>
                    </div>
                </div>

                <button class="menu-btn small" id="btn-close-settings"><span class="btn-icon" data-icon="x"></span><span>CLOSE</span></button>
            </div>
        `;
        container.appendChild(this.element);

        this._fillIcons();
        this._bindTabs();
        this._bindLayout();
        this._bindMap();
        this.element.querySelector('#btn-close-settings').addEventListener('click', () => this.close());
    }

    async _fillIcons() {
        this.element.querySelectorAll('.btn-icon').forEach(async (el) => {
            await Icons.set(el, el.dataset.icon);
        });
    }

    _bindTabs() {
        const tabs = this.element.querySelectorAll('.settings-tab');
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                tabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                this.element.querySelectorAll('.settings-body').forEach(page => {
                    page.style.display = page.dataset.page === tab.dataset.tab ? 'block' : 'none';
                });
            });
        });
    }

    // ---- Layout --------------------------------------------------------

    _bindLayout() {
        // Launch the fullscreen editor with the real buttons.
        this.element.querySelector('#btn-edit-layout').addEventListener('click', () => {
            this.close();
            this.layoutEditor?.begin();
        });

        // Save CURRENT on-screen arrangement (from last edit session) as preset.
        this.element.querySelector('#btn-save-preset').addEventListener('click', () => {
            const name = this.element.querySelector('#preset-name').value.trim() || 'preset';
            const presets = this._loadPresets();
            presets[name] = this.mobileControls.collectLayout();
            localStorage.setItem('sa_layout_presets', JSON.stringify(presets));
            this.element.querySelector('#preset-name').value = '';
            this._renderPresetList();
        });

        this._renderPresetList();
    }

    _loadPresets() {
        try { return JSON.parse(localStorage.getItem('sa_layout_presets') || '{}'); }
        catch (e) { return {}; }
    }

    _renderPresetList() {
        const listEl = this.element.querySelector('#preset-list');
        const presets = this._loadPresets();
        listEl.innerHTML = '';
        Object.keys(presets).forEach(name => {
            const row = document.createElement('div');
            row.className = 'preset-item';
            row.innerHTML = `<span class="preset-name">${name}</span>
                <button class="preset-apply">APPLY</button>
                <button class="preset-del">✕</button>`;
            row.querySelector('.preset-apply').addEventListener('click', () => {
                localStorage.setItem('sa_layout_active', JSON.stringify(presets[name]));
                this.mobileControls.applyLayout(presets[name]);
                // Re-save applied layout so it persists immediately.
                this.mobileControls.persistCurrentLayout();
            });
            row.querySelector('.preset-del').addEventListener('click', () => {
                delete presets[name];
                localStorage.setItem('sa_layout_presets', JSON.stringify(presets));
                this._renderPresetList();
            });
            listEl.appendChild(row);
        });
        if (!Object.keys(presets).length) {
            listEl.innerHTML = '<div class="preset-empty">No presets saved yet. Use EDIT ON GAME SCREEN, then SAVE PRESET.</div>';
        }
    }

    // ---- Map view ------------------------------------------------------

    _bindMap() {
        this.element.querySelectorAll('.map-option').forEach(opt => {
            opt.addEventListener('click', () => {
                this.element.querySelectorAll('.map-option').forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                localStorage.setItem('sa_map_mode', opt.dataset.map);
                window.dispatchEvent(new CustomEvent('map_mode_changed', { detail: { mode: opt.dataset.map } }));
            });
        });
        const saved = localStorage.getItem('sa_map_mode') || 'none';
        this.element.querySelectorAll('.map-option').forEach(o => {
            if (o.dataset.map === saved) o.classList.add('active');
            else if (o.dataset.map !== saved) o.classList.remove('active');
        });
    }

    open() {
        this.isOpen = true;
        this.element.style.display = 'flex';
        this._renderPresetList();
    }
    close() { this.isOpen = false; this.element.style.display = 'none'; }
    toggle() { this.isOpen ? this.close() : this.open(); }
    dispose() { this.element.remove(); }
}
