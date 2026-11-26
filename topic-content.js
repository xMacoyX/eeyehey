// Public lesson outlines. These contain no protected lesson implementation.
export const TOPIC_CONTENT={
 arduino:{title:'Arduino',description:'Place components, connect wires and run compiled Uno sketches.',caption:'Arduino Uno R3 / 3D workbench',scope:'5 components to build with',action:'Open the Arduino simulator',items:[{tag:'UNO',name:'Arduino Uno R3',description:'ATmega328P, digital I/O and analog inputs'},{tag:'LDR',name:'Light dependent resistor',description:'Adjust illumination and measure the circuit response'},{tag:'R',name:'Resistors',description:'Select resistance and build voltage dividers'},{tag:'BB',name:'Breadboard',description:'Connected rows and power rails'},{tag:'US',name:'Ultrasonic sensor',description:'Trigger an HC-SR04 and measure its Echo pulse'}]},
 'turbine-generator':{
  title:'Turbine-generator',description:'Steam admission, turbine, generator and auxiliaries.',caption:'Geothermal turbine-generator / 3D assembly',scope:'8 equipment assemblies',action:'Explore the turbine-generator',
  items:[
   {tag:'STM',name:'Steam admission',description:'Two stop valves, two control valves, piping & steam chest',href:'./turbine.html?equipment=steam-admission'},
   {tag:'TRB',name:'Turbine & shaft line',description:'Single-flow seven-stage turbine, seals, bearings, coupling & turning gear',href:'./turbine.html?equipment=turbine-train'},
   {tag:'GEN',name:'Generator & excitation',description:'Stator, rotor, bearings, coolers, bus & brushless exciter',href:'./turbine.html?equipment=generator-system'},
   {tag:'CND',name:'Direct-contact condenser',description:'Exhaust connections, cooling-water sprays, hotwell & pump',href:'./turbine.html?equipment=condenser-system'},
   {tag:'NCG',name:'Non-condensable gas extraction',description:'Two steam-jet stages, inter-condenser, after-condenser & vent',href:'./turbine.html?equipment=gas-extraction-system'},
   {tag:'EHC',name:'Control oil · EHC',description:'Separate hydraulic reservoir, pumps, accumulators, filters & trip block',href:'./turbine.html?equipment=control-oil-system'},
   {tag:'LUB',name:'Lube oil · in service',description:'Bearing-oil tank, AC and DC pumps, coolers, filters & headers',href:'./turbine.html?equipment=lube-oil-system'},
   {tag:'FND',name:'Table-top deck & foundation',description:'Raised deck, columns & footings supporting the unit',href:'./turbine.html?equipment=support-structure'}
  ]
 },
 'solar-power-plant':{
  title:'Solar Power Plant',description:'PV generation, power conversion and grid collection.',caption:'PV panel table / 3D assembly',scope:'6 equipment assemblies',action:'Explore the solar plant',
  items:[
   {id:'solar',tag:'PV',name:'PV panels',description:'Solar cells, module layers & connected DC wiring'},
   {id:'inverter',tag:'INV',name:'String inverter',description:'Power conversion, filters & control electronics'},
   {id:'mvps',tag:'MVPS',name:'Medium voltage station',description:'Container, feeder breakers & transformer bay'},
   {id:'mvtransformer',tag:'MVT',name:'MV station transformer',description:'Windings, core & voltage transformation'},
   {id:'rmu',tag:'RMU',name:'Ring main unit',description:'Cable switching & transformer protection'},
   {id:'switchgear',tag:'BLDG',name:'Switchgear building',description:'Three feeder cubicles, circuit breakers & common bus'}
  ]
 },
 'wind-power-plant':{
  title:'Wind Power Plant',description:'Rotor, drivetrain, generator and grid connection.',caption:'Wind turbine / 3D assembly',scope:'6 systems to explore',action:'Explore the wind turbine',
  items:[
   {tag:'RTR',name:'Rotor & pitch system',description:'Blades, hub bearings & hydraulic pitch'},
   {tag:'NAC',name:'Nacelle & access',description:'Covers, bedplate & service hatches'},
   {tag:'DRV',name:'Drivetrain & gearbox',description:'Main shaft, bearings & high-speed brake'},
   {tag:'GEN',name:'Doubly-fed generator',description:'Mechanical power to electrical output'},
   {tag:'PWR',name:'Converter & transformer',description:'Power electronics, DC link & voltage step-up'},
   {tag:'TWR',name:'Tower & base equipment',description:'Service platforms, lift, cables & base RMU'}
  ]
 },
 motors:{
  title:'Electric machines',description:'See what makes an induction motor turn. Explore its internal assembly and see how a rotating magnetic field produces torque.',caption:'Induction motor / 3D assembly',scope:'5 areas to explore',action:'Explore the motor',
  items:[
   {tag:'STA',name:'Stator & windings',description:'Laminated steel & three-phase copper coils'},
   {tag:'RTR',name:'Rotor & squirrel cage',description:'Rotor laminations, bars & end rings'},
   {tag:'MEC',name:'Shaft & bearings',description:'Mechanical support & power delivery'},
   {tag:'CLG',name:'Frame & cooling',description:'Fins, fan, housing & ventilation'},
   {tag:'FLD',name:'How it works',description:'Rotating field, induced current & torque'}
  ]
 }
};
