import { SCENARIOS } from "./scenarios.js";

export function renderScenarioEngine(container, context = {}) {
    if (!container) return;
    container.innerHTML = "";
    const select = document.createElement("select");
    SCENARIOS.forEach((scenario, index) => {
        const option = document.createElement("option");
        option.value = index;
        option.textContent = scenario.name;
        select.append(option);
    });
    const description = document.createElement("p");
    const label = document.createElement("label");
    const slider = document.createElement("input");
    slider.type = "range";
    slider.style.width = "100%";
    const value = document.createElement("b");
    const output = document.createElement("div");
    output.className = "feature-card";
    const apply = document.createElement("button");
    apply.textContent = "Apply scenario to 3D model";
    const reset = document.createElement("button");
    reset.textContent = "Stop / reset model effect";
    const status = document.createElement("p");
    status.className = "muted";
    const disclaimer = document.createElement("p");
    disclaimer.className = "warning-text";
    disclaimer.textContent = "Educational toy model only. It does not predict real physiology or provide medical advice.";
    function update() {
        const scenario = SCENARIOS[Number(select.value)];
        slider.min = scenario.min;
        slider.max = scenario.max;
        slider.value = Math.min(Math.max(Number(slider.value) || scenario.min, scenario.min), scenario.max);
        description.textContent = scenario.description;
        value.textContent = `${slider.value}${scenario.unit}`;
        const result = scenario.calculate(Number(slider.value));
        output.textContent = result.message;
        if (result.relativeFlow !== undefined) {
            const meter = document.createElement("div");
            meter.className = "meter";
            const span = document.createElement("span");
            span.style.width = `${result.relativeFlow}%`;
            meter.append(span);
            output.append(meter);
        }
        status.textContent = "Change the parameter, then apply it to the 3D anatomy model.";
    }
    select.onchange = update;
    slider.oninput = update;
    apply.onclick = () => {
        const scenario = SCENARIOS[Number(select.value)];
        const ok = context.effects?.applyScenario(scenario.id, Number(slider.value));
        status.textContent = ok
            ? "Scenario effect applied to matching 3D structures."
            : "No matching 3D structures were found for this scenario. Check StructureSense classifications.";
    };
    reset.onclick = () => {
        context.effects?.stop();
        status.textContent = "Model effect stopped and transforms restored.";
    };
    label.append("Scenario parameter ", value);
    container.append(select, description, label, slider, output, apply, reset, status, disclaimer);
    update();
    container._cleanup = () => context.effects?.stop();
}
