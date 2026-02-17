(() => {
    const container = document.getElementById('container');
    const canvas = document.getElementById('mapCanvas');
    const ctx = canvas.getContext('2d');

    const resourceName = GetParentResourceName();

    const state = {
        visible: false,
        polygons: [],

        mapImage: new Image(),
        mapLoaded: false,
        mapError: false,

        // Fallback world bounds (si pas calibré)
        WORLD_MIN_X: -4100.0,
        WORLD_MAX_X: 4300.0,
        WORLD_MIN_Y: -4300.0,
        WORLD_MAX_Y: 7825.0,

        // Affine calibration (prioritaire)
        affine: { a: 0, b: 0, c: 0, d: 0, tx: 0, ty: 0, valid: false },

        // Zoom / déplacement
        scale: 1.0,
        baseScale: 1.0,
        minScale: 1.0,
        maxScale: 4.0,

        offsetX: 0,
        offsetY: 0,

        dragging: false,
        lastMouseX: 0,
        lastMouseY: 0,

        // Calibration 3 points
        calibration: {
            active: false,
            currentWorldX: 0.0,
            currentWorldY: 0.0,
            pairs: []
        }
    };

    // ============================================================
    //  SIZE / SCALE
    // ============================================================

    function resizeCanvas() {
        canvas.width = container.offsetWidth || window.innerWidth;
        canvas.height = container.offsetHeight || window.innerHeight;

        if (state.mapLoaded) {
            computeBaseScale();
            clampOffsets();
        }
    }

    function computeBaseScale() {
        state.baseScale = Math.max(
            canvas.width / state.mapImage.width,
            canvas.height / state.mapImage.height
        );
        state.scale = state.baseScale;
        state.minScale = state.baseScale;
    }

    function clampOffsets() {
        if (!state.mapLoaded) return;

        const w = state.mapImage.width * state.scale;
        const h = state.mapImage.height * state.scale;

        // si tout rentre, centre
        if (w <= canvas.width && h <= canvas.height) {
            state.offsetX = 0;
            state.offsetY = 0;
            return;
        }

        const cx = canvas.width / 2 + state.offsetX;
        const cy = canvas.height / 2 + state.offsetY;

        if (cx - w / 2 > 0) state.offsetX -= (cx - w / 2);
        if (cx + w / 2 < canvas.width) state.offsetX += canvas.width - (cx + w / 2);

        if (cy - h / 2 > 0) state.offsetY -= (cy - h / 2);
        if (cy + h / 2 < canvas.height) state.offsetY += canvas.height - (cy + h / 2);
    }

    // ============================================================
    //  WORLD -> MAP
    // ============================================================

    function worldToMapXY(x, y) {
        // affine si calibrée
        if (state.affine.valid) {
            return {
                x: state.affine.a * x + state.affine.b * y + state.affine.tx,
                y: state.affine.c * x + state.affine.d * y + state.affine.ty
            };
        }

        // fallback simple si pas calibré
        const u = (x - state.WORLD_MIN_X) / (state.WORLD_MAX_X - state.WORLD_MIN_X);
        const v = 1 - (y - state.WORLD_MIN_Y) / (state.WORLD_MAX_Y - state.WORLD_MIN_Y);

        return {
            x: u * state.mapImage.width,
            y: v * state.mapImage.height
        };
    }

    // ============================================================
    //  CALIBRATION AFFINE (3 points)
    // ============================================================

    function computeAffineFrom3Pairs(p0, p1, p2) {
        const vx1 = p1.worldX - p0.worldX, vy1 = p1.worldY - p0.worldY;
        const vx2 = p2.worldX - p0.worldX, vy2 = p2.worldY - p0.worldY;
        const wx1 = p1.mapX - p0.mapX, wy1 = p1.mapY - p0.mapY;
        const wx2 = p2.mapX - p0.mapX, wy2 = p2.mapY - p0.mapY;

        const det = vx1 * vy2 - vx2 * vy1;
        if (Math.abs(det) < 1e-6) {
            console.error('[polymap] Calibration invalide : points monde alignés');
            return null;
        }

        const a = (wx1 * vy2 - wx2 * vy1) / det;
        const b = (-wx1 * vx2 + wx2 * vx1) / det;
        const c = (wy1 * vy2 - wy2 * vy1) / det;
        const d = (-wy1 * vx2 + wy2 * vx1) / det;

        const tx = p0.mapX - (a * p0.worldX + b * p0.worldY);
        const ty = p0.mapY - (c * p0.worldX + d * p0.worldY);

        return { a, b, c, d, tx, ty };
    }

    function startCalibration(worldX, worldY) {
        state.calibration.currentWorldX = worldX;
        state.calibration.currentWorldY = worldY;
        state.calibration.active = true;
        console.log('[polymap] Calibration — clique sur ta position.', worldX, worldY);
    }

    // ============================================================
    //  MAP LOAD
    // ============================================================

    state.mapImage.onload = () => {
        state.mapLoaded = true;
        console.log('[polymap] map.png chargé');
        resizeCanvas();
    };

    state.mapImage.onerror = (e) => {
        state.mapError = true;
        console.error('[polymap] ERREUR chargement map.png', e);
    };

    state.mapImage.src = 'map.png';

    window.addEventListener('resize', resizeCanvas);

    // ============================================================
    //  RENDER
    // ============================================================

    function drawPolygons(cx, cy) {
        for (const poly of state.polygons) {
            if (!poly?.points || poly.points.length < 3) continue;

            ctx.beginPath();

            let started = false;
            for (let i = 0; i < poly.points.length; i++) {
                const p = poly.points[i];
                const px = Number(p.x), py = Number(p.y);
                if (!Number.isFinite(px) || !Number.isFinite(py)) continue;

                const mp = worldToMapXY(px, py);
                const sx = cx + (mp.x - state.mapImage.width / 2) * state.scale;
                const sy = cy + (mp.y - state.mapImage.height / 2) * state.scale;

                if (!started) {
                    ctx.moveTo(sx, sy);
                    started = true;
                } else {
                    ctx.lineTo(sx, sy);
                }
            }

            if (!started) continue;

            ctx.closePath();

            const c = poly.color || { r: 255, g: 0, b: 0, a: 120 };
            ctx.fillStyle = `rgba(${c.r},${c.g},${c.b},${(c.a ?? 120) / 255})`;
            ctx.strokeStyle = `rgba(${c.r},${c.g},${c.b},1)`;
            ctx.lineWidth = 2;
            ctx.fill();
            ctx.stroke();
        }
    }

    function drawCalibrationBanner() {
        if (!state.calibration.active) return;
        ctx.save();
        ctx.fillStyle = 'rgba(255,200,0,0.92)';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('📍 Mode calibration — clique sur ta position dans la map', canvas.width / 2, 16);
        ctx.restore();
    }

    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (!state.visible) {
            requestAnimationFrame(draw);
            return;
        }

        // fond sombre (fenêtre)
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        if (!state.mapLoaded) {
            ctx.fillStyle = 'red';
            ctx.font = '24px sans-serif';
            ctx.fillText(
                state.mapError ? 'ERREUR : map.png introuvable ou invalide' : 'Chargement de map.png...',
                50,
                80
            );
            requestAnimationFrame(draw);
            return;
        }

        const cx = canvas.width / 2 + state.offsetX;
        const cy = canvas.height / 2 + state.offsetY;
        const w = state.mapImage.width * state.scale;
        const h = state.mapImage.height * state.scale;

        // map
        ctx.drawImage(state.mapImage, cx - w / 2, cy - h / 2, w, h);

        // polys
        drawPolygons(cx, cy);

        // banner
        drawCalibrationBanner();

        requestAnimationFrame(draw);
    }

    requestAnimationFrame(draw);

    // ============================================================
    //  INPUTS (zoom / drag / calibration)
    // ============================================================

    canvas.addEventListener(
        'wheel',
        (e) => {
            if (!state.visible || !state.mapLoaded) return;
            e.preventDefault();

            const oldScale = state.scale;
            const nextScale = e.deltaY < 0 ? state.scale * 1.1 : state.scale / 1.1;
            state.scale = Math.min(Math.max(nextScale, state.minScale), state.maxScale);

            // zoom centré souris
            const rect = container.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;

            const dx = mx - (canvas.width / 2 + state.offsetX);
            const dy = my - (canvas.height / 2 + state.offsetY);

            const factor = state.scale / oldScale;
            state.offsetX -= dx * (factor - 1);
            state.offsetY -= dy * (factor - 1);

            clampOffsets();
        },
        { passive: false }
    );

    canvas.addEventListener('mousedown', (e) => {
        if (!state.visible) return;

        // calibration click (left)
        if (state.calibration.active && e.button === 0 && state.mapLoaded) {
            state.calibration.active = false;

            const rect = container.getBoundingClientRect();
            const sx = e.clientX - rect.left;
            const sy = e.clientY - rect.top;

            const cx = canvas.width / 2 + state.offsetX;
            const cy = canvas.height / 2 + state.offsetY;

            state.calibration.pairs.push({
                worldX: state.calibration.currentWorldX,
                worldY: state.calibration.currentWorldY,
                mapX: (sx - cx) / state.scale + state.mapImage.width / 2,
                mapY: (sy - cy) / state.scale + state.mapImage.height / 2
            });

            console.log('[polymap] Point calibration ajouté, total =', state.calibration.pairs.length);

            if (state.calibration.pairs.length >= 3) {
                const aff = computeAffineFrom3Pairs(
                    state.calibration.pairs[0],
                    state.calibration.pairs[1],
                    state.calibration.pairs[2]
                );

                if (aff) {
                    state.affine = { ...aff, valid: true };
                    console.log('[polymap] Nouvelle affine =', state.affine);

                    fetch(`https://${resourceName}/calibrationResult`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
                        body: JSON.stringify(aff)
                    });
                } else {
                    console.error('[polymap] Échec calcul affine — reset calibration.');
                    state.calibration.pairs = [];
                }
            }
            return;
        }

        // drag
        state.dragging = true;
        state.lastMouseX = e.clientX;
        state.lastMouseY = e.clientY;
        canvas.style.cursor = 'grabbing';
    });

    window.addEventListener('mouseup', () => {
        state.dragging = false;
        canvas.style.cursor = 'grab';
    });

    window.addEventListener('mousemove', (e) => {
        if (!state.dragging || !state.visible) return;
        state.offsetX += e.clientX - state.lastMouseX;
        state.offsetY += e.clientY - state.lastMouseY;
        state.lastMouseX = e.clientX;
        state.lastMouseY = e.clientY;
        clampOffsets();
    });

    // ESC uniquement pour fermer
    window.addEventListener('keydown', (e) => {
        if (!state.visible) return;
        if (e.key === 'Escape') {
            fetch(`https://${resourceName}/close`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json; charset=UTF-8' },
                body: JSON.stringify({})
            });
        }
    });

    // ============================================================
    //  NUI <-> LUA
    // ============================================================

    window.addEventListener('message', (event) => {
        const data = event.data;
        if (!data?.action) return;

        switch (data.action) {
            case 'show': {
                state.visible = true;
                container.style.display = 'block';
                canvas.style.cursor = 'grab';

                // recalcul à l'ouverture
                requestAnimationFrame(resizeCanvas);
                break;
            }

            case 'hide': {
                state.visible = false;
                container.style.display = 'none';
                break;
            }

            case 'setPolygons': {
                state.polygons = Array.isArray(data.polygons) ? data.polygons : [];
                console.log('[polymap] setPolygons, nb =', state.polygons.length);
                break;
            }

            case 'setAffine': {
                if (
                    typeof data.a === 'number' &&
                    typeof data.b === 'number' &&
                    typeof data.c === 'number' &&
                    typeof data.d === 'number' &&
                    typeof data.tx === 'number' &&
                    typeof data.ty === 'number'
                ) {
                    state.affine = {
                        a: data.a,
                        b: data.b,
                        c: data.c,
                        d: data.d,
                        tx: data.tx,
                        ty: data.ty,
                        valid: true
                    };
                    console.log('[polymap] Affine chargée depuis Lua =', state.affine);
                }
                break;
            }

            case 'startCalibration': {
                if (typeof data.worldX === 'number' && typeof data.worldY === 'number') {
                    startCalibration(data.worldX, data.worldY);
                }
                break;
            }
        }
    });

    resizeCanvas();
})();
