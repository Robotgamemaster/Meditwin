export const DEEPSCOPE_MODELS = [
  { id:"heart", name:"Heart", system:"Cardiovascular", file:"heart.glb", aliases:["heart","cardiac","myocardium"], description:"A teaching model of the heart and its major attached vessels." },
  { id:"brain", name:"Brain", system:"Nervous", file:"brain.glb", aliases:["brain","cerebrum","cerebellum"], description:"A teaching model showing the brain, cerebellum and brain stem." },
  { id:"lungs", name:"Lungs", system:"Respiratory", file:"lungs.glb", aliases:["lung","lungs","pulmonary"], description:"A teaching model of the lungs, windpipe and main bronchi." },
  { id:"eye", name:"Eye", system:"Sensory", file:"eye.glb", aliases:["eye","eyeball","ocular"], description:"A teaching model of the eyeball, eye muscles and optic nerve." },
  { id:"kidneys", name:"Kidneys and bladder", system:"Urinary", file:"kidneys.glb", aliases:["kidney","kidneys","renal","bladder"], description:"A teaching model of the kidneys, urinary tract and bladder." },
  { id:"liver", name:"Liver", system:"Digestive", file:"liver.glb", aliases:["liver","hepatic","gallbladder"], description:"A teaching model of the liver, gallbladder and attached ducts." },
  { id:"stomach", name:"Stomach", system:"Digestive", file:"stomach.glb", aliases:["stomach","gastric","duodenum"], description:"A teaching model of the stomach and nearby digestive structures." },
  { id:"intestines", name:"Intestines", system:"Digestive", file:"intestines.glb", aliases:["intestine","intestines","colon","bowel","appendix"], description:"A teaching model of the small and large intestines." },
  { id:"tooth", name:"Molar tooth", system:"Sensory", file:"tooth.glb", aliases:["tooth","molar","teeth"], description:"A cutaway teaching model of tooth layers and pulp." },
  { id:"inner-ear", name:"Inner ear", system:"Sensory", file:"inner-ear.glb", aliases:["ear","cochlea","vestibular"], description:"An enlarged teaching model of the inner ear." },
  { id:"skin", name:"Skin cross-section", system:"Integumentary", file:"skin.glb", aliases:["skin","dermis","epidermis"], description:"A teaching cross-section of skin layers and associated structures." },
  { id:"tongue", name:"Tongue", system:"Digestive / Sensory", file:"tongue.glb", aliases:["tongue","lingual","epiglottis"], description:"A teaching model of the tongue and epiglottis." }
];

export function findDeepScopeModel(structureName="") {
  const value=String(structureName).toLowerCase().replace(/[_-]+/g," ");
  return DEEPSCOPE_MODELS.find(item=>item.aliases.some(alias=>value.includes(alias))) || null;
}

function make(tag, className, text) {
  const el=document.createElement(tag);
  if(className) el.className=className;
  if(text!==undefined) el.textContent=text;
  return el;
}

export function renderDeepScope(container, { selectedName="", onLoad, onBack }={}) {
  container.innerHTML="";
  const intro=make("p","muted","Choose a detailed model. Only the selected GLB is loaded, keeping memory use low.");
  container.append(intro);
  const selected=findDeepScopeModel(selectedName);
  if(selected){
    const banner=make("div","feature-card");
    banner.append(make("strong","",`Selected in full-body model: ${selected.name}`));
    banner.append(make("p","muted",selected.description));
    const open=make("button","primary-action","Explore selected structure");
    open.addEventListener("click",()=>onLoad?.(selected.id));
    banner.append(open);
    container.append(banner);
  }
  const heading=make("h3","","Anatomy library");
  container.append(heading);
  const grid=make("div","deepscope-grid");
  DEEPSCOPE_MODELS.forEach(item=>{
    const card=make("div","deepscope-card");
    card.append(make("strong","",item.name));
    card.append(make("small","",item.system));
    card.append(make("p","muted",item.description));
    const button=make("button","","Load model");
    button.addEventListener("click",()=>onLoad?.(item.id));
    card.append(button);
    grid.append(card);
  });
  container.append(grid);
  const back=make("button","","Return to full-body model");
  back.addEventListener("click",()=>onBack?.());
  container.append(back);
}

export function renderDeepScopeParts(container, root, onSelect) {
  container.innerHTML="";
  const meshes=[];
  const materials=new Set();
  root.traverse(node=>{
    if(node.isMesh){
      meshes.push(node);
      (Array.isArray(node.material)?node.material:[node.material]).forEach(m=>{if(m?.name)materials.add(m.name);});
    }
  });
  const summary=make("div","feature-card",`${meshes.length} selectable mesh${meshes.length===1?"":"es"} · ${materials.size} named material${materials.size===1?"":"s"}`);
  container.append(summary);
  if(meshes.length===0){container.append(make("p","warning-text","No mesh nodes were found in this model."));return;}
  const note=make("p","muted",meshes.length===1
    ? "This file contains one selectable mesh. Its material regions may have different colours, but they cannot be independently selected unless the source geometry separates them."
    : "Select a mesh below or click it directly in the 3D viewer. Only independently modelled meshes can be isolated.");
  container.append(note);
  meshes.forEach((mesh,index)=>{
    const button=make("button","deepscope-part",mesh.name||`Unnamed mesh ${index+1}`);
    button.addEventListener("click",()=>onSelect?.(mesh));
    container.append(button);
  });
}
