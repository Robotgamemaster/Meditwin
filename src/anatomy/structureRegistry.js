const structures = new Map();
const relationships = [];
export function registerStructure(data){if(!data?.id)return null;const old=structures.get(data.id)||{};const value={...old,...data,relationships:old.relationships||data.relationships||[]};structures.set(data.id,value);return value;}
export function getStructure(id){return structures.get(id)||null;}
export function getAllStructures(){return [...structures.values()];}
export function getStructuresByCategory(category){return getAllStructures().filter(s=>s.category===category);}
export function updateStructure(id,patch){const item=structures.get(id);if(!item)return null;Object.assign(item,patch);return item;}
export function addRelationship(a,b,type,description=''){if(!a||!b)return;const rel={from:a,to:b,type,description};if(!relationships.some(r=>r.from===a&&r.to===b&&r.type===type))relationships.push(rel);return rel;}
export function getRelationships(id){return relationships.filter(r=>r.from===id||r.to===id);}
export function getAllRelationships(){return [...relationships];}
export function getStructureCount(){return structures.size;}
export function clearRegistry(){structures.clear();relationships.length=0;}
