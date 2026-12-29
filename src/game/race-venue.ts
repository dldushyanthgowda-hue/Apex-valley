import * as THREE from "three";
import { roadX, roadDir, roadWidth, hash } from "./world";
import type { Circuit } from "./circuit";

type Instance = { matrix: THREE.Matrix4; color: THREE.Color };

export class RaceVenue {
  readonly group = new THREE.Group();
  private flags: THREE.Mesh[] = [];
  private confetti: THREE.InstancedMesh;
  private particles: { x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number }[] = [];
  private elapsed = -1;
  private time = 0;
  private crowdTick = 0;
  private crowdBodies!: THREE.InstancedMesh;
  private crowdHeads!: THREE.InstancedMesh;
  private arms!: THREE.InstancedMesh;
  private fireworks!: THREE.InstancedMesh;
  private people: THREE.Matrix4[] = [];
  private headPositions: THREE.Matrix4[] = [];
  private dummy = new THREE.Object3D();

  private circuit?: Circuit;
  constructor(level: number, length: number, title: string, circuit?: Circuit) {
    this.circuit = circuit;
    const width = roadWidth();
    const boxes: Instance[] = [], bodies: Instance[] = [], heads: Instance[] = [];
    const colors = [0xf25b85, 0x52b8ef, 0xffcf48, 0x44cf85, 0xb68aff, 0xff8851, 0xf3f6ff];
    const dummy = new THREE.Object3D();
    const add = (list: Instance[], frame: THREE.Matrix4, x: number, y: number, z: number,
      sx: number, sy: number, sz: number, color: number) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      list.push({ matrix: new THREE.Matrix4().multiplyMatrices(frame, dummy.matrix), color: new THREE.Color(color) });
    };
    const zones = [-42, -length * 0.28, -length * 0.52, -length * 0.76, -length + 35];
    for (const [zone, z] of zones.entries()) {
      for (const side of [-1, 1]) {
        const f = this.circuit?.frame(-z) ?? { x: roadX(z), z, yaw: roadDir(z) };
        const frame = new THREE.Matrix4().compose(
          new THREE.Vector3(f.x, 0, f.z),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.yaw),
          new THREE.Vector3(1, 1, 1),
        );
        for (let row = 0; row < 6; row++) {
          const x = side * (width / 2 + 3.5 + row * 1.5);
          const y = 0.55 + row * 0.75;
          add(boxes, frame, x, y / 2, 0, 1.5, y, 34, row % 2 ? 0x495361 : 0x596574);
          for (let seat = 0; seat < 18; seat++) {
            const n = level * 101 + zone * 53 + row * 19 + seat + (side > 0 ? 7 : 0);
            if (hash(n, 4) < 0.09) continue;
            const sz = -15.3 + seat * 1.8;
            const shirt = colors[Math.floor(hash(n, 5) * colors.length)];
            add(bodies, frame, x, y + 0.48, sz, 0.55, 0.82, 0.54, shirt);
            add(heads, frame, x, y + 1.08, sz, 0.28, 0.3, 0.28,
              [0xe3b18b, 0xa9704e, 0x78482f, 0xf1c6a5][Math.floor(hash(n, 6) * 4)]);
            add(boxes, frame, x - side * 0.34, y + 0.12, sz, 0.55, 0.23, 0.48, 0x334859);
            if (hash(n, 8) > 0.68) {
              add(boxes, frame, x - side * 0.35, y + 0.92, sz + 0.35, 0.18, 0.65, 0.18, shirt);
            }
          }
        }
        add(boxes, frame, side * (width / 2 + 2.1), 0.46, 0, 0.45, 0.9, 35, 0xd9dee6);
        add(boxes, frame, side * (width / 2 + 2.1), 0.98, 0, 0.48, 0.16, 35, colors[(level + zone) % colors.length]);
        const flag = new THREE.Mesh(
          new THREE.PlaneGeometry(2.4, 1.35),
          new THREE.MeshStandardMaterial({ color: colors[(level + zone + 2) % colors.length], side: THREE.DoubleSide }),
        );
        const flagPosition = new THREE.Vector3(side * (width / 2 + 9), 7.3, -12).applyMatrix4(frame);
        flag.position.copy(flagPosition);
        flag.rotation.y = f.yaw;
        this.group.add(flag);
        this.flags.push(flag);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 7.7, 6),
          new THREE.MeshStandardMaterial({ color: 0x98a4b3 }));
        pole.position.copy(flagPosition); pole.position.y = 3.85;
        this.group.add(pole);
        const lightX = side * (width / 2 + 14);
        add(boxes, frame, lightX, 4.8, 12, 0.22, 9.6, 0.22, 0x718091);
        add(boxes, frame, lightX, 9.6, 12, 1.5, 0.48, 1.1, 0xffe5a2);
      }
    }
    const batch = (geometry: THREE.BufferGeometry, items: Instance[]) => {
      const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ roughness: 0.85 }), items.length);
      items.forEach((item, i) => { mesh.setMatrixAt(i, item.matrix); mesh.setColorAt(i, item.color); });
      mesh.instanceMatrix.needsUpdate = true;
      this.group.add(mesh);
      return mesh;
    };
    batch(new THREE.BoxGeometry(1, 1, 1), boxes);
    this.crowdBodies = batch(new THREE.BoxGeometry(1, 1, 1), bodies);
    this.crowdHeads = batch(new THREE.SphereGeometry(1, 6, 5), heads);
    this.people = bodies.map(b => b.matrix.clone());
    this.headPositions = heads.map(h => h.matrix.clone());
    this.arms = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ roughness: 0.8 }), bodies.length * 2);
    bodies.forEach((b,i) => { this.arms.setColorAt(i*2,b.color); this.arms.setColorAt(i*2+1,b.color); });
    this.group.add(this.arms);
    this.fireworks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 5, 4),
      new THREE.MeshBasicMaterial(), 420);
    for (let i=0;i<420;i++) this.fireworks.setColorAt(i,new THREE.Color(colors[i % colors.length]));
    this.fireworks.visible = false;
    this.group.add(this.fireworks);
    this.addBanner(0, "START / FINISH · APEX VALLEY", width);
    this.addBanner(-length * 0.52, title.toUpperCase(), width);
    this.confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.38),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 240);
    for (let i = 0; i < this.confetti.count; i++) this.confetti.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    this.confetti.visible = false;
    this.group.add(this.confetti);
  }

  private addBanner(z: number, text: string, width: number): void {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#14212c";
    ctx.fillRect(0, 0, 1024, 128);
    ctx.fillStyle = "#ffc75a";
    ctx.fillRect(0, 0, 1024, 8);
    ctx.fillRect(0, 120, 1024, 8);
    ctx.font = "bold 64px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, 512, 66, 950);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const frame = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x525e6b });
    for (const x of [-width / 2 - 1.4, width / 2 + 1.4]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 9, 0.55), metal);
      post.position.set(x, 4.5, 0);
      frame.add(post);
    }
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(width + 2.8, 2.5),
      new THREE.MeshStandardMaterial({ map: texture, side: THREE.DoubleSide, emissive: 0x17202a }));
    banner.position.y = 8.3;
    frame.add(banner);
    const f = this.circuit?.frame(-z) ?? { x: roadX(z), z, yaw: roadDir(z) };
    frame.position.set(f.x, 0, f.z);
    frame.rotation.y = f.yaw;
    this.group.add(frame);
  }

  celebrate(z: number): void {
    this.elapsed = 0;
    const f = this.circuit?.frame(-z) ?? { x: roadX(z), z };
    this.particles = Array.from({ length: this.confetti.count }, (_, i) => {
      const angle = hash(i, 12) * Math.PI * 2;
      const speed = 3 + hash(i, 13) * 8;
      return {
        x: f.x + (hash(i, 14) - 0.5) * roadWidth(), y: 2 + hash(i, 15) * 4, z: f.z + (hash(i, 16) - 0.5) * 18,
        vx: Math.cos(angle) * speed, vy: 5 + hash(i, 17) * 8, vz: Math.sin(angle) * speed, spin: hash(i, 18) * 9,
      };
    });
    this.confetti.visible = true;
    this.fireworks.position.set(f.x, 0, f.z);
    this.fireworks.visible = true;
  }

  update(dt: number): void {
    this.time += dt;
    this.flags.forEach((flag, i) => { flag.rotation.z = Math.sin(this.time * 3 + i) * 0.12; });
    this.crowdTick += dt;
    if (this.crowdTick >= 0.09) {
    this.crowdTick = 0;
    const body = new THREE.Matrix4(), head = new THREE.Matrix4(), arm = new THREE.Object3D();
    const cheering = this.elapsed >= 0;
    for (let i=0;i<this.people.length;i++) {
      const base = this.people[i];
      const e = base.elements;
      const wave = Math.sin(this.time * (cheering ? 8 : 2.5) + i * 0.7);
      const lift = cheering ? 0.25 + Math.max(0, wave) * 0.38 : 0;
      body.copy(base); body.elements[13] += lift;
      this.crowdBodies.setMatrixAt(i,body);
      this.crowdHeads.getMatrixAt(i,head);
      // Keep each head anchored to its original seated position.
      const originalHead = this.headPositions[i];
      head.copy(originalHead); head.elements[13] += lift;
      this.crowdHeads.setMatrixAt(i,head);
      for (let side=0;side<2;side++) {
        const sign=side ? 1 : -1;
        arm.position.set(e[12] + sign * 0.32, e[13] + (cheering ? 0.42 + lift : 0.02), e[14]);
        arm.rotation.set(0,0,sign * (cheering ? -0.5 - wave * 0.4 : -0.3));
        arm.scale.set(0.15, cheering ? 0.82 : 0.55, 0.16);
        arm.updateMatrix(); this.arms.setMatrixAt(i*2+side,arm.matrix);
      }
    }
    this.crowdBodies.instanceMatrix.needsUpdate = true;
    this.crowdHeads.instanceMatrix.needsUpdate = true;
    this.arms.instanceMatrix.needsUpdate = true;
    }
    if (this.elapsed < 0) return;
    this.elapsed += dt;
    const t = this.elapsed % 5;
    this.particles.forEach((p, i) => {
      const d = this.dummy;
      d.position.set(p.x + p.vx * t, Math.max(0.1, p.y + p.vy * t - 2.8 * t * t), p.z + p.vz * t);
      d.rotation.set(t * p.spin, t * 2 + i, t * 3);
      const scale = Math.min(1, (5 - t) * 2);
      d.scale.setScalar(scale);
      d.updateMatrix();
      this.confetti.setMatrixAt(i, d.matrix);
    });
    for (let i=0;i<420;i++) {
      const burst = Math.floor(i / 70);
      const age = t - burst * 0.45;
      const a = hash(i, 21) * Math.PI * 2;
      const elevation = hash(i, 22) * 2 - 1;
      const radius = Math.max(0,age) * (6 + hash(i, 23)*5);
      const d = this.dummy;
      d.position.set((burst-2.5)*6 + Math.cos(a)*radius*Math.sqrt(1-elevation*elevation),
        12 + (burst%3)*2 + elevation*radius - Math.max(0,age)*Math.max(0,age)*1.8,
        Math.sin(a)*radius*Math.sqrt(1-elevation*elevation));
      d.rotation.set(0,0,0);
      d.scale.setScalar(age > 0 ? Math.max(0,1-age/2.8) : 0);
      d.updateMatrix(); this.fireworks.setMatrixAt(i,d.matrix);
    }
    this.fireworks.instanceMatrix.needsUpdate = true;
    this.fireworks.frustumCulled = false;
    this.confetti.instanceMatrix.needsUpdate = true;
    this.confetti.frustumCulled = false;
  }

  dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      geometries.add(mesh.geometry);
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(material);
    });
    for (const material of materials) {
      const map = (material as THREE.MeshStandardMaterial).map;
      if (map) map.dispose();
      material.dispose();
    }
    for (const geometry of geometries) geometry.dispose();
    this.group.clear();
  }
}
