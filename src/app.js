import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { scanAnatomyModel } from "./features/structuresense/structureSense.js";
import { getStructure, getAllStructures, clearRegistry } from "./anatomy/structureRegistry.js";
import { createModelEffects } from "./core/modelEffects.js";
import { renderBodyGraph } from "./features/bodygraph/bodyGraph.js";
import { renderNeuroTrace } from "./features/neurotrace/neuroTrace.js";
import { renderDebugger } from "./features/debugger/anatomyDebugger.js";
import { renderScenarioEngine } from "./features/scenario/scenarioEngine.js";
import { renderBioPulse } from "./features/biopulse/bioPulse.js";
import { renderAnatomyEscape } from "./features/anatomyescape/anatomyEscape.js";
import { renderOffline } from "./features/offline/offlineManager.js";
import { DEEPSCOPE_MODELS, findDeepScopeModel, renderDeepScope, renderDeepScopeParts } from "./features/deepscope/deepScope.js";

const $ = id => document.getElementById(id);
const canvas = $("human-model");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x080d18);
const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 1000);
camera.position.set(0, 1.5, 5);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "low-power" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
scene.add(new THREE.AmbientLight(0xffffff, 1.5));
const keyLight = new THREE.DirectionalLight(0xffffff, 2);
keyLight.position.set(4, 6, 5);
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0x6688ff, 0.7);
fillLight.position.set(-4, 2, -4);
scene.add(fillLight);

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const bodyPaths = { male: "./models/anatomy-male.glb", female: "./models/anatomy-female.glb" };
const deepPaths = Object.fromEntries(DEEPSCOPE_MODELS.map(item => [item.id, `./models/deepscope/${item.file}`]));
const colours = { skin:0xd9a477, skeleton:0xe8dfc8, muscles:0xb74752, organs:0xd66b82, arteries:0xe53945, veins:0x397bd1, nerves:0xf1cf42, other:0x9ca3af };
const descriptions = { skin:"Protective outer covering of the body.", skeleton:"Supports the body, protects structures and works with muscles for movement.", muscles:"Contractile tissues that produce movement and help maintain posture.", organs:"Specialised structures that perform important body functions.", arteries:"Blood vessels that carry blood away from the heart.", veins:"Blood vessels that return blood towards the heart.", nerves:"Structures that transmit signals between the central nervous system and the body.", other:"This structure has not yet been classified." };

let bodyModel = null;
let detailModel = null;
let detailRoot = null;
let selected = null;
let rotating = true;
let loading = false;
let detailMode = false;
let activeFeatureCleanup = null;
const originalMaterials = new Map();
const modelEffects = createModelEffects(() => bodyModel, () => getAllStructures());

