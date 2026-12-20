import { PULSE_MODES } from "./animations.js";

export function renderBioPulse(container, context = {}) {
    if (!container) return;
    container.innerHTML = "";
    const select = document.createElement("select");
    PULSE_MODES.forEach(mode => {
        const option = document.createElement("option");
        option.value = mode.id;
        option.textContent = mode.name;
        select.append(option);
    });
    const play = document.createElement("button");
    play.textContent = "Apply to 3D model";
    const stop = document.createElement("button");
    stop.textContent = "Stop animation";
    const status = document.createElement("p");
    status.className = "muted";
    status.textContent = "Choose an animation and apply it to the anatomical model.";
    const info = document.createElement("div");
    info.className = "feature-card";
    info.textContent = PULSE_MODES[0].description;
    select.onchange = () => {
        const mode = PULSE_MODES.find(item => item.id === select.value);
        info.textContent = mode?.description || "";
    };
    play.onclick = () => {
        const ok = context.effects?.playPulse(select.value);
        status.textContent = ok
            ? `${select.options[select.selectedIndex].text} is now animating the 3D anatomy model.`
            : "No suitable meshes were found. Check StructureSense classifications for this model.";
    };
    stop.onclick = () => {
        context.effects?.stop();
        status.textContent = "Model animation stopped and original mesh transforms restored.";
    };
    container.append(select, play, stop, status, info);
    container._cleanup = () => context.effects?.stop();
}
