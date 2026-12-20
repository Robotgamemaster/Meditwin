// Shared, lightweight animation controller for the actual Three.js anatomy meshes.
// All effects are illustrative teaching visuals, not physiological simulations.
export function createModelEffects(getModel, getStructures) {
    let raf = 0;
    let active = null;
    let startedAt = 0;
    let lastFrame = 0;
    const originals = new Map();
    let categoryMap = new Map();

    function getMeshes() {
        const model = getModel();
        if (!model) return [];
        const meshes = [];
        model.traverse(object => {
            if (!object.isMesh) return;
            if (!originals.has(object.uuid)) {
                const materials = (Array.isArray(object.material) ? object.material : [object.material]).filter(Boolean);
                originals.set(object.uuid, {
                    scale: object.scale.clone(),
                    materials: materials.map(material => ({
                        material,
                        emissive: material.emissive?.clone?.() || null,
                        emissiveIntensity: material.emissiveIntensity,
                        opacity: material.opacity,
                        transparent: material.transparent
                    }))
                });
            }
            meshes.push(object);
        });
        return meshes;
    }

    function categoryOf(mesh) {
        return categoryMap.get(mesh.uuid) || "other";
    }

    function nameOf(mesh) {
        return `${mesh.name || ""} ${mesh.parent?.name || ""}`.toLowerCase();
    }

    function matches(mesh, category, pattern) {
        return (category && categoryOf(mesh) === category) || (pattern && pattern.test(nameOf(mesh)));
    }

    function selectMeshes(category, pattern, fallbackCategory = null) {
        const meshes = getMeshes();
        // Prefer specifically named structures; only fall back to a broad category
        // when the model does not expose useful anatomical names.
        let found = pattern ? meshes.filter(mesh => pattern.test(nameOf(mesh))) : [];
        if (!found.length && category) found = meshes.filter(mesh => categoryOf(mesh) === category);
        if (!found.length && fallbackCategory) found = meshes.filter(mesh => categoryOf(mesh) === fallbackCategory);
        return found;
    }

    function restore() {
        const model = getModel();
        if (!model) return;
        model.traverse(object => {
            if (!object.isMesh) return;
            const original = originals.get(object.uuid);
            if (!original) return;
            object.scale.copy(original.scale);
            original.materials.forEach(saved => {
                if (saved.emissive && saved.material.emissive) saved.material.emissive.copy(saved.emissive);
                if (saved.emissiveIntensity !== undefined) saved.material.emissiveIntensity = saved.emissiveIntensity;
                if (saved.opacity !== undefined) saved.material.opacity = saved.opacity;
                if (saved.transparent !== undefined) saved.material.transparent = saved.transparent;
            });
        });
    }

    function glow(mesh, colour, intensity) {
        const original = originals.get(mesh.uuid);
        if (!original) return;
        original.materials.forEach(saved => {
            if (saved.material.emissive) {
                saved.material.emissive.set(colour);
                saved.material.emissiveIntensity = intensity;
            }
        });
    }

    function start(effect) {
        stop();
        if (!getModel()) return false;
        active = effect;
        startedAt = performance.now();
        lastFrame = startedAt;
        const tick = now => {
            if (!active || !getModel()) return;
            const elapsed = (now - startedAt) / 1000;
            const dt = Math.min((now - lastFrame) / 1000, 0.05);
            lastFrame = now;
            active.update(elapsed, dt, now);
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return true;
    }

    function stop() {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        active = null;
        restore();
    }

    function playPulse(mode = "heart") {
        const config = {
            heart: { targets: selectMeshes("organs", /heart|cardiac/), colour: 0xff365d, speed: 2.2, amount: 0.075 },
            breathing: { targets: selectMeshes(null, /lung|pulmonary|diaphragm/, "organs"), colour: 0x42bfff, speed: 0.75, amount: 0.055 },
            muscle: { targets: selectMeshes("muscles", null), colour: 0xffa13d, speed: 1.5, amount: 0.045 }
        }[mode];
        if (!config?.targets.length) return false;
        return start({ update: t => {
            const wave = (Math.sin(t * Math.PI * 2 * config.speed) + 1) / 2;
            config.targets.forEach(mesh => {
                const base = originals.get(mesh.uuid)?.scale;
                if (!base) return;
                const factor = 1 + wave * config.amount;
                mesh.scale.set(base.x * factor, base.y * factor, base.z * factor);
                glow(mesh, config.colour, 0.15 + wave * 0.8);
            });
        }});
    }

    function playNeuroTrace(path) {
        const steps = path?.steps || ["brain", "spinal cord", "nerves", "muscles"];
        const groups = steps.map(step => {
            const term = String(step).toLowerCase();
            const pattern = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/s$/, ""), "i");
            let matchesFound = getMeshes().filter(mesh => pattern.test(nameOf(mesh)));
            if (!matchesFound.length && /brain|spinal cord|nerve|muscle/.test(term)) {
                const cat = /brain/.test(term) ? "organs" : /muscle/.test(term) ? "muscles" : "nerves";
                matchesFound = getMeshes().filter(mesh => categoryOf(mesh) === cat);
            }
            return matchesFound;
        });
        const all = groups.flat();
        if (!all.length) return false;
        const segmentDuration = 0.8;
        return start({ update: t => {
            const index = Math.floor(t / segmentDuration) % Math.max(groups.length, 1);
            groups.forEach((group, i) => group.forEach(mesh => {
                const base = originals.get(mesh.uuid)?.scale;
                if (!base) return;
                const activeStep = i === index;
                mesh.scale.copy(base).multiplyScalar(activeStep ? 1.035 : 1);
                glow(mesh, activeStep ? 0x35e7ff : 0x102030, activeStep ? 1.15 : 0.05);
            }));
        }});
    }

    function applyScenario(id, value) {
        const amount = Math.max(0, Math.min(100, Number(value) || 0));
        if (id === "flow") {
            const vessels = selectMeshes("arteries", /artery|arterial|aorta/);
            if (!vessels.length) return false;
            stop();
            vessels.forEach(mesh => {
                const base = originals.get(mesh.uuid)?.scale;
                if (!base) return;
                const factor = 1 - amount / 100 * 0.22;
                mesh.scale.set(base.x * factor, base.y * factor, base.z * factor);
                glow(mesh, 0xff344c, 0.2 + amount / 100 * 1.1);
            });
            return true;
        }
        if (id === "breathing") {
            const lungs = selectMeshes(null, /lung|pulmonary|diaphragm/, "organs");
            if (!lungs.length) return false;
            const rate = Math.max(6, Math.min(30, amount));
            return start({ update: t => {
                const wave = Math.sin(t * Math.PI * 2 * rate / 60);
                lungs.forEach(mesh => {
                    const base = originals.get(mesh.uuid)?.scale;
                    if (!base) return;
                    const factor = 1 + wave * 0.035;
                    mesh.scale.set(base.x * factor, base.y * factor, base.z * factor);
                    glow(mesh, 0x42bfff, 0.25 + Math.max(0, wave) * 0.55);
                });
            }});
        }
        return false;
    }

    function refresh() {
        stop();
        originals.clear();
        categoryMap = new Map((getStructures?.() || []).map(item => [item.id, item.category]));
        getMeshes();
    }

    return { playPulse, playNeuroTrace, applyScenario, stop, refresh };
}
