// Contour landmarks in the original 890 × 625 Offset mark. The third number
// is the distance from the corner to the endpoints of its quadratic fillet.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const frame = [
  [[270,180,32],[653,180,14],[521,523,28],[402,610,24],[16,610,13],[134,288,30]],
  [[268,282,10],[507,282,9],[420,503,9],[181,503,9]],
];
const chevron = [
  [[477,24,10],[884,24,13],[742,393,19],[590,493,14],[726,125,8],[383,125,12]],
];
const unit = (x,y) => [x / Math.hypot(x,y), y / Math.hypot(x,y)];
const lerp = (a,b,f) => a.map((x,i) => x + (b[i]-x)*f);
const normal = (a,b) => unit(a[1]-b[1],b[0]-a[0]);
const wrap = (a,i) => a[(i + a.length) % a.length];

// Each ring has the same vertex order, including through the concave corner.
function ring(path, inset, hole) {
  const points = path.map(([x,y])=>[x-450,317-y]);
  const corners = points.map((p,i) => {
    const [ax,ay] = normal(wrap(points,i-1),p);
    const [bx,by] = normal(p,wrap(points,i+1));
    const d = (hole ? -inset : inset) / (1 + ax*bx + ay*by);
    return [p[0]-(ax+bx)*d, p[1]-(ay+by)*d];
  });
  const outline = [];
  for (let i=0;i<corners.length;i++) {
    const p=corners[i];
    const reach = Math.max(3,path[i][2] + (hole ? inset : -inset)*.8);
    function endpoint(q) {
      const [u,v]=unit(q[0]-p[0],q[1]-p[1]);
      return [p[0]+u*reach,p[1]+v*reach];
    }
    const a=endpoint(wrap(corners,i-1)), b=endpoint(wrap(corners,i+1));
    for (let j=0;j<=7;j++) {
      const t=j/7;
      const l=lerp(a,p,t), r=lerp(p,b,t);
      const n=hole ? normal(r,l) : normal(l,r);
      outline.push([...lerp(l,r,t),...n]);
    }
  }
  return outline;
}

// Split the faces into horizontal trapezoids. Even-odd intersections preserve
// the open center of the O and the inside angle of the chevron.
function cap(contours, z, vertex) {
  const edges=contours.flatMap(loop=>loop.map((p,i)=>[p,wrap(loop,i+1)].sort((a,b)=>a[1]-b[1])));
  const levels=[...new Set(contours.flat().map(p=>p[1]))].sort((a,b)=>a-b);
  const at=([a,b],y) => a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]);
  for (let i=1;i<levels.length;i++) {
    const bottom=levels[i-1], top=levels[i], mid=(top+bottom)/2;
    if (top-bottom<.00001) continue;
    const hits=edges.filter(([a,b])=>a[1]<mid && b[1]>mid).sort((a,b)=>at(a,mid)-at(b,mid));
    for (let j=0;j<hits.length;j+=2) {
      const left=hits[j],right=hits[j+1];
      const a=[at(left,bottom),bottom], b=[at(right,bottom),bottom];
      const c=[at(right,top),top], d=[at(left,top),top];
      const tri=(p,q,r)=>{
        for(const point of z>0 ? [p,q,r] : [r,q,p]) vertex([...point,z,0,0,Math.sign(z)]);
      };
      if(b[0]-a[0]>.0001)tri(a,b,c);
      if(c[0]-d[0]>.0001)tri(a,c,d);
    }
  }
}

function sculpt(paths) {
  const geometry=[];
  const vertex = v => geometry.push(...v);
  const shape = (offset) => paths.map((p,i)=>ring(p,offset,i>0));
  const faces=shape(6);
  cap(faces,54,vertex);
  cap(faces,-54,vertex);

  // Continuous normals on the rolled edges, a recessed seam and a rear lip.
  const profile=[];
  for(let i=0;i<=6;i++){
    const angle=(6-i)*Math.PI/12;
    profile.push([6*(1-Math.cos(angle)),48+6*Math.sin(angle),angle]);
  }
  profile.push([0,35,0],[1,33,-.7],[3,32,-1.2],[3,29,0],[1,28,1.2],[0,26,.7],[0,24,0],
    [0,-31,0],[2,-33,-.8],[2,-37,0],[0,-39,.8],[0,-41,0]);
  for(let i=0;i<=6;i++){
    const angle=-i*Math.PI/12;
    profile.push([6*(1-Math.cos(angle)),-48+6*Math.sin(angle),angle]);
  }
  let last;
  for(const [offset,z,angle] of profile) {
    const next=shape(offset).map(loop=>loop.map(([x,y,u,v])=>[x,y,z,u*Math.cos(angle),v*Math.cos(angle),Math.sin(angle)]));
    if(last)next.forEach((loop,k)=>{
      for(let i=0;i<loop.length;i++) {
        const j=(i+1)%loop.length;
        const a=last[k][i], b=last[k][j], c=loop[j], d=loop[i];
        for(const p of k===0 ? [a,b,c,a,c,d] : [a,c,b,a,d,c]) vertex(p);
      }
    });
    last=next;
  }
  return { vertices:new Float32Array(geometry), outlines:faces.map(loop=>loop.map(([x,y])=>[+x.toFixed(3),+y.toFixed(3)])) };
}

export function buildMark() {
  const doc={
    asset:{version:'2.0',generator:'Offset Studio'},
    scene:0,scenes:[{nodes:[0,1]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[],
  };
  const buffers=[];
  let length=0;
  for (const [i,path] of [frame,chevron].entries()) {
    const {vertices,outlines}=sculpt(path);
    const name=i?'Chevron':'Frame';
    const metal = i === 1 ? .54 : .84;
    doc.nodes.push({name,mesh:i});
    doc.materials.push({name:i?'Titanium':'Platinum',pbrMetallicRoughness:{baseColorFactor:[metal,metal,metal,1],metallicFactor:.92,roughnessFactor:.24}});
    doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:vertices.byteLength,byteStride:24,target:34962});
    const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
    for(let v=0;v<vertices.length;v+=6)for(let j=0;j<3;j++){
      min[j]=Math.min(min[j],vertices[v+j]);
      max[j]=Math.max(max[j],vertices[v+j]);
    }
    const attribute={bufferView:i,componentType:5126,count:vertices.length/6,type:'VEC3'};
    doc.accessors.push({...attribute,byteOffset:0,min,max},{...attribute,byteOffset:12});
    doc.meshes.push({name,primitives:[{attributes:{POSITION:i*2,NORMAL:i*2+1},material:i}],extras:{outlines}});
    buffers.push(Buffer.from(vertices.buffer));
    length+=vertices.byteLength;
  }
  doc.buffers.push({byteLength:length});
  const meta=Buffer.from(JSON.stringify(doc));
  const json=Buffer.concat([meta,Buffer.alloc((4-meta.length%4)%4,32)]);
  const header=Buffer.alloc(20);
  header.write('glTF');
  header.writeUInt32LE(2,4);
  header.writeUInt32LE(28+json.length+length,8);
  header.writeUInt32LE(json.length,12);
  header.write('JSON',16);
  const bin=Buffer.alloc(8);
  bin.writeUInt32LE(length,0);
  bin.write('BIN',4);
  return Buffer.concat([header,json,bin,...buffers]);
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const model=buildMark();
  await writeFile(new URL('../public/brand/offset.glb',import.meta.url),model);
  const { gzipSync } = await import('node:zlib');
  await writeFile(new URL('../public/brand/offset.bin',import.meta.url),gzipSync(model,{level:9}));
  console.log('Offset GLB · '+model.byteLength+' bytes');
}
