import * as THREE from "three";

export type CircuitFrame = { x: number; z: number; yaw: number };
export const circuitShapes: [number, number][][] = [
  [[0,1],[-.8,.8],[-1,0],[-.7,-.8],[0,-1],[.8,-.7],[1,0],[.7,.7]],
  [[0,1],[-.9,.8],[-1,-.1],[-.5,-.9],[.2,-.7],[.4,-.1],[1,-.5],[1,.5],[.5,.9]],
  [[0,1],[-.7,.6],[-1,-.2],[-.7,-.9],[0,-.7],[.7,-1],[1,-.3],[.5,.3],[.8,.8]],
  [[0,1],[-1,.6],[-.8,-.2],[-1,-.8],[-.2,-1],[.3,-.4],[1,-.7],[.9,.3],[.4,.8]],
  [[0,1],[-.9,.9],[-1,.2],[-.5,-.3],[-.8,-.9],[0,-1],[.8,-.7],[.9,0],[.4,.4],[.8,.9]],
];

export class Circuit {
  private curve: THREE.CatmullRomCurve3;
  readonly group = new THREE.Group();
  readonly length: number;
  readonly width: number;
  constructor(seed: number, length: number, width: number) {
    this.length = length;
    this.width = width;
    const points = circuitShapes[(seed - 1) % circuitShapes.length];
    const scale = length / (Math.PI * 2) * 0.88;
    const stretch = 0.86 + (seed % 4) * 0.09;
    this.curve = new THREE.CatmullRomCurve3(points.map(([x,z]) => new THREE.Vector3(x * scale * stretch, 0, z * scale)), true, "catmullrom", 0.5);
    this.curve.arcLengthDivisions = 600;
    this.curve.updateArcLengths();
    this.addRoad();
  }
  frame(distance: number): CircuitFrame {
    const u = ((distance / this.length) % 1 + 1) % 1;
    const p = this.curve.getPointAt(u);
    const t = this.curve.getTangentAt(u);
    return { x: p.x, z: p.z, yaw: Math.atan2(-t.x, -t.z) };
  }
  private addRoad() {
    const strip = (offset: number, width: number, y: number, color: number, dash = false) => {
      const pos: number[] = [], idx: number[] = [];
      const count = 360;
      for (let i=0;i<count;i++) {
        if (dash && i % 4 >= 2) continue;
        const a = this.frame(i / count * this.length), b = this.frame((i+1) / count * this.length);
        const base = pos.length / 3;
        for (const f of [a,b]) for (const d of [offset-width/2,offset+width/2]) {
          pos.push(f.x + Math.cos(f.yaw)*d, y, f.z - Math.sin(f.yaw)*d);
        }
        idx.push(base,base+1,base+2,base+1,base+3,base+2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
      g.setIndex(idx); g.computeVertexNormals();
      this.group.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({color,roughness:0.92,side:THREE.DoubleSide})));
    };
    strip(0,this.width,0.13,0x293431);
    for (const side of [-1,1]) {
      strip(side*(this.width/2-0.25),0.32,0.19,0xf4fff6);
      strip(side*(this.width/2+0.65),1.1,0.17,0x55bf78);
      strip(side*this.width/4,0.24,0.18,0xe3f8df,true);
    }
    strip(0,0.24,0.18,0xe3f8df,true);
    const f=this.frame(0);
    const line=new THREE.Mesh(new THREE.BoxGeometry(this.width,0.025,1.5),new THREE.MeshStandardMaterial({color:0xffffff}));
    line.position.set(f.x,0.2,f.z); line.rotation.y=f.yaw; this.group.add(line);
  }
  dispose() {
    this.group.traverse(o => { const m=o as THREE.Mesh; if(m.isMesh){m.geometry.dispose(); (m.material as THREE.Material).dispose();} });
    this.group.clear();
  }
}
