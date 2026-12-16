(function () {
    function createLabeledPhotoPlaceholder(labelText, width, height) {
        const w = width || 500;
        const h = height || 650;
        const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
            <defs>
                <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#1e293b"/>
                    <stop offset="100%" stop-color="#0f172a"/>
                </linearGradient>
                <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
                    <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>
                </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#bg)"/>
            <rect width="100%" height="100%" fill="url(#grid)"/>
            <rect x="16" y="16" width="${w - 32}" height="${h - 32}" rx="18" fill="none" stroke="rgba(148,163,184,0.35)" stroke-width="2" stroke-dasharray="10 8"/>
            <g transform="translate(${w / 2}, ${h / 2 - 22})" stroke="#94a3b8" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
                <rect x="-24" y="-20" width="48" height="40" rx="6"/>
                <circle cx="-9" cy="-6" r="4"/>
                <polyline points="24 10 10 -4 -14 20"/>
            </g>
            <text x="50%" y="${h / 2 + 30}" fill="#f8fafc" font-family="sans-serif" font-size="26" font-weight="800" text-anchor="middle" letter-spacing="1">${labelText}</text>
        </svg>`;
        return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg.trim());
    }

    function normalizeDefaultContent(poster) {
        // 1. Ganti seluruh foto stock eksternal menjadi "foto 1", "foto 2", "foto 3", dst.
        const imgs = Array.from(poster.querySelectorAll('img'));
        imgs.forEach((img, index) => {
            const src = img.getAttribute('src') || '';
            if (src.includes('unsplash.com') || src.startsWith('http')) {
                const label = `foto ${index + 1}`;
                img.src = createLabeledPhotoPlaceholder(label, 520, 680);
                img.alt = label;
                img.dataset.gfxName = label;
            }
        });

        // 2. Pastikan watermark default tersedia jika template belum memilikinya
        if (!poster.querySelector('[data-gfx-watermark]')) {
            const wm = document.createElement('div');
            wm.setAttribute('data-gfx-watermark', 'true');
            wm.dataset.gfxName = 'Watermark';
            wm.innerText = 'watermark';
            wm.style.position = 'absolute';
            wm.style.bottom = '16px';
            wm.style.right = '22px';
            wm.style.fontSize = '12px';
            wm.style.fontWeight = '800';
            wm.style.letterSpacing = '1.5px';
            wm.style.color = 'rgba(255, 255, 255, 0.72)';
            wm.style.textShadow = '0 2px 6px rgba(0, 0, 0, 0.6)';
            wm.style.zIndex = '45';
            wm.style.pointerEvents = 'auto';
            poster.appendChild(wm);
        }
    }

    function initUniversalGfxEditor() {
        const poster = document.getElementById('poster-canvas');
        if (!poster) return;

        normalizeDefaultContent(poster);

        // Jika halaman dibuka di dalam thumbnail preview index.html, hentikan rendering panel kontrol
        if (window.self !== window.top) return;

        const STORAGE_KEY = 'gfx_free_layout_v2_' + (window.location.pathname || 'default');
        let freeMode = true;
        let layers = [];
        let selectedLayer = null;
        let layerStates = {};
        let customCounter = 1;

        const posterStyle = window.getComputedStyle(poster);
        if (posterStyle.position === 'static') {
            poster.style.position = 'relative';
        }

        // Kumpulan Ikon SVG
        const ICONS = {
            sliders: '<svg class="gfx-svg" viewBox="0 0 24 24"><line x1="4" y1="21" x2="4" y2="14"></line><line x1="4" y1="10" x2="4" y2="3"></line><line x1="12" y1="21" x2="12" y2="12"></line><line x1="12" y1="8" x2="12" y2="3"></line><line x1="20" y1="21" x2="20" y2="16"></line><line x1="20" y1="12" x2="20" y2="3"></line><line x1="1" y1="14" x2="7" y2="14"></line><line x1="9" y1="8" x2="15" y2="8"></line><line x1="17" y1="16" x2="23" y2="16"></line></svg>',
            move: '<svg class="gfx-svg" viewBox="0 0 24 24"><polyline points="5 9 2 12 5 15"></polyline><polyline points="9 5 12 2 15 5"></polyline><polyline points="15 19 12 22 9 19"></polyline><polyline points="19 9 22 12 19 15"></polyline><line x1="2" y1="12" x2="22" y2="12"></line><line x1="12" y1="2" x2="12" y2="22"></line></svg>',
            lock: '<svg class="gfx-svg" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>',
            plusText: '<svg class="gfx-svg" viewBox="0 0 24 24"><polyline points="4 7 4 4 20 4 20 7"></polyline><line x1="9" y1="20" x2="15" y2="20"></line><line x1="12" y1="4" x2="12" y2="20"></line></svg>',
            layers: '<svg class="gfx-svg" viewBox="0 0 24 24"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg>',
            reset: '<svg class="gfx-svg" viewBox="0 0 24 24"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>',
            close: '<svg class="gfx-svg" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>',
            up: '<svg class="gfx-svg" viewBox="0 0 24 24"><polyline points="18 15 12 9 6 15"></polyline></svg>',
            down: '<svg class="gfx-svg" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"></polyline></svg>',
            center: '<svg class="gfx-svg" viewBox="0 0 24 24"><line x1="12" y1="3" x2="12" y2="21"></line><polyline points="8 8 4 12 8 16"></polyline><polyline points="16 8 20 12 16 16"></polyline></svg>',
            eye: '<svg class="gfx-svg" viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>',
            eyeOff: '<svg class="gfx-svg" viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>',
            rotate: '<svg class="gfx-svg" viewBox="0 0 24 24"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>'
        };

        // 1. Inject CSS UI
        const style = document.createElement('style');
        style.textContent = `
            .gfx-svg {
                width: 14px;
                height: 14px;
                stroke: currentColor;
                stroke-width: 2.1;
                fill: none;
                stroke-linecap: round;
                stroke-linejoin: round;
                flex-shrink: 0;
            }
            #gfx-studio-dock {
                width: 100%;
                max-width: 540px;
                margin: 14px auto 18px;
                background: #1a1d26;
                border: 1px solid #2e3344;
                border-radius: 14px;
                padding: 12px;
                color: #f8fafc;
                font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
                box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
                z-index: 999;
            }
            .gfx-dock-top {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-bottom: 10px;
            }
            .gfx-dock-title {
                font-size: 12px;
                font-weight: 800;
                color: #e2e8f0;
                display: flex;
                align-items: center;
                gap: 6px;
            }
            .gfx-dock-actions {
                display: flex;
                flex-wrap: wrap;
                gap: 6px;
            }
            .gfx-btn {
                background: #252936;
                border: 1px solid #363c4f;
                color: #e2e8f0;
                font-size: 11px;
                font-weight: 700;
                padding: 6px 10px;
                border-radius: 8px;
                cursor: pointer;
                transition: 0.15s;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 5px;
            }
            .gfx-btn:hover {
                border-color: #8b5cf6;
                color: #fff;
            }
            .gfx-btn.active {
                background: linear-gradient(135deg, #8b5cf6, #6d28d9);
                border-color: transparent;
                color: #fff;
            }
            .gfx-btn.danger:hover {
                border-color: #ef4444;
                color: #fca5a5;
            }
            .gfx-inspector {
                background: #12141c;
                border: 1px solid #282c3a;
                border-radius: 10px;
                padding: 10px;
                display: none;
                flex-direction: column;
                gap: 8px;
            }
            .gfx-inspector.visible {
                display: flex;
            }
            .gfx-insp-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-size: 11px;
                font-weight: 800;
                color: #a78bfa;
            }
            .gfx-insp-grid {
                display: grid;
                grid-template-columns: repeat(4, 1fr);
                gap: 5px;
            }
            .gfx-slider-group {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 8px;
            }
            .gfx-mini-slider {
                display: flex;
                flex-direction: column;
                gap: 3px;
                font-size: 10px;
                color: #94a3b8;
                font-weight: 700;
            }
            .gfx-mini-slider input[type="range"] {
                width: 100%;
                accent-color: #8b5cf6;
            }
            .gfx-text-edit-row {
                display: flex;
                gap: 6px;
                align-items: center;
            }
            .gfx-text-edit-row input[type="text"] {
                flex: 1;
                background: #1c1f2b;
                border: 1px solid #32374a;
                color: #fff;
                padding: 6px 9px;
                border-radius: 7px;
                font-size: 12px;
                outline: none;
            }
            .gfx-text-edit-row input[type="color"] {
                width: 30px;
                height: 30px;
                border: none;
                border-radius: 6px;
                background: transparent;
                cursor: pointer;
            }
            .gfx-layers-drawer {
                margin-top: 8px;
                max-height: 170px;
                overflow-y: auto;
                background: #12141c;
                border: 1px solid #282c3a;
                border-radius: 10px;
                padding: 6px;
                display: none;
                flex-direction: column;
                gap: 4px;
            }
            .gfx-layers-drawer.open {
                display: flex;
            }
            .gfx-layer-item {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 6px 8px;
                border-radius: 7px;
                background: #191c26;
                font-size: 11px;
                cursor: pointer;
                border: 1px solid transparent;
            }
            .gfx-layer-item.selected {
                border-color: #8b5cf6;
                background: rgba(139, 92, 246, 0.16);
                color: #fff;
                font-weight: 700;
            }
            #gfx-selection-box {
                position: absolute;
                border: 2px dashed #38bdf8;
                box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.5);
                pointer-events: none;
                z-index: 9998;
                display: none;
                box-sizing: border-box;
            }
            .gfx-handle-scale {
                position: absolute;
                right: -11px;
                bottom: -11px;
                width: 22px;
                height: 22px;
                border-radius: 50%;
                background: #8b5cf6;
                border: 2px solid #fff;
                box-shadow: 0 2px 8px rgba(0,0,0,0.5);
                pointer-events: auto;
                cursor: nwse-resize;
                touch-action: none;
            }
            .gfx-handle-rotate {
                position: absolute;
                left: 50%;
                top: -28px;
                transform: translateX(-50%);
                width: 22px;
                height: 22px;
                border-radius: 50%;
                background: #ec4899;
                border: 2px solid #fff;
                box-shadow: 0 2px 8px rgba(0,0,0,0.5);
                pointer-events: auto;
                cursor: grab;
                touch-action: none;
                display: flex;
                align-items: center;
                justify-content: center;
                color: #fff;
            }
            .gfx-handle-rotate .gfx-svg {
                width: 12px;
                height: 12px;
                pointer-events: none;
            }
            .gfx-snap-line-v, .gfx-snap-line-h {
                position: absolute;
                background: rgba(236, 72, 153, 0.85);
                pointer-events: none;
                z-index: 9997;
                display: none;
            }
            .gfx-snap-line-v {
                top: 0; bottom: 0; left: 50%; width: 1.5px;
            }
            .gfx-snap-line-h {
                left: 0; right: 0; top: 50%; height: 1.5px;
            }
            [data-gfx-layer] {
                touch-action: none;
            }
        `;
        document.head.appendChild(style);

        // 2. Overlay Seleksi & Snap Guides
        const selBox = document.createElement('div');
        selBox.id = 'gfx-selection-box';
        selBox.setAttribute('data-html2canvas-ignore', 'true');
        selBox.innerHTML = `
            <div class="gfx-handle-rotate" title="Putar Elemen">${ICONS.rotate}</div>
            <div class="gfx-handle-scale" title="Ubah Ukuran"></div>
        `;
        poster.appendChild(selBox);

        const snapV = document.createElement('div');
        snapV.className = 'gfx-snap-line-v';
        snapV.setAttribute('data-html2canvas-ignore', 'true');
        poster.appendChild(snapV);

        const snapH = document.createElement('div');
        snapH.className = 'gfx-snap-line-h';
        snapH.setAttribute('data-html2canvas-ignore', 'true');
        poster.appendChild(snapH);

        // 3. Registrasi Elemen Poster
        function getReadableName(el, idx) {
            if (el.dataset.gfxName) return el.dataset.gfxName;
            if (el.id) return el.id.replace(/^(out|img|gal)-/i, '').replace(/-/g, ' ').toUpperCase();
            const txt = (el.innerText || '').trim().split('\n')[0];
            if (txt && txt.length <= 22) return `Teks: "${txt}"`;
            if (el.tagName === 'IMG') return el.alt || `foto ${idx + 1}`;
            if (el.className && typeof el.className === 'string') {
                const cls = el.className.split(' ')[0].replace(/-/g, ' ');
                return cls.charAt(0).toUpperCase() + cls.slice(1);
            }
            return `Elemen #${idx + 1}`;
        }

        function registerElement(el, idx) {
            if (!el || el.nodeType !== 1) return;
            if (el.id === 'gfx-selection-box' || el.classList.contains('gfx-snap-line-v') || el.classList.contains('gfx-snap-line-h')) return;
            if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
            if (el.hasAttribute('data-gfx-layer')) return;

            const layerId = 'gfx-lyr-' + idx;
            el.setAttribute('data-gfx-layer', layerId);
            el.style.pointerEvents = 'auto';
            el.style.cursor = 'move';

            const comp = window.getComputedStyle(el);
            const rawTransform = el.style.transform || (comp.transform !== 'none' ? comp.transform : '');
            const baseZ = parseInt(comp.zIndex, 10);

            layerStates[layerId] = {
                id: layerId,
                x: 0,
                y: 0,
                scale: 1,
                rotate: 0,
                zIndex: isNaN(baseZ) ? 10 + idx : baseZ,
                hidden: false,
                baseTransform: rawTransform
            };

            layers.push({
                id: layerId,
                el: el,
                name: getReadableName(el, idx)
            });
        }

        function scanPosterElements() {
            layers = [];
            let counter = 0;

            const directChildren = Array.from(poster.children);
            directChildren.forEach(child => {
                if (child.id === 'gfx-selection-box' || child.hasAttribute('data-html2canvas-ignore')) return;
                registerElement(child, counter++);

                const subCandidates = child.querySelectorAll('div, span, img, h1, h2, h3, p');
                subCandidates.forEach(sub => {
                    const subStyle = window.getComputedStyle(sub);
                    const isPositioned = subStyle.position === 'absolute';
                    const isCardOrMedia = sub.tagName === 'IMG' || (typeof sub.className === 'string' && sub.className.match(/card|gal|pill|bar|avatar|badge|sticker|shard|polaroid|item|title|sub|desc|name|watermark/i));
                    if ((isPositioned || isCardOrMedia) && sub.offsetWidth > 12 && sub.offsetHeight > 12) {
                        if (sub.offsetWidth !== child.offsetWidth || sub.offsetHeight !== child.offsetHeight) {
                            registerElement(sub, counter++);
                        }
                    }
                });
            });
        }

        scanPosterElements();

        // 4. Panel Kontrol Tata Letak
        const wrapper = document.getElementById('canvas-wrapper') || poster.parentElement;
        const dock = document.createElement('div');
        dock.id = 'gfx-studio-dock';
        dock.innerHTML = `
            <div class="gfx-dock-top">
                <div class="gfx-dock-title">${ICONS.sliders} <span>Tata Letak Bebas (Sentuh &amp; Geser)</span></div>
                <div class="gfx-dock-actions">
                    <button type="button" class="gfx-btn active" id="gfx-btn-mode">${ICONS.move} <span>Mode Geser: ON</span></button>
                    <button type="button" class="gfx-btn" id="gfx-btn-add-text">${ICONS.plusText} <span>+ Teks</span></button>
                    <button type="button" class="gfx-btn" id="gfx-btn-layers">${ICONS.layers} <span>Layer (${layers.length})</span></button>
                    <button type="button" class="gfx-btn danger" id="gfx-btn-reset">${ICONS.reset} <span>Reset</span></button>
                </div>
            </div>

            <div class="gfx-inspector" id="gfx-inspector">
                <div class="gfx-insp-header">
                    <span id="gfx-sel-name">Elemen Terpilih</span>
                    <button type="button" class="gfx-btn" id="gfx-btn-deselect" style="padding:3px 7px;">${ICONS.close}</button>
                </div>

                <div class="gfx-text-edit-row" id="gfx-text-row" style="display:none;">
                    <input type="text" id="gfx-inp-text" placeholder="Ubah isi teks...">
                    <input type="color" id="gfx-inp-color" title="Warna Teks" value="#ffffff">
                    <button type="button" class="gfx-btn" id="gfx-btn-font-minus" title="Perkecil Font">A-</button>
                    <button type="button" class="gfx-btn" id="gfx-btn-font-plus" title="Perbesar Font">A+</button>
                </div>

                <div class="gfx-slider-group">
                    <div class="gfx-mini-slider">
                        <span>Ukuran: <b id="gfx-val-scale">100%</b></span>
                        <input type="range" id="gfx-rng-scale" min="20" max="260" value="100">
                    </div>
                    <div class="gfx-mini-slider">
                        <span>Putar: <b id="gfx-val-rot">0°</b></span>
                        <input type="range" id="gfx-rng-rot" min="-180" max="180" value="0">
                    </div>
                </div>

                <div class="gfx-insp-grid">
                    <button type="button" class="gfx-btn" id="gfx-btn-z-up">${ICONS.up} <span>Maju</span></button>
                    <button type="button" class="gfx-btn" id="gfx-btn-z-down">${ICONS.down} <span>Mundur</span></button>
                    <button type="button" class="gfx-btn" id="gfx-btn-center-x">${ICONS.center} <span>Tengah</span></button>
                    <button type="button" class="gfx-btn danger" id="gfx-btn-hide">${ICONS.eyeOff} <span>Sembunyi</span></button>
                </div>
            </div>

            <div class="gfx-layers-drawer" id="gfx-layers-drawer"></div>
        `;
        wrapper.insertAdjacentElement('afterend', dock);

        // 5. Transformasi & Penyimpanan
        function applyLayerTransform(layerId) {
            const item = layers.find(l => l.id === layerId);
            const st = layerStates[layerId];
            if (!item || !st) return;

            const el = item.el;
            el.style.transform = `translate(${st.x}px, ${st.y}px) rotate(${st.rotate}deg) scale(${st.scale}) ${st.baseTransform}`.trim();
            el.style.zIndex = st.zIndex;
            el.style.display = st.hidden ? 'none' : '';
            if (selectedLayer && selectedLayer.id === layerId) {
                updateSelectionBox();
            }
        }

        function saveStateToStorage() {
            try {
                const payload = {
                    states: layerStates,
                    customs: layers.filter(l => l.isCustom).map(l => ({
                        id: l.id,
                        text: l.el.innerText,
                        color: l.el.style.color,
                        fontSize: l.el.style.fontSize
                    }))
                };
                localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
            } catch (e) {}
        }

        function loadStateFromStorage() {
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (!raw) return;
                const payload = JSON.parse(raw);

                if (Array.isArray(payload.customs)) {
                    payload.customs.forEach(c => {
                        const newEl = createCustomTextElement(c.text, c.color, c.fontSize, c.id);
                        registerElement(newEl, layers.length);
                    });
                }

                if (payload.states) {
                    Object.keys(payload.states).forEach(id => {
                        if (layerStates[id]) {
                            Object.assign(layerStates[id], payload.states[id]);
                            applyLayerTransform(id);
                        }
                    });
                }
            } catch (e) {}
        }

        function updateSelectionBox() {
            if (!selectedLayer || !freeMode) {
                selBox.style.display = 'none';
                return;
            }
            const el = selectedLayer.el;
            const st = layerStates[selectedLayer.id];
            if (!el || !st || st.hidden) {
                selBox.style.display = 'none';
                return;
            }

            const pRect = poster.getBoundingClientRect();
            const eRect = el.getBoundingClientRect();
            const canvasScale = pRect.width / poster.offsetWidth || 1;

            const left = (eRect.left - pRect.left) / canvasScale;
            const top = (eRect.top - pRect.top) / canvasScale;
            const width = eRect.width / canvasScale;
            const height = eRect.height / canvasScale;

            selBox.style.display = 'block';
            selBox.style.left = `${left}px`;
            selBox.style.top = `${top}px`;
            selBox.style.width = `${Math.max(width, 20)}px`;
            selBox.style.height = `${Math.max(height, 20)}px`;
        }

        function selectLayer(layerObj) {
            selectedLayer = layerObj;
            const inspector = document.getElementById('gfx-inspector');
            if (!layerObj) {
                selBox.style.display = 'none';
                inspector.classList.remove('visible');
                renderLayersList();
                return;
            }

            const st = layerStates[layerObj.id];
            inspector.classList.add('visible');
            document.getElementById('gfx-sel-name').innerText = `Terpilih: ${layerObj.name}`;
            document.getElementById('gfx-rng-scale').value = Math.round(st.scale * 100);
            document.getElementById('gfx-val-scale').innerText = `${Math.round(st.scale * 100)}%`;
            document.getElementById('gfx-rng-rot').value = Math.round(st.rotate);
            document.getElementById('gfx-val-rot').innerText = `${Math.round(st.rotate)}°`;
            document.getElementById('gfx-btn-hide').innerHTML = st.hidden
                ? `${ICONS.eye} <span>Tampilkan</span>`
                : `${ICONS.eyeOff} <span>Sembunyi</span>`;

            const textRow = document.getElementById('gfx-text-row');
            const hasDirectText = layerObj.el.children.length === 0 && layerObj.el.innerText.trim().length > 0;
            if (hasDirectText || layerObj.isCustom) {
                textRow.style.display = 'flex';
                document.getElementById('gfx-inp-text').value = layerObj.el.innerText;
                const rgb = window.getComputedStyle(layerObj.el).color;
                document.getElementById('gfx-inp-color').value = rgbToHex(rgb);
            } else {
                textRow.style.display = 'none';
            }

            updateSelectionBox();
            renderLayersList();
        }

        function rgbToHex(rgb) {
            const res = rgb.match(/\d+/g);
            if (!res || res.length < 3) return '#ffffff';
            return '#' + res.slice(0, 3).map(x => parseInt(x, 10).toString(16).padStart(2, '0')).join('');
        }

        function renderLayersList() {
            const drawer = document.getElementById('gfx-layers-drawer');
            document.getElementById('gfx-btn-layers').innerHTML = `${ICONS.layers} <span>Layer (${layers.length})</span>`;
            drawer.innerHTML = '';

            layers.forEach(lyr => {
                const st = layerStates[lyr.id];
                const row = document.createElement('div');
                row.className = 'gfx-layer-item' + (selectedLayer && selectedLayer.id === lyr.id ? ' selected' : '');
                row.innerHTML = `
                    <span>${st.hidden ? '[Hidden] ' : ''}${lyr.name}</span>
                    <span style="color:#94a3b8; font-size:10px;">Z:${st.zIndex}</span>
                `;
                row.addEventListener('click', () => selectLayer(lyr));
                drawer.appendChild(row);
            });
        }

        // 6. Interaksi Sentuh & Mouse
        let activeAction = null;
        let startPointer = { x: 0, y: 0 };
        let startState = null;

        function getClientXY(e) {
            if (e.touches && e.touches.length > 0) {
                return { x: e.touches[0].clientX, y: e.touches[0].clientY };
            }
            return { x: e.clientX, y: e.clientY };
        }

        function onPointerDown(e) {
            if (!freeMode) return;

            if (e.target.closest('.gfx-handle-scale') && selectedLayer) {
                e.preventDefault();
                e.stopPropagation();
                activeAction = 'scale';
                startPointer = getClientXY(e);
                startState = { ...layerStates[selectedLayer.id] };
                return;
            }
            if (e.target.closest('.gfx-handle-rotate') && selectedLayer) {
                e.preventDefault();
                e.stopPropagation();
                activeAction = 'rotate';
                startPointer = getClientXY(e);
                startState = { ...layerStates[selectedLayer.id] };
                return;
            }

            const targetEl = e.target.closest('[data-gfx-layer]');
            if (!targetEl || !poster.contains(targetEl)) {
                if (e.target === poster) selectLayer(null);
                return;
            }

            e.preventDefault();
            e.stopPropagation();

            const lyrId = targetEl.getAttribute('data-gfx-layer');
            const lyrObj = layers.find(l => l.id === lyrId);
            if (!lyrObj) return;

            selectLayer(lyrObj);
            activeAction = 'drag';
            startPointer = getClientXY(e);
            startState = { ...layerStates[lyrId] };
        }

        function onPointerMove(e) {
            if (!activeAction || !selectedLayer) return;
            e.preventDefault();

            const pt = getClientXY(e);
            const pRect = poster.getBoundingClientRect();
            const canvasScale = pRect.width / poster.offsetWidth || 1;
            const dx = (pt.x - startPointer.x) / canvasScale;
            const dy = (pt.y - startPointer.y) / canvasScale;
            const st = layerStates[selectedLayer.id];

            if (activeAction === 'drag') {
                st.x = Math.round(startState.x + dx);
                st.y = Math.round(startState.y + dy);
                applyLayerTransform(selectedLayer.id);

                const eRect = selectedLayer.el.getBoundingClientRect();
                const centerDiffX = Math.abs((eRect.left + eRect.width / 2) - (pRect.left + pRect.width / 2));
                const centerDiffY = Math.abs((eRect.top + eRect.height / 2) - (pRect.top + pRect.height / 2));
                snapV.style.display = centerDiffX < 6 ? 'block' : 'none';
                snapH.style.display = centerDiffY < 6 ? 'block' : 'none';
            } else if (activeAction === 'scale') {
                const delta = (dx + dy) / 140;
                st.scale = Math.max(0.2, Math.min(3, +(startState.scale + delta).toFixed(2)));
                document.getElementById('gfx-rng-scale').value = Math.round(st.scale * 100);
                document.getElementById('gfx-val-scale').innerText = `${Math.round(st.scale * 100)}%`;
                applyLayerTransform(selectedLayer.id);
            } else if (activeAction === 'rotate') {
                st.rotate = Math.round((startState.rotate + dx * 0.8) % 360);
                document.getElementById('gfx-rng-rot').value = st.rotate;
                document.getElementById('gfx-val-rot').innerText = `${st.rotate}°`;
                applyLayerTransform(selectedLayer.id);
            }
        }

        function onPointerUp() {
            if (activeAction) {
                activeAction = null;
                snapV.style.display = 'none';
                snapH.style.display = 'none';
                saveStateToStorage();
            }
        }

        poster.addEventListener('mousedown', onPointerDown);
        window.addEventListener('mousemove', onPointerMove);
        window.addEventListener('mouseup', onPointerUp);

        poster.addEventListener('touchstart', onPointerDown, { passive: false });
        window.addEventListener('touchmove', onPointerMove, { passive: false });
        window.addEventListener('touchend', onPointerUp);

        // 7. Event Listener Tombol Kontrol
        document.getElementById('gfx-btn-mode').addEventListener('click', function () {
            freeMode = !freeMode;
            this.classList.toggle('active', freeMode);
            this.innerHTML = freeMode
                ? `${ICONS.move} <span>Mode Geser: ON</span>`
                : `${ICONS.lock} <span>Mode Geser: OFF</span>`;
            if (!freeMode) selectLayer(null);
        });

        document.getElementById('gfx-btn-layers').addEventListener('click', () => {
            document.getElementById('gfx-layers-drawer').classList.toggle('open');
            renderLayersList();
        });

        document.getElementById('gfx-btn-deselect').addEventListener('click', () => selectLayer(null));

        document.getElementById('gfx-rng-scale').addEventListener('input', function () {
            if (!selectedLayer) return;
            const st = layerStates[selectedLayer.id];
            st.scale = this.value / 100;
            document.getElementById('gfx-val-scale').innerText = `${this.value}%`;
            applyLayerTransform(selectedLayer.id);
            saveStateToStorage();
        });

        document.getElementById('gfx-rng-rot').addEventListener('input', function () {
            if (!selectedLayer) return;
            const st = layerStates[selectedLayer.id];
            st.rotate = parseInt(this.value, 10);
            document.getElementById('gfx-val-rot').innerText = `${this.value}°`;
            applyLayerTransform(selectedLayer.id);
            saveStateToStorage();
        });

        document.getElementById('gfx-btn-z-up').addEventListener('click', () => {
            if (!selectedLayer) return;
            layerStates[selectedLayer.id].zIndex += 2;
            applyLayerTransform(selectedLayer.id);
            renderLayersList();
            saveStateToStorage();
        });

        document.getElementById('gfx-btn-z-down').addEventListener('click', () => {
            if (!selectedLayer) return;
            layerStates[selectedLayer.id].zIndex = Math.max(1, layerStates[selectedLayer.id].zIndex - 2);
            applyLayerTransform(selectedLayer.id);
            renderLayersList();
            saveStateToStorage();
        });

        document.getElementById('gfx-btn-center-x').addEventListener('click', () => {
            if (!selectedLayer) return;
            const pRect = poster.getBoundingClientRect();
            const eRect = selectedLayer.el.getBoundingClientRect();
            const canvasScale = pRect.width / poster.offsetWidth || 1;
            const diffX = ((pRect.left + pRect.width / 2) - (eRect.left + eRect.width / 2)) / canvasScale;
            layerStates[selectedLayer.id].x += Math.round(diffX);
            applyLayerTransform(selectedLayer.id);
            saveStateToStorage();
        });

        document.getElementById('gfx-btn-hide').addEventListener('click', function () {
            if (!selectedLayer) return;
            const st = layerStates[selectedLayer.id];
            st.hidden = !st.hidden;
            this.innerHTML = st.hidden
                ? `${ICONS.eye} <span>Tampilkan</span>`
                : `${ICONS.eyeOff} <span>Sembunyi</span>`;
            applyLayerTransform(selectedLayer.id);
            renderLayersList();
            saveStateToStorage();
        });

        document.getElementById('gfx-inp-text').addEventListener('input', function () {
            if (!selectedLayer) return;
            selectedLayer.el.innerText = this.value;
            if (selectedLayer.el.hasAttribute('data-text')) {
                selectedLayer.el.setAttribute('data-text', this.value);
            }
            selectedLayer.name = `Teks: "${this.value.slice(0, 18)}"`;
            updateSelectionBox();
            saveStateToStorage();
        });

        document.getElementById('gfx-inp-color').addEventListener('input', function () {
            if (!selectedLayer) return;
            selectedLayer.el.style.color = this.value;
            saveStateToStorage();
        });

        document.getElementById('gfx-btn-font-plus').addEventListener('click', () => {
            if (!selectedLayer) return;
            const cur = parseFloat(window.getComputedStyle(selectedLayer.el).fontSize) || 20;
            selectedLayer.el.style.fontSize = `${cur + 2}px`;
            updateSelectionBox();
            saveStateToStorage();
        });

        document.getElementById('gfx-btn-font-minus').addEventListener('click', () => {
            if (!selectedLayer) return;
            const cur = parseFloat(window.getComputedStyle(selectedLayer.el).fontSize) || 20;
            selectedLayer.el.style.fontSize = `${Math.max(8, cur - 2)}px`;
            updateSelectionBox();
            saveStateToStorage();
        });

        function createCustomTextElement(text, color, fontSize, forcedId) {
            const div = document.createElement('div');
            div.innerText = text || 'watermark';
            div.style.position = 'absolute';
            div.style.top = '45%';
            div.style.left = '25%';
            div.style.color = color || '#ffffff';
            div.style.fontSize = fontSize || '26px';
            div.style.fontWeight = '900';
            div.style.textShadow = '0 4px 12px rgba(0,0,0,0.45)';
            div.style.zIndex = '60';
            div.style.whiteSpace = 'nowrap';
            div.dataset.gfxName = `Teks Kustom #${customCounter++}`;
            if (forcedId) div.setAttribute('data-gfx-layer', forcedId);
            poster.appendChild(div);
            return div;
        }

        document.getElementById('gfx-btn-add-text').addEventListener('click', () => {
            const newEl = createCustomTextElement('watermark', '#ffffff', '28px');
            registerElement(newEl, layers.length);
            const newLyr = layers[layers.length - 1];
            newLyr.isCustom = true;
            selectLayer(newLyr);
            saveStateToStorage();
        });

        document.getElementById('gfx-btn-reset').addEventListener('click', () => {
            localStorage.removeItem(STORAGE_KEY);
            window.location.reload();
        });

        window.addEventListener('resize', updateSelectionBox);
        loadStateFromStorage();
        renderLayersList();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initUniversalGfxEditor);
    } else {
        initUniversalGfxEditor();
    }
})();
