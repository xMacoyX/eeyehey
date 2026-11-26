import * as THREE from 'three';
import {createKit} from './model-kit.js';
import {AUXILIARY_PARTS,TURBINE_SYSTEMS,SHAFT_HEIGHT,VALVE_LAYOUT,buildAuxiliaries} from './turbine-systems.js';
import {buildTurbineTrain} from './turbine-train.js';
import {buildGenerator} from './turbine-alternator.js';
export {TURBINE_SYSTEMS,SHAFT_HEIGHT,VALVE_LAYOUT} from './turbine-systems.js';
export {TURBINE_STAGES,TURBINE_FLOW} from './turbine-train.js';

export const TURBINE_SOURCES={geothermal:'https://toshiba.com/taes/geothermal-power-solutions/',synchronization:'https://www.woodward.com/products/wp-content/uploads/sites/3/2024/08/37215_E.pdf'};
// Original schematic geometry: a single-flow, seven-stage turbine. Dimensions are illustrative.
export const TURBINE_PARTS=[
 ...VALVE_LAYOUT.map(({id,type})=>[id,`${type==='stop'?'Main stop valve':'Main control valve'} ${id.endsWith('a')?'A':'B'}`,type==='stop'?'This hydraulically held-open MSV isolates its steam train on a trip. A spring housing above the oil cylinder closes it when trip oil is released; the collar on the stem shows its travel. Both stop valves are open in the reset state and close together.':'This hydraulic MCV meters steam into the steam chest at the turbine inlet. A servo valve on its actuator positions the stem, and both control-valve stems follow the same governor demand.']),
 ['steam-chest','Steam chest','A cross-drum above the inlet belt receives steam from both control valves and feeds the first nozzle row at the front of the turbine.'],
 ['inlet-piping','Twin steam admission piping','Each side has its own separator/scrubber steam stub, MSV, MCV and a flanged riser into one end of the common steam chest.'],
 ['upper-casing','Upper turbine casing','Removable upper half of the horizontally split casing. It widens from the inlet belt to the exhaust as the steam expands, and is bolted to the lower half along the joint flange.',true],
 ['lower-casing','Lower turbine casing','Lower half supports the stationary flow path. Paws at the inlet end rest on sliding supports so the casing can grow as it heats, and drains run to a common header.',true],
 ['diaphragms','Diaphragms / nozzle rows','Seven stationary nozzle rows, one ahead of each moving row, turn and speed up the steam. Each diaphragm seals against the shaft with labyrinth strips.'],
 ['turbine-rotor','Turbine rotor & blades','Seven bladed discs on one forged shaft. Steam passes through them in a single direction, from the inlet end to the exhaust, and the blades lengthen stage by stage as it expands. Short stages carry shroud bands; the two long last stages are twisted and tied with lacing wire.'],
 ['gland-seals','Gland seals','Labyrinth rings where the shaft leaves each end of the casing limit steam leakage and air ingress. Small pipes supply sealing steam and carry away leak-off.'],
 ['exhaust-hood','Exhaust hood','The single hood at the generator end collects steam from the last stage and turns it downward into the condenser connection below the deck. A relief diaphragm on top protects it from overpressure.',true],
 ['journal-bearings','Turbine journal bearings','Tilting-pad oil-film bearings support the turbine shaft radially at both ends. Probes monitor pad temperature and shaft vibration.'],
 ['thrust-bearing','Thrust bearing','Pads on both sides of a shaft collar locate the rotor axially and carry the steam thrust of the single-flow blading. A toothed wheel and probes at the shaft end measure speed.'],
 ['bearing-pedestals','Bearing pedestals','Cast pedestals cradle each bearing in a saddle and transfer its load into the foundation. The bearing caps are left off to show the bearings.'],
 ['coupling','Turbine–generator coupling','Two bolted flanges directly couple both shafts: no gearbox. All rotor elements share one speed.'],
 ['turning-gear','Turning gear','A motor-driven pinion engages the toothed wheel on the coupling to turn the stopped shaft slowly while it cools, so the rotor does not bow. It is swung clear while the unit runs.'],
 ['stator-frame','Generator stator frame','The ribbed frame and bolted end shields enclose and support the generator core and its cooling-air circuit. Feet along both sides carry it on the deck.',true],
 ['stator-core','Generator stator core','Stationary laminated steel, stacked in packets with ventilation ducts between them and clamped by end plates and key bars, surrounds a visible air gap.'],
 ['stator-windings','Stator & end windings','Three-phase copper bars lie in the core slots and cross over in a braced basket at each end. Phase rings at the exciter end collect them for the main leads.'],
 ['generator-rotor','Two-pole generator rotor','Cylindrical forged field rotor. Wedges close the field-winding slots on either side of the two solid pole faces, retaining rings hold the end windings, and shaft fans drive the cooling air. At 60 Hz a two-pole machine turns at 3600 rpm.'],
 ['generator-bearings','Generator bearings','Separate tilting-pad journal bearings support the generator shaft at both ends and the exciter outboard end.'],
 ['air-coolers','TEWAC-style air coolers','Top-mounted air-to-water coolers recirculate enclosed generator air through finned tube banks. Cooling water enters and leaves through the flanged nozzles on the water boxes.'],
 ['terminal-box','Main leads & isolated-phase bus','Three main leads pass through bushings in the terminal box into separate bus enclosures, one per phase. At the other end the windings are joined at the neutral and earthed through a grounding cubicle.'],
 ['brushless-exciter','Brushless exciter','A stationary ring of field poles surrounds the rotating armature at the non-drive end. Diodes on a rotating wheel rectify the armature output and feed the generator field through leads along the shaft, so no brushes are needed.']
].map(([id,name,description,shell=false])=>({id,name,description,shell,system:['msv-a','msv-b','mcv-a','mcv-b','inlet-piping','steam-chest'].includes(id)?'steam-admission':['stator-frame','stator-core','stator-windings','generator-rotor','generator-bearings','air-coolers','terminal-box','brushless-exciter'].includes(id)?'generator-system':'turbine-train',color:shell?'#7e9694':id.includes('winding')?'#bc703c':'#8e9ba4'})).concat(AUXILIARY_PARTS);

