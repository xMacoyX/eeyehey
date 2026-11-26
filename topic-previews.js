import * as THREE from 'three';
import {OrbitControls} from './vendor/OrbitControls.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';

// Static preview geometry is batched; the full lessons retain individual parts.
export async function mountTopicPreview(host,id,{interactive=true,fitNarrow=false}={}){
 const entry={arduino:['./arduino-models.js','createArduinoPreview'],'turbine-generator':['./turbine-model.js','createTurbineGenerator'],substations:['./model.js','createTransformer'],'wind-power-plant':['./wind-model.js','createWindTurbine'],'solar-power-plant':['./solar-equipment.js','createSolar'],motors:['./motor-model.js','createMotor']}[id];
 if(!entry)throw new Error(`No 3D preview registered for ${id}`);
 const factory=(await import(entry[0]))[entry[1]];
 const model=factory();model.setExplosion(id==='substations'?.22:0);
 const scene=new THREE.Scene(),assembly=new THREE.Group(),buckets=new Map(),oldGeometry=new Set(),oldMaterials=new Set();
 model.root.updateMatrixWorld(true);
 model.root.traverse(mesh=>{if(!mesh.isMesh||Array.isArray(mesh.material))return;const m=mesh.material,key=m.uuid+':'+Object.entries(mesh.geometry.attributes).map(([name,a])=>`${name}/${a.itemSize}/${a.normalized}/${a.array.constructor.name}`).sort().join(',');if(!buckets.has(key))buckets.set(key,{material:m,geometry:[]});const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();g.applyMatrix4(mesh.matrixWorld);buckets.get(key).geometry.push(g);oldGeometry.add(mesh.geometry);oldMaterials.add(m);});
 for(const {material,geometry} of buckets.values()){const merged=mergeGeometries(geometry);geometry.forEach(g=>g.dispose());if(merged)assembly.add(new THREE.Mesh(merged,material.clone()));}
 oldGeometry.forEach(g=>g.dispose());oldMaterials.forEach(m=>m.dispose());
 const box=new THREE.Box3().setFromObject(assembly),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());assembly.position.copy(center).negate();const pivot=new THREE.Group();pivot.add(assembly);pivot.scale.setScalar(7/Math.max(size.x,size.y,size.z));scene.add(pivot);
 scene.add(new THREE.HemisphereLight(0xffffff,0x657784,3));const light=new THREE.DirectionalLight(0xffead7,3.2);light.position.set(4,8,7);scene.add(light);
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;host.prepend(renderer.domElement);
 const camera=new THREE.PerspectiveCamera(36,1,.1,100);camera.position.set(9,6,12);if(!interactive)camera.position.multiplyScalar(.85);const cameraDistance=camera.position.length();
 const controls=new OrbitControls(camera,renderer.domElement);controls.enabled=interactive;controls.enableZoom=false;controls.enablePan=false;controls.autoRotate=true;controls.autoRotateSpeed=.65;
 renderer.domElement.tabIndex=interactive?0:-1;if(!interactive)renderer.domElement.style.pointerEvents='none';renderer.domElement.setAttribute('role','img');renderer.domElement.setAttribute('aria-label',`${id==='substations'?'Power transformer':id==='wind-power-plant'?'Wind turbine generator':id==='turbine-generator'?'Geothermal steam turbine-generator':id==='arduino'?'Arduino Uno R3':id==='motors'?'Induction motor':'Solar panel table'} 3D equipment preview.`);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let visible=false,frame=0,last=0,disposed=false;
 function draw(){renderer.render(scene,camera);}
 function tick(now){frame=0;if(disposed||!visible||document.hidden||reduced.matches)return;if(now-last>32){controls.update((now-last)/1000);last=now;draw();}frame=requestAnimationFrame(tick);}
 function schedule(){cancelAnimationFrame(frame);controls.autoRotate=!reduced.matches;if(visible&&!document.hidden&&!reduced.matches){last=performance.now();frame=requestAnimationFrame(tick);}draw();}
 controls.addEventListener('change',draw);
 renderer.domElement.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight'].includes(event.key))return;event.preventDefault();camera.position.applyAxisAngle(new THREE.Vector3(0,1,0),event.key==='ArrowLeft'?-.15:.15);controls.update();draw();});
 const resize=new ResizeObserver(()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h);camera.aspect=w/h;if(fitNarrow)camera.position.setLength(cameraDistance*Math.max(1,.9/camera.aspect));camera.fov=w/h<1.2?44:36;camera.updateProjectionMatrix();draw();});resize.observe(host);
 const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule();});observer.observe(host);
 document.addEventListener('visibilitychange',schedule);reduced.addEventListener('change',schedule);controls.update();
 return ()=>{disposed=true;cancelAnimationFrame(frame);resize.disconnect();observer.disconnect();document.removeEventListener('visibilitychange',schedule);reduced.removeEventListener('change',schedule);controls.dispose();assembly.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});renderer.dispose();renderer.domElement.remove();};
}