function log(message, type="info") {
  const output=$("console-output");
  if(output){const line=document.createElement("div");line.className=`console-line ${type}`;line.textContent=`[${new Date().toLocaleTimeString()}] ${message}`;output.append(line);output.scrollTop=output.scrollHeight;}
  console.log(message);
}
function loadingUI(active,message="Loading anatomy model…") { $("loading")?.classList.toggle("hidden",!active); if($("loading-text")) $("loading-text").textContent=message; }
function category(mesh) { return getStructure(mesh.uuid)?.category || "other"; }
function layerVisibility(){const result={};document.querySelectorAll("[data-layer]").forEach(input=>result[input.dataset.layer]=input.checked);return result;}
function applyLayers(){if(!bodyModel)return;const visible=layerVisibility();bodyModel.traverse(node=>{if(node.isMesh)node.visible=visible[category(node)]!==false;});}
function colourBodyModel(){originalMaterials.clear();bodyModel.traverse(node=>{if(!node.isMesh)return;originalMaterials.set(node.uuid,node.material);const colour=colours[category(node)]??colours.other;const list=(Array.isArray(node.material)?node.material:[node.material]).map(material=>{const clone=material.clone();if(clone.color)clone.color.setHex(colour);clone.transparent=category(node)==="skin";clone.opacity=category(node)==="skin"?0.23:1;clone.depthWrite=category(node)!=="skin";return clone;});node.material=Array.isArray(node.material)?list:list[0];});}
function frameObject(object, targetSize=2.3){const box=new THREE.Box3().setFromObject(object);const size=box.getSize(new THREE.Vector3());const center=box.getCenter(new THREE.Vector3());const max=Math.max(size.x,size.y,size.z)||1;object.position.sub(center);if(targetSize)object.scale.multiplyScalar(targetSize/max);const framed=new THREE.Box3().setFromObject(object);const framedSize=framed.getSize(new THREE.Vector3());const distance=Math.max(framedSize.x,framedSize.y,framedSize.z)*1.8;camera.position.set(0,framedSize.y*0.08,distance);camera.near=Math.max(0.001,distance/200);camera.far=Math.max(100,distance*100);camera.updateProjectionMatrix();controls.target.set(0,0,0);controls.update();}
function disposeObject(object){if(!object)return;object.traverse(node=>{if(node.isMesh){node.geometry?.dispose();(Array.isArray(node.material)?node.material:[node.material]).forEach(material=>material?.dispose());}});}
function clearDetailModel(){if(detailRoot){scene.remove(detailRoot);disposeObject(detailRoot);}detailRoot=null;detailModel=null;detailMode=false;}
function restoreBodyModel(){clearDetailModel();if(bodyModel){scene.add(bodyModel);detailMode=false;frameObject(bodyModel,2.3);applyLayers();}selected=null;$("model-status").textContent=bodyModel?"Full-body model":"No model";$("inspector-model").textContent=$("body-type")?.value||"—";$("selected-object").textContent="Nothing selected";$("object-description").textContent="Select an anatomical structure in the viewer.";$("active-system").textContent="—";$("explore-organ")?.classList.add("hidden");log("Returned to full-body anatomy model.");}
function showBodyDetails(mesh){selected=mesh;const structure=getStructure(mesh.uuid);const cat=structure?.category||"other";const name=structure?.name||mesh.name||"Unnamed structure";$("selected-object").textContent=name;$("object-description").textContent=descriptions[cat]||descriptions.other;$("active-system").textContent=cat;const details=$("organ-details");details.innerHTML="";[["Name",name],["Category",cat],["Confidence",`${Math.round((structure?.confidence||0)*100)}%`],["Matched term",structure?.matchedTerm||"None"],["Method",structure?.method||"Unknown"],["Visible",mesh.visible?"Yes":"No"]].forEach(([label,value])=>{const row=document.createElement("div");row.className="detail-row";const strong=document.createElement("strong");strong.textContent=label+": ";const span=document.createElement("span");span.textContent=String(value);row.append(strong,span);details.append(row);});
  const deep=findDeepScopeModel(name);const explore=$("explore-organ");if(explore){explore.classList.toggle("hidden",!deep);explore.dataset.model=deep?.id||"";explore.textContent=deep?`Explore ${deep.name} in DeepScope`:"Explore Internals";}
  log(`Selected ${name} (${cat})`);
}
function showDetailPart(mesh){selected=mesh;$("selected-object").textContent=mesh.name||"Unnamed component";$("object-description").textContent="Selected component of the detailed anatomy model. The level of independent selection depends on how the source GLB separates its geometry.";$("active-system").textContent="DeepScope component";const details=$("organ-details");details.innerHTML="";const mat=Array.isArray(mesh.material)?mesh.material:[mesh.material];[["Mesh",mesh.name||"Unnamed"],["Geometry vertices",mesh.geometry?.attributes?.position?.count??"Unknown"],["Material(s)",mat.map(m=>m?.name||"Unnamed material").join(", ")],["Parent",mesh.parent?.name||"Scene root"]].forEach(([k,v])=>{const row=document.createElement("div");row.className="detail-row";const b=document.createElement("strong");b.textContent=k+": ";const s=document.createElement("span");s.textContent=String(v);row.append(b,s);details.append(row);});log(`DeepScope component selected: ${mesh.name||"unnamed mesh"}`);}

