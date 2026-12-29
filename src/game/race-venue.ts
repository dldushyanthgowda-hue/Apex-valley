import * as THREE from "three";
import { roadX, roadDir, roadWidth, hash } from "./world";

type Instance = { matrix: THREE.Matrix4; color: THREE.Color };

export class RaceVenue {
  readonly group = new THREE.Group();
  private flags: THREE.Mesh[] = [];
  private confetti: THREE.InstancedMesh;
  private particles: { x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number }[] = [];
  private elapsed = -1;
  private time = 0;
  private dummy = new THREE.Object3D();

  constructor(level: number, length: number, title: string) {
    const width = roadWidth();
    const boxes: Instance[] = [], bodies: Instance[] = [], heads: Instance[] = [];
    const colors = [0xe35b45, 0x54a8dc, 0xf4bf50, 0x70b889, 0xd68fcb, 0xe9e7d8];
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
        const frame = new THREE.Matrix4().compose(
          new THREE.Vector3(roadX(z), 0, z),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), roadDir(z)),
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
        const flagX = side * (width / 2 + 9);
        const flagZ = z - 12;
        flag.position.set(roadX(flagZ) + flagX, 7.3, flagZ);
        flag.rotation.y = roadDir(flagZ);
        this.group.add(flag);
        this.flags.push(flag);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 7.7, 6),
          new THREE.MeshStandardMaterial({ color: 0x98a4b3 }));
        pole.position.set(flag.position.x, 3.85, flagZ);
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
    };
    batch(new THREE.BoxGeometry(1, 1, 1), boxes);
    batch(new THREE.BoxGeometry(1, 1, 1), bodies);
    batch(new THREE.SphereGeometry(1, 6, 5), heads);
    this.addBanner(-32, "START · APEX VALLEY", width);
    this.addBanner(-length, title.toUpperCase(), width);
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
    frame.position.set(roadX(z), 0, z);
    frame.rotation.y = roadDir(z);
    this.group.add(frame);
  }

  celebrate(z: number): void {
    this.elapsed = 0;
    this.particles = Array.from({ length: this.confetti.count }, (_, i) => {
      const angle = hash(i, 12) * Math.PI * 2;
      const speed = 3 + hash(i, 13) * 8;
      return {
        x: roadX(z) + (hash(i, 14) - 0.5) * roadWidth(), y: 2 + hash(i, 15) * 4, z: z + (hash(i, 16) - 0.5) * 18,
        vx: Math.cos(angle) * speed, vy: 5 + hash(i, 17) * 8, vz: Math.sin(angle) * speed, spin: hash(i, 18) * 9,
      };
    });
    this.confetti.visible = true;
  }

  update(dt: number): void {
    this.time += dt;
    this.flags.forEach((flag, i) => { flag.rotation.z = Math.sin(this.time * 3 + i) * 0.12; });
    if (this.elapsed < 0) return;
    this.elapsed += dt;
    const t = this.elapsed;
    if (t > 5) { this.confetti.visible = false; this.elapsed = -1; return; }
    this.particles.forEach((p, i) => {
      const d = this.dummy;
      d.position.set(p.x + p.vx * t, Math.max(0.1, p.y + p.vy * t - 2.8 * t * t), p.z + p.vz * t);
      d.rotation.set(t * p.spin, t * 2 + i, t * 3);
      const scale = Math.min(1, (5 - t) * 2);
      d.scale.setScalar(scale);
      d.updateMatrix();
      this.confetti.setMatrixAt(i, d.matrix);
    });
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
