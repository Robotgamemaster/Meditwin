import { SIGNAL_PATHS } from "./signalPath.js";

export function renderNeuroTrace(container, context = {}) {
    if (!container) return;
    container.innerHTML = "";
    const select = document.createElement("select");
    SIGNAL_PATHS.forEach((path, index) => {
        const option = document.createElement("option");
        option.value = index;
        option.textContent = path.name;
        select.append(option);
    });
    const play = document.createElement("button");
    play.textContent = "Trace pathway on 3D model";
    const stop = document.createElement("button");
    stop.textContent = "Stop pathway";
    const display = document.createElement("div");
    display.className = "feature-card";
    const note = document.createElement("p");
    note.className = "muted";
    note.textContent = "Illustrative educational pathway. The highlighted meshes represent a simplified route, not measured nerve activity.";
    function showSteps() {
        display.innerHTML = "";
        const path = SIGNAL_PATHS[Number(select.value)];
        path.steps.forEach((step, index) => {
            const row = document.createElement("div");
            row.className = "feature-row";
            row.textContent = `${index + 1}. ${step}`;
            display.append(row);
        });
        const explanation = document.createElement("p");
        explanation.textContent = path.explanation;
        display.append(explanation);
    }
    select.onchange = showSteps;
    play.onclick = () => {
        const path = SIGNAL_PATHS[Number(select.value)];
        const ok = context.effects?.playNeuroTrace(path);
        note.textContent = ok
            ? "Pathway signal is now travelling across matching 3D model structures."
            : "No matching pathway meshes were found. Check the model's structure names and classifications.";
    };
    stop.onclick = () => {
        context.effects?.stop();
        note.textContent = "Pathway animation stopped.";
    };
    showSteps();
    container.append(select, play, stop, display, note);
    container._cleanup = () => context.effects?.stop();
}
