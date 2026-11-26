// Record assembled terminal locations for embedding and connectivity checks.
// Each conductor keeps its modeled shape and moves with its own component when exploded.
export function createConnectionRegistry(){
 const connections=[];
 function bind(mesh,from,to){
  const source=mesh.geometry.parameters.path;
  if(!source?.points)throw new Error('An electrical connection needs a control-point path.');
  connections.push({mesh,from,to,points:source.points.map(p=>p.clone()),radius:mesh.geometry.parameters.radius,segments:mesh.geometry.parameters.tubularSegments,radial:mesh.geometry.parameters.radialSegments});
  mesh.userData.electricalConnection=true;return mesh;
 }
 function attach(model){model.connections=connections;return model;}
 return {bind,attach,connections};
}
