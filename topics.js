export const TOPICS=[
 {id:'substations',access:'free',name:'Substations',available:true,href:'./substation.html',tag:'Power infrastructure',description:'Explore transformers, switching equipment and the mechanisms that control and protect a power network.',lesson:'3D substation explorer',icon:'substation'},
 {id:'solar-power-plant',access:'free',name:'Solar Power Plant',available:true,href:'./solar.html',tag:'Energy generation',description:'Follow a solar farm from photovoltaic cells and string inverters to medium-voltage collection.',lesson:'3D solar-farm explorer',icon:'solar'},
 {id:'wind-power-plant',access:'free',name:'Wind Power Plant',available:true,href:'./wind.html',lesson:'Wind turbine generator explorer',tag:'Energy generation',description:'Inspect a geared wind turbine: tower access, rotor, drivetrain, yaw system and electrical equipment.',icon:'wind'},
 {id:'arduino',access:'free',name:'Arduino',available:true,href:'./arduino.html',lesson:'Interactive Arduino simulator',tag:'Electronics & programming',description:'Build circuits with an Uno, breadboard, resistors and sensors. Connect wires and run compiled Arduino sketches.',icon:'digital'},
 {id:'power-electronics',name:'Power electronics',description:'Rectifiers, converters, switching devices and power conversion.',icon:'converter'},
 {id:'motors',access:'free',name:'Motors & electric machines',available:true,href:'./motors.html',lesson:'Three-phase induction motor explorer',tag:'Electric machines',description:'Look inside an induction motor: stator windings, a squirrel-cage rotor, bearings and the shaft that delivers mechanical power.',icon:'motor'},
 // Premium Turbine release approved by user 2026-10-25. Viewer does not record learning visits; pending learning migration remains separate.
 {id:'turbine-generator',access:'free',name:'Turbine-generator',available:true,href:'./turbine.html',lesson:'Geothermal steam turbine-generator explorer',tag:'Energy generation',description:'Inspect a geothermal steam turbine, synchronous generator and auxiliaries, explore synchronization and operation.',icon:'turbine'},
 {id:'digital-electronics',name:'Digital electronics',description:'Logic gates, binary systems, sequential circuits and processors.',icon:'digital'},
 {id:'analog-electronics',name:'Analog electronics',description:'Diodes, transistors, amplifiers and signal conditioning.',icon:'analog'},
 {id:'circuit-fundamentals',name:'Circuit fundamentals',description:'Voltage, current, impedance and the laws behind every circuit.',icon:'circuit'},
 {id:'power-systems',name:'Power systems',description:'Generation, transmission, distribution and network behaviour.',icon:'network'},
 {id:'protection',name:'Protection & control',description:'Relays, fault detection, coordination and control systems.',icon:'protection'},
 {id:'instrumentation',name:'Measurement & instrumentation',description:'Sensors, meters, measurement circuits and electrical testing.',icon:'meter'},
 {id:'electromagnetics',name:'Electromagnetics',description:'Electric and magnetic fields, induction and energy transfer.',icon:'field'},
 {id:'energy-storage',name:'Energy storage',description:'Batteries, charging systems, storage architectures and integration.',icon:'battery'}
];
export function topicIcon(type){
 const shapes={turbine:'M8 40h64M17 24l20-8v48L17 56ZM23 27v26M30 23v34M45 24h19v32H45ZM51 29v22M58 29v22M10 65h60M24 56v9M55 56v9',wind:'M40 35v34M29 69h22M40 35L36 9h8ZM40 35L15 47l-4-7ZM40 35l22 15-5 7ZM37 33h6v5h-6Z',substation:'M14 66V35h15v31M49 66V35h15v31M10 35h23M45 35h23M14 43h15M14 50h15M49 43h15M49 50h15M21 35V20h36v15M9 67h62M32 67V51h14v16',solar:'M13 52l8-28h44l-8 28ZM18 38h43M35 24l-7 28M50 24l-7 28M34 53v13M23 67h27M12 14l-4-4M40 13V6M66 16l5-5',converter:'M9 24h18v32H9ZM27 40h23M50 24h20v32H50ZM13 33h10M13 43h10M55 35l5-5 5 5M55 46l5-5 5 5',motor:'M24 24h31v34H24ZM15 29h9M15 53h9M55 40h16M31 18v6M47 18v6M31 58v7M47 58v7M31 32v19M39 32v19M47 32v19',digital:'M27 24h18a17 17 0 010 34H27ZM9 33h18M9 49h18M62 41h12',analog:'M25 20l36 21-36 21ZM9 31h16M9 51h16M61 41h15M31 31h8M31 51h8M35 47v8',circuit:'M10 40h12l4-10 8 20 8-20 8 20 4-10h16M10 40V64h60V40M29 64h10M44 60v8',network:'M39 13v19M15 49V32h49v17M8 49h15v16H8ZM32 49h15v16H32ZM57 49h15v16H57ZM39 32v17',protection:'M40 12l24 10v20c0 15-24 26-24 26S16 57 16 42V22ZM27 40l9 9 17-20',meter:'M13 22h54v40H13ZM23 46a18 18 0 0134 0M40 46l10-17M29 55h22',field:'M20 62V27a20 20 0 0140 0v35M29 62V28a11 11 0 0122 0v34M16 48h17M47 48h17M35 37h10M35 45h10',battery:'M22 17h36v51H22ZM33 11h14v6M30 30h20M40 22v16M30 53h20'};
 return `<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[type]?`<path d="${shapes[type]}"/>`:''}</svg>`;
}

// Add future lesson routes here; shared navigation does not need topic-specific edits.
export function topicHref(topic){return topic.available?topic.href??`./explorer.html?topic=${encodeURIComponent(topic.id)}`:null;}
// Lessons included in premium access; offer copy lists these so it follows the availability switch.
export function premiumTopics(){return TOPICS.filter(t=>t.available&&t.access==='premium');}
export function resolveTopic(href){
 const url=new URL(href,'https://assembl-ee.vercel.app/');
 if(url.searchParams.get('topic')==='renewable-energy')url.searchParams.set('topic','solar-power-plant');
 return TOPICS.find(topic=>{
  const route=topicHref(topic);if(!route)return false;
  const candidate=new URL(route,url);
  return candidate.pathname===url.pathname&&[...candidate.searchParams].every(([key,value])=>url.searchParams.get(key)===value);
 })??(url.pathname.endsWith('/explorer.html')&&!url.searchParams.has('topic')?TOPICS.find(t=>t.id==='substations'):null);
}