export function createTurbineGenerator(){
 const k=createKit(TURBINE_PARTS),rotating=[],stems=[];
 const part=(id,delta,anchor)=>k.part(id,delta,anchor);
 function rotor(g){rotating.push(g);return g;}
 buildTurbineTrain({k,part,rotor,stems});
 buildGenerator({k,part,rotor});
 const machine=new THREE.Group();machine.name='raised-shaft-line';machine.position.y=SHAFT_HEIGHT;
 for(const g of [...k.root.children])machine.add(g);k.root.add(machine);
 const {tripLamp}=buildAuxiliaries(k);
 const model=k.finish();
 model.systems=new Map(TURBINE_SYSTEMS.map(s=>[s.id,{...s,partIds:TURBINE_PARTS.filter(p=>p.system===s.id).map(p=>p.id)}]));
 // Scope inspection without changing public preview defaults or stable part ownership.
 model.setEquipment=id=>{if(id!==null&&!model.systems.has(id))throw new RangeError('Unknown turbine equipment');for(const p of model.parts.values())for(const mesh of p.meshes)mesh.visible=id===null||p.system===id;};
 const inverseRoot=new THREE.Matrix4();
 model.getAnchor=(id,out)=>{model.root.updateMatrixWorld(true);if(model.systems.has(id))return out.set(...model.systems.get(id).anchor);const p=model.parts.get(id);inverseRoot.copy(model.root.matrixWorld).invert();return out.copy(p.anchor).applyMatrix4(p.anchorGroup.matrixWorld).applyMatrix4(inverseRoot);};
 model.getBounds=(ids,out=new THREE.Box3())=>{model.root.updateMatrixWorld(true);out.makeEmpty();for(const id of ids)for(const p of model.systems.has(id)?model.systems.get(id).partIds.map(key=>model.parts.get(key)):[model.parts.get(id)])if(p)for(const mesh of p.meshes)out.expandByObject(mesh);return out;};
 model.setRotorAngle=angle=>{if(Number.isFinite(angle))for(const g of rotating)g.rotation.x=angle;model.root.updateMatrixWorld(true);};
 model.setValvePosition=(opening,stopOpen=true)=>{const value=Number.isFinite(opening)?Math.max(0,Math.min(1,opening)):0;for(const {mesh,y,type}of stems)mesh.position.y=y+(stopOpen?(type==='stop'?1:value):0)*.35;};
 let selectedId=null,seeInside=false,tripped=false;
 function appearance(){for(const [id,p]of model.parts)for(const mat of p.materials.values()){mat.opacity=seeInside&&p.shell?.16:1;mat.transparent=mat.opacity<1;mat.depthWrite=!mat.transparent;const selected=id===selectedId||model.systems.get(selectedId)?.partIds.includes(id);mat.emissive.set(tripped&&id==='trip-block'?0x9e160b:selected?0x6b3518:0);mat.emissiveIntensity=tripped&&id==='trip-block'?.85:.55;}tripLamp.material.color.set(tripped?0xe34e36:0x60a887);}
 model.setTripState=value=>{if(tripped===Boolean(value))return;tripped=Boolean(value);appearance();};
 // Highlight by emission; only shells become transparent, including during selection.
 model.setAppearance=(selected,transparent)=>{selectedId=selected;seeInside=transparent;appearance();};
 model.setValvePosition(0,true);model.setExplosion(0);appearance();return model;
}
