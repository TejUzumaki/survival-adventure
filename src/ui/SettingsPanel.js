import { Icons } from './UIIcons.js';
import { MobileControls } from './MobileControls.js';

// Settings panel: full-screen overlay with tabs.
//  - Layout tab: drag every game button anywhere, save as presets
//    (stored in localStorage 'sa_layout_presets'), apply = live layout.
//  - Map tab: toggle minimap view mode (placeholder for later map render).
export class SettingsPanel {
    constructor(container, { mobileControls }) {
        this.container = container;
        this.mobileControls = mobileControls;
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
                    <p class="settings-hint">Drag the buttons to arrange them. Save your arrangement as a preset.</p>
                    <div id="layout-editor"></div>
                    <div class="preset-row">
                        <input type="text" id="preset-name" placeholder="Preset name" maxlength="24">
                        <button class="menu-btn small" id="btn-save-preset"><span class="btn-icon" data-icon="save"></span><span>SAVE PRESET</span></button>
                    </div>
                    <div id="preset-list"></div>
                    <div class="preset-row">
                        <button class="menu-btn small subtle" id="btn-reset-layout"><span class="btn-icon" data-icon="rotate-ccw"></span><span>RESET DEFAULT</span></button>
                    </div>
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

    // ---- Layout editor -------------------------------------------------

    _bindLayout() {
        const editor = this.element.querySelector('#layout-editor');

        // Mirrors of the real buttons, draggable inside the panel.
        const ids = ['joystick', 'jump', 'gather', 'action', 'sprint', 'inventory'];
        this._layoutMirror = {};

        ids.forEach(id => {
            const m = document.createElement('div');
            m.className = 'layout-mirror';
            m.dataset.id = id;
            m.innerHTML = `<span class="btn-icon" data-icon="${this._iconFor(id)}"></span>`;
            editor.appendChild(m);
            this._layoutMirror[id] = m;
        });
        editor.querySelectorAll('.btn-icon').forEach(async el => await Icons.set(el, el.dataset.icon));

        // Load current layout into the mirrors
        this.refreshLayout();

        // Make mirrors draggable
        editor.querySelectorAll('.layout-mirror').forEach(m => {
            m.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                m.setPointerCapture(e.pointerId);
                const startX = e.clientX, startY = e.clientY;
                const origX = parseFloat(m.style.left) || 0, origY = parseFloat(m.style.top) || 0;
                const move = (ev) => {
                    m.style.left = `${origX + (ev.clientX - startX)}px`;
                    m.style.top = `${origY + (ev.clientY - startY)}px`;
                };
                const up = () => {
                    m.removeEventListener('pointermove', move);
                    m.removeEventListener('pointerup', up);
                };
                m.addEventListener('pointermove', move);
                m.addEventListener('pointerup', up);
            });
        });

        this.element.querySelector('#btn-save-preset').addEventListener('click', () => {
            const name = this.element.querySelector('#preset-name').value.trim() || 'preset';
            const presets = this._loadPresets();
            presets[name] = this._collectLayout();
            localStorage.setItem('sa_layout_presets', JSON.stringify(presets));
            this.element.querySelector('#preset-name').value = '';
            this._renderPresetList();
        });

        this.element.querySelector('#btn-reset-layout').addEventListener('click', () => {
            localStorage.removeItem('sa_layout_active');
            this.mobileControls.resetLayout();
            this.refreshLayout();
            this._renderPresetList();
        });

        this._renderPresetList();
    }

    _iconFor(id) {
        return {
            joystick: 'move', jump: 'arrow-big-up', gather: 'axe',
            action: 'backpack', sprint: 'zap', inventory: 'backpack'
        }[id] || 'hand';
    }

    // Layout format: { buttonId: { x: 0..1, y: 0..1 } } — fractions so it
    // survives screen rotation/resize.
    _collectLayout() {
        const editor = this.element.querySelector('#layout-editor');
        const rect = editor.getBoundingClientRect();
        const layout = {};
        Object.entries(this._layoutMirror).forEach(([id, m]) => {
            const r = m.getBoundingClientRect();
            layout[id] = {
                x: Math.min(1, Math.max(0, (r.left - rect.left) / rect.width)),
                y: Math.min(1, Math.max(0, (r.top - rect.top) / rect.height))
            };
        });
        return layout;
    }

    refreshLayout() {
        const active = this._activeLayout();
        Object.entries(this._layoutMirror).forEach(([id, m]) => {
            const pos = active[id] || { x: null, y: null };
            if (pos.x != null) {
                m.style.left = `${pos.x * 100}%`;
                m.style.top = `${pos.y * 100}%`;
            } else {
                m.style.left = this._defaultPos(id).x;
                m.style.top = this._defaultPos(id).y;
            }
        });
    }

    _defaultPos(id) {
        const rows = { joystick: '3%',  sprint: '5%', jump: '5%' };
        const cols = { joystick: '3%', sprint: '80%', jump: '80%' };
        return { x: cols[id] || '50%', y: rows[id] || '40%' };
    }

    _loadPresets() {
        try { return JSON.parse(localStorage.getItem('sa_layout_presets') || '{}'); }
        catch (e) { return {}; }
    }

    _activeLayout() {
        try { return JSON.parse(localStorage.getItem('sa_layout_active') || '{}'); }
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
                this.refreshLayout();
            });
            row.querySelector('.preset-del').addEventListener('click', () => {
                delete presets[name];
                localStorage.setItem('sa_layout_presets', JSON.stringify(presets));
                this._renderPresetList();
            });
            listEl.appendChild(row);
        });
        if (!Object.keys(presets).length) {
            listEl.innerHTML = '<div class="preset-empty">No presets saved yet.</div>';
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
        this.element.querySelector(`.map-option[data-map="${saved}"]`)?.classList.add('active');
        this.element.querySelectorAll('.map-option').forEach(o => {
            if (o.dataset.map !== saved) o.classList.remove('active');
        });
    }

    open() { this.isOpen = true; this.element.style.display = 'flex'; this.refreshLayout(); }
    close() { this.isOpen = false; this.element.style.display = 'none'; }
    toggle() { this.isOpen ? this.close() : this.open(); }
    dispose() { this.element.remove(); }
}