async function loadBodyModel(type){if(loading)return;loading=true;loadingUI(true,"Loading full-body anatomy…");$("model-status").textContent="Loading…";try{clearDetailModel();if(bodyModel){scene.remove(bodyModel);disposeObject(bodyModel);bodyModel=null;}selected=null;log(`Loading ${type} full-body model`);const gltf=await loader.loadAsync(bodyPaths[type],xhr=>{if(xhr.total){const pct=Math.round(xhr.loaded/xhr.total*100);$("progress-bar").style.width=pct+"%";$("loading-percent").textContent=pct+"%";}});bodyModel=gltf.scene;clearRegistry();const scan=scanAnatomyModel(bodyModel);modelEffects.refresh();colourBodyModel();scene.add(bodyModel);frameObject(bodyModel,2.3);applyLayers();$("model-status").textContent="Loaded";$("inspector-model").textContent=type;$("structure-count").textContent=scan.totalMeshes;$("selected-object").textContent="Nothing selected";$("object-description").textContent="Select an anatomical structure in the viewer.";$("explore-organ")?.classList.add("hidden");log(`StructureSense recognised ${scan.recognised}/${scan.totalMeshes} meshes`);}catch(error){console.error(error);$("model-status").textContent="Load failed";log(`Full-body model failed: ${error.message}`,"error");}finally{loading=false;loadingUI(false);}}

async function loadDeepScopeModel(id){const item=DEEPSCOPE_MODELS.find(model=>model.id===id);if(!item)return;if(loading)return;loading=true;loadingUI(true,`Loading detailed ${item.name} model…`);try{clearDetailModel();if(bodyModel)scene.remove(bodyModel);log(`Loading DeepScope model: ${item.name}`);const gltf=await loader.loadAsync(deepPaths[id]);detailModel=gltf.scene;detailRoot=new THREE.Group();detailRoot.name=`DeepScope ${item.name}`;detailRoot.add(detailModel);scene.add(detailRoot);frameObject(detailRoot,2.3);detailMode=true;selected=null;$("model-status").textContent=`DeepScope: ${item.name}`;$("inspector-model").textContent=`DeepScope / ${item.name}`;$("selected-object").textContent=item.name;$("object-description").textContent=item.description;$("active-system").textContent=item.system;const parts=$("deepscope-parts");if(parts)renderDeepScopeParts(parts,detailRoot,showDetailPart);log(`DeepScope loaded ${item.name}. Select a mesh in the viewer or component list.`);}catch(error){console.error(error);$("model-status").textContent="Detailed model unavailable";log(`Could not load ${item.name}: ${error.message}. Add ${item.file} to models/deepscope/ and try again.`,"error");if(bodyModel)scene.add(bodyModel);detailMode=false;}finally{loading=false;loadingUI(false);}}

const raycaster=new THREE.Raycaster();const pointer=new THREE.Vector2();canvas.addEventListener("click",event=>{const active=detailMode?detailRoot:bodyModel;if(!active)return;const rect=canvas.getBoundingClientRect();pointer.x=((event.clientX-rect.left)/rect.width)*2-1;pointer.y=-((event.clientY-rect.top)/rect.height)*2+1;raycaster.setFromCamera(pointer,camera);const meshes=[];active.traverse(node=>{if(node.isMesh&&node.visible)meshes.push(node);});const hit=raycaster.intersectObjects(meshes,false)[0];if(hit){if(detailMode)showDetailPart(hit.object);else showBodyDetails(hit.object);}});

document.querySelectorAll("[data-layer]").forEach(input=>input.addEventListener("change",applyLayers));$("body-type").addEventListener("change",event=>loadBodyModel(event.target.value));$("explore-organ")?.addEventListener("click",()=>{const id=$("explore-organ").dataset.model;if(id){activateFeature("deepscope");loadDeepScopeModel(id);}});$("reset-camera").onclick=()=>{const active=detailMode?detailRoot:bodyModel;if(active)frameObject(active,2.3);};$("rotation-toggle").onclick=()=>{rotating=!rotating;$("rotation-toggle").textContent=rotating?"Pause rotation":"Resume rotation";};$("show-all-structures").onclick=()=>{document.querySelectorAll("[data-layer]").forEach(input=>input.checked=true);applyLayers();};$("isolate-structure").onclick=()=>{if(detailMode&&selected){detailRoot.traverse(node=>{if(node.isMesh)node.visible=node===selected;});return;}if(!selected||!bodyModel){log("Select a structure first","warning");return;}bodyModel.traverse(node=>{if(node.isMesh)node.visible=node===selected;});};$("zoom-in").onclick=()=>{camera.position.multiplyScalar(.9);controls.update();};$("zoom-out").onclick=()=>{camera.position.multiplyScalar(1.1);controls.update();};

function resize(){const width=canvas.clientWidth,height=canvas.clientHeight;if(!width||!height)return;camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height);}new ResizeObserver(resize).observe(canvas);window.addEventListener("resize",resize);resize();

const featureRenderers={
  bodygraph:el=>renderBodyGraph(el,name=>{const found=getAllStructures().find(s=>s.name.toLowerCase().includes(name.toLowerCase())||s.category===name);if(found?.mesh)showBodyDetails(found.mesh);}),
  neurotrace:el=>renderNeuroTrace(el,{effects:modelEffects}),
  debugger:el=>renderDebugger(el,selected?selected.uuid:null),
  scenario:el=>renderScenarioEngine(el,{effects:modelEffects}),
  biopulse:el=>renderBioPulse(el,{effects:modelEffects}),
  structuresense:el=>{el.innerHTML="";const all=getAllStructures();const counts=all.reduce((acc,item)=>(acc[item.category]=(acc[item.category]||0)+1,acc),{});const p=document.createElement("p");p.textContent=`Scanned ${all.length} meshes.`;el.append(p);Object.entries(counts).forEach(([name,count])=>{const row=document.createElement("div");row.className="feature-row";row.textContent=`${name}: ${count}`;el.append(row);});const note=document.createElement("p");note.className="muted";note.textContent="Classification is based on available mesh names and metadata. Review low-confidence results in Anatomy Debugger.";el.append(note);},
  anatomyescape:renderAnatomyEscape,
  offline:renderOffline,
  deepscope:el=>renderDeepScope(el,{selectedName:selected?.name||"",onLoad:loadDeepScopeModel,onBack:restoreBodyModel})
};
function activateFeature(name){if(activeFeatureCleanup){activeFeatureCleanup();activeFeatureCleanup=null;}const panel=$("feature-panel");const titles={bodygraph:"BodyGraph",neurotrace:"NeuroTrace",debugger:"Anatomy Debugger",scenario:"ScenarioEngine",biopulse:"BioPulse",structuresense:"StructureSense",anatomyescape:"AnatomyEscape",offline:"MedTwin Offline",deepscope:"DeepScope"};const title=document.createElement("h2");title.textContent=titles[name]||name;const body=document.createElement("div");body.id="active-feature-content";body.className="feature-content";panel.innerHTML="";panel.append(title,body);featureRenderers[name]?.(body);activeFeatureCleanup=body._cleanup||null;document.querySelectorAll("[data-feature]").forEach(button=>button.classList.toggle("active",button.dataset.feature===name));}
document.querySelectorAll("[data-feature]").forEach(button=>button.addEventListener("click",()=>activateFeature(button.dataset.feature)));
function animate(){requestAnimationFrame(animate);if(!detailMode&&bodyModel&&rotating&&!selected)bodyModel.rotation.y+=.0012;else if(detailMode&&detailRoot&&rotating&&!selected)detailRoot.rotation.y+=.0012;controls.update();renderer.render(scene,camera);}animate();
log("MedTwin AI initialising");activateFeature("bodygraph");loadBodyModel($("body-type").value||"male");
