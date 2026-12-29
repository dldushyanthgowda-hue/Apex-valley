import * as THREE from "three";

export const ROAD_WIDTH = 18;
export const SECONDARY_OFFSET = 78;
export const SECONDARY_WIDTH = 12;
export const CHUNK = 600;
const SEGMENT = 8;

let courseSeed = 0;

export function setCourseSeed(seed: number): void {
  courseSeed = seed;
}

export function roadWidth(): number {
  return courseSeed ? 34 + (courseSeed % 5) * 2 : ROAD_WIDTH;
}

export function roadX(z: number): number {
  if (!courseSeed) return Math.sin(z * 0.0025) * 28 + Math.sin(z * 0.006) * 12 + Math.sin(z * 0.014) * 4;
  const frequency = 0.0018 + ((courseSeed * 17) % 23) * 0.00009;
  const bend = 20 + ((courseSeed * 7) % 15);
  const phase = ((courseSeed * 13) % 31) * 0.11;
  return Math.sin(z * frequency) * bend
    + (Math.sin(z * 0.006 + phase) - Math.sin(phase)) * 10
    + Math.sin(z * (0.011 + (courseSeed % 7) * 0.0005)) * 4;
}

export function secondaryX(z: number): number {
  return roadX(z) + SECONDARY_OFFSET + Math.sin(z * 0.004) * 10;
}

export function pathDir(path: (z: number) => number, z: number): number {
  return Math.atan2(path(z + 2) - path(z - 2), 4);
}

export function roadDir(z: number): number {
  return pathDir(roadX, z);
}

export function fract(n: number): number {
  return n - Math.floor(n);
}

export function hash(z: number, salt = 0): number {
  return fract(Math.sin(z * 12.9898 + salt * 78.13) * 43758.5453);
}

function makeNoiseTexture(size: number, base: string, specks: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < specks; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.07})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 2, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function ribbon(
  path: (z: number) => number,
  startZ: number,
  endZ: number,
  width: number,
  y: number,
  material: THREE.Material,
  uvScale = 0.08,
): THREE.Mesh {
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const steps = Math.max(1, Math.round(Math.abs(endZ - startZ) / SEGMENT));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const z = startZ + t * (endZ - startZ);
    const x = path(z);
    const angle = pathDir(path, z);
    const nx = Math.cos(angle);
    const nz = Math.sin(angle);
    vertices.push(x - nx * (width / 2), y, z - nz * (width / 2), x + nx * (width / 2), y, z + nz * (width / 2));
    const v = z * uvScale;
    uvs.push(0, v, 1, v);
  }
  for (let i = 0; i < steps; i++) {
    const a = i * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = false;
  return mesh;
}

function curbRibbon(start: number, end: number, side: number, material: THREE.Material): THREE.Mesh {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const count = Math.ceil((end - start) / 8);
  const red = new THREE.Color(0xd95138), white = new THREE.Color(0xf4efe5);
  for (let i = 0; i < count; i++) {
    const z0 = start + i * (end - start) / count;
    const z1 = start + (i + 1) * (end - start) / count;
    const color = Math.floor(z0 / 8) % 2 === 0 ? red : white;
    const a = positions.length / 3;
    for (const z of [z0, z1]) {
      const x = roadX(z) + side * (roadWidth() / 2 + 0.6);
      positions.push(x - 0.6, 0.19, z, x + 0.6, 0.19, z);
      colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
    }
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

function makeBillboard(text: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#14161a";
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = "#c8ccd4";
  ctx.fillRect(16, 16, 992, 224);
  ctx.fillStyle = "#0a0b0d";
  ctx.fillRect(28, 28, 968, 200);
  ctx.fillStyle = "#f2f3f5";
  ctx.font = "700 96px 'Barlow Condensed', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 512, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

type Chunk = {
  key: number;
  group: THREE.Group;
};

export class World {
  group = new THREE.Group();
  studio = new THREE.Group();
  ground: THREE.Mesh;
  asphalt: THREE.MeshStandardMaterial;
  dirt: THREE.MeshStandardMaterial;
  whiteLine: THREE.MeshStandardMaterial;
  yellowLine: THREE.MeshStandardMaterial;
  dashMat: THREE.MeshBasicMaterial;
  treeTrunk: THREE.MeshStandardMaterial;
  treeLeaf: THREE.MeshStandardMaterial;
  chunks = new Map<number, Chunk>();
  clouds: THREE.Mesh[] = [];
  turbines: THREE.Group[] = [];
  collectibles: THREE.Mesh[] = [];
  lake: THREE.Mesh;
  private billboardTex: THREE.CanvasTexture;
  private grassTex: THREE.CanvasTexture;
  private asphaltTex: THREE.CanvasTexture;
  private collectedChunks = new Set<number>();
  private skyMaterial: THREE.ShaderMaterial | null = null;
  private curbMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });

  constructor(scene: THREE.Scene) {
    this.asphaltTex = makeNoiseTexture(128, "#2a2c2f", 900);
    this.asphaltTex.repeat.set(1, 18);
    this.grassTex = makeNoiseTexture(128, "#3a6b38", 400);
    this.grassTex.repeat.set(80, 80);
    this.asphalt = new THREE.MeshStandardMaterial({
      color: 0xbfc4cb,
      map: this.asphaltTex,
      roughness: 0.92,
      metalness: 0.04,
    });
    this.dirt = new THREE.MeshStandardMaterial({ color: 0x6b5a3e, roughness: 1 });
    this.whiteLine = new THREE.MeshStandardMaterial({ color: 0xefefef, roughness: 0.6 });
    this.yellowLine = new THREE.MeshStandardMaterial({ color: 0xe2c56a, roughness: 0.6 });
    this.dashMat = new THREE.MeshBasicMaterial({ color: 0xffe27a });
    this.treeTrunk = new THREE.MeshStandardMaterial({ color: 0x6a4a32, roughness: 1 });
    this.treeLeaf = new THREE.MeshStandardMaterial({ color: 0x2f7d3b, roughness: 0.95 });
    this.billboardTex = makeBillboard("APEX VALLEY");

    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(14000, 14000),
      new THREE.MeshStandardMaterial({ color: 0xc2d2ba, map: this.grassTex, roughness: 1 }),
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.08;
    this.ground.receiveShadow = true;
    scene.add(this.ground);

    this.lake = new THREE.Mesh(
      new THREE.CircleGeometry(130, 48),
      new THREE.MeshStandardMaterial({ color: 0x2e8dcc, roughness: 0.22, metalness: 0.18 }),
    );
    this.lake.rotation.x = -Math.PI / 2;
    this.lake.position.set(roadX(-1400) + 180, -0.02, -1400);
    this.group.add(this.lake);

    this.buildSky(scene);
    this.buildStudio();
    this.buildFarMountains();
    scene.add(this.group);
    scene.add(this.studio);
  }

  private buildSky(scene: THREE.Scene): void {
    const uniforms = {
      topColor: { value: new THREE.Color(0x6eb6e8) },
      bottomColor: { value: new THREE.Color(0xd7eaf5) },
      sunDir: { value: new THREE.Vector3(-0.28, 0.82, 0.38).normalize() },
    };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(7000, 32, 16),
      new THREE.ShaderMaterial({
        uniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec3 vDir;
          uniform vec3 topColor;
          uniform vec3 bottomColor;
          uniform vec3 sunDir;
          void main() {
            float h = clamp(vDir.y * 0.65 + 0.35, 0.0, 1.0);
            vec3 col = mix(bottomColor, topColor, h);
            float sun = pow(max(dot(vDir, sunDir), 0.0), 48.0);
            col += vec3(1.0, 0.93, 0.72) * sun * 0.85;
            float haze = pow(1.0 - max(vDir.y, 0.0), 4.0);
            col = mix(col, vec3(0.92, 0.86, 0.74), haze * 0.25);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    );
    this.skyMaterial = sky.material;
    sky.frustumCulled = false;
    scene.add(sky);

    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xf4f7fb,
      roughness: 1,
      transparent: true,
      opacity: 0.78,
    });
    for (let i = 0; i < 14; i++) {
      const cloud = new THREE.Mesh(new THREE.SphereGeometry(40 + (i % 5) * 10, 10, 8), cloudMat);
      cloud.scale.set(2.4 + (i % 3), 0.45, 1.4);
      cloud.position.set(((i * 97) % 1600) - 800, 220 + (i % 4) * 18, -400 - i * 220);
      this.clouds.push(cloud);
      this.group.add(cloud);
    }
  }

  private buildStudio(): void {
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(18, 48),
      new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.35, metalness: 0.4 }),
    );
    floor.rotation.x = -Math.PI / 2;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(8.2, 8.45, 64),
      new THREE.MeshStandardMaterial({ color: 0xc8ccd4, emissive: 0x8a9098, emissiveIntensity: 0.4 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    const backdrop = new THREE.Mesh(
      new THREE.CylinderGeometry(22, 22, 16, 32, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x101216, side: THREE.BackSide, roughness: 1 }),
    );
    backdrop.position.y = 6;
    this.studio.add(floor, ring, backdrop);
    const key = new THREE.SpotLight(0xf4f1ea, 120, 60, Math.PI / 3.2, 0.35, 1);
    key.position.set(8, 18, 10);
    key.target.position.set(0, 1.2, 0);
    const fill = new THREE.PointLight(0x9eb4d0, 40, 50);
    fill.position.set(-10, 10, 6);
    const rim = new THREE.DirectionalLight(0xdfe6ee, 1.4);
    rim.position.set(-6, 8, -10);
    this.studio.add(key, key.target, fill, rim);
    this.studio.position.set(0, 420, 0);
  }

  private buildFarMountains(): void {
    const mat = new THREE.MeshStandardMaterial({ color: 0x526b54, roughness: 1, flatShading: true });
    for (let i = 0; i < 18; i++) {
      const s = 0.8 + hash(i, 3) * 1.4;
      const m = new THREE.Mesh(new THREE.ConeGeometry(180, 480, 6), mat);
      const side = i % 2 === 0 ? -1 : 1;
      m.position.set(side * (520 + hash(i, 1) * 280), 200 * s, -300 - i * 380);
      m.scale.setScalar(s);
      m.castShadow = true;
      this.group.add(m);
    }
  }

  private treePrototype(): THREE.Group {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 6.4, 6), this.treeTrunk);
    trunk.position.y = 3.2;
    trunk.castShadow = true;
    g.add(trunk);
    const layers = [
      [3.2, 5.0, 6.4],
      [3.7, 7.4, 5.6],
      [3.0, 9.6, 4.6],
    ];
    for (const [r, y, h] of layers) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), this.treeLeaf);
      leaf.position.y = y;
      leaf.castShadow = true;
      g.add(leaf);
    }
    return g;
  }

  private addBuilding(parent: THREE.Group, x: number, z: number, w: number, h: number, d: number, color: number): void {
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, roughness: 0.82 }),
    );
    b.position.set(x, h / 2, z);
    b.castShadow = true;
    b.receiveShadow = true;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.72, 3.2, 4),
      new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 1 }),
    );
    roof.position.set(x, h + 1.5, z);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    parent.add(b, roof);
  }

  private addStreetLight(parent: THREE.Group, x: number, z: number): void {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.12, 7.6, 6),
      new THREE.MeshStandardMaterial({ color: 0x29323a }),
    );
    pole.position.set(x, 3.8, z);
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xffe7a5, emissive: 0xffc857, emissiveIntensity: 0.75 }),
    );
    lamp.position.set(x, 7.6, z);
    parent.add(pole, lamp);
  }

  private addLandmark(parent: THREE.Group, startZ: number): void {
    const kind = Math.floor(hash(startZ, 9) * 5);
    const center = roadX(startZ + 80);
    if (kind === 0) {
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(28, 7),
        new THREE.MeshStandardMaterial({ map: this.billboardTex, roughness: 0.55 }),
      );
      sign.position.set(center - 36, 9, startZ + 40);
      sign.rotation.y = Math.PI / 2 + 0.2;
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9, 0.4), new THREE.MeshStandardMaterial({ color: 0x33363c }));
      const postR = postL.clone();
      postL.position.set(center - 36, 4.5, startZ + 26);
      postR.position.set(center - 36, 4.5, startZ + 54);
      parent.add(sign, postL, postR);
    } else if (kind === 1) {
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(16, 0.4, 12),
        new THREE.MeshStandardMaterial({ color: 0xc8ccd4, roughness: 0.4 }),
      );
      canopy.position.set(center + 32, 5.2, startZ + 90);
      this.addBuilding(parent, center + 40, startZ + 108, 10, 6, 10, 0x6d7882);
      parent.add(canopy);
      for (const oz of [-3, 3]) {
        const pump = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 2.2, 0.8),
          new THREE.MeshStandardMaterial({ color: 0xb94a3c }),
        );
        pump.position.set(center + 28, 1.1, startZ + 90 + oz);
        parent.add(pump);
      }
    } else if (kind === 2) {
      const barn = { x: center - 48, z: startZ + 70 };
      this.addBuilding(parent, barn.x, barn.z, 18, 10, 22, 0x8d5a48);
    } else if (kind === 3) {
      const turbine = new THREE.Group();
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.9, 42, 8),
        new THREE.MeshStandardMaterial({ color: 0xe8ecf0 }),
      );
      mast.position.y = 21;
      const hub = new THREE.Group();
      hub.position.y = 42;
      const bladeGeo = new THREE.BoxGeometry(1.1, 18, 0.18);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8 });
      for (let i = 0; i < 3; i++) {
        const blade = new THREE.Mesh(bladeGeo, bladeMat);
        blade.position.y = 8;
        const arm = new THREE.Group();
        arm.rotation.z = (i * Math.PI * 2) / 3;
        arm.add(blade);
        hub.add(arm);
      }
      turbine.add(mast, hub);
      turbine.position.set(center + 90, 0, startZ + 40);
      turbine.userData.hub = hub;
      this.turbines.push(turbine);
      parent.add(turbine);
    } else {
      const water = new THREE.Mesh(
        new THREE.CircleGeometry(22, 24),
        new THREE.MeshStandardMaterial({ color: 0x3a9ad4, roughness: 0.28, metalness: 0.12 }),
      );
      water.rotation.x = -Math.PI / 2;
      water.position.set(center + 52, 0.02, startZ + 110);
      parent.add(water);
    }
  }

  private buildChunk(key: number): Chunk {
    const startZ = key * CHUNK;
    const endZ = startZ + CHUNK;
    const group = new THREE.Group();
    const width = roadWidth();
    group.add(ribbon(roadX, startZ, endZ, width, 0.12, this.asphalt));
    group.add(ribbon((z) => roadX(z) - width / 2 + 0.2, startZ, endZ, 0.26, 0.16, this.whiteLine));
    group.add(ribbon((z) => roadX(z) + width / 2 - 0.2, startZ, endZ, 0.26, 0.16, this.whiteLine));
    if (courseSeed) {
      group.add(curbRibbon(startZ, endZ, -1, this.curbMaterial));
      group.add(curbRibbon(startZ, endZ, 1, this.curbMaterial));
    }
    if (!courseSeed) {
      group.add(ribbon(secondaryX, startZ, endZ, SECONDARY_WIDTH, 0.12, this.asphalt));
      group.add(ribbon((z) => secondaryX(z) - SECONDARY_WIDTH / 2 + 0.18, startZ, endZ, 0.22, 0.16, this.yellowLine));
      group.add(ribbon((z) => secondaryX(z) + SECONDARY_WIDTH / 2 - 0.18, startZ, endZ, 0.22, 0.16, this.yellowLine));
    }

    for (let z = Math.ceil(startZ / 55) * 55; z < endZ; z += 55) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 22), this.dashMat);
      dash.position.set(roadX(z), 0.17, z);
      dash.rotation.y = roadDir(z);
      group.add(dash);
      if (courseSeed) {
        for (const side of [-1, 1]) {
          const lane = dash.clone();
          lane.position.x += side * width / 4;
          group.add(lane);
        }
      }
    }

    const tree = this.treePrototype();
    for (let z = Math.ceil(startZ / 90) * 90; z < endZ; z += 90) {
      const c = roadX(z);
      const a = hash(z, 1);
      const b = hash(z, 2);
      const t1 = tree.clone();
      t1.position.set(c - 48 - a * 55, 0, z + a * 28);
      t1.scale.setScalar(0.75 + a * 0.7);
      const t2 = tree.clone();
      t2.position.set(c + 48 + b * 55, 0, z + b * 28);
      t2.scale.setScalar(0.75 + b * 0.7);
      group.add(t1, t2);
    }

    for (let z = Math.ceil(startZ / 330) * 330; z < endZ; z += 330) {
      const side = z % 660 === 0 ? -1 : 1;
      const c = roadX(z);
      this.addBuilding(
        group,
        c + side * (42 + Math.abs(z % 80)),
        z + 24,
        11 + Math.abs(z % 8),
        9 + Math.abs(z % 10),
        12,
        side < 0 ? 0x8d6e63 : 0x607d8b,
      );
      this.addStreetLight(group, c - ROAD_WIDTH / 2 - 3, z);
      this.addStreetLight(group, c + ROAD_WIDTH / 2 + 3, z);
      this.addBuilding(group, secondaryX(z) + (side > 0 ? 24 : -24), z - 50, 16, 13, 14, 0x78909c);
    }

    this.addLandmark(group, startZ);

    if (hash(startZ, 11) > 0.35 && !this.collectedChunks.has(key)) {
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.1),
        new THREE.MeshStandardMaterial({
          color: 0xc8e7ff,
          emissive: 0x7ec8e8,
          emissiveIntensity: 0.9,
          roughness: 0.25,
        }),
      );
      const z = startZ + 180 + hash(startZ, 12) * 200;
      orb.position.set(roadX(z) + (hash(startZ, 13) > 0.5 ? 10 : -10), 1.6, z);
      orb.userData.collect = true;
      orb.userData.chunkKey = key;
      this.collectibles.push(orb);
      group.add(orb);
    }

    this.group.add(group);
    return { key, group };
  }

  private removeChunk(k: number, chunk: Chunk): void {
  this.group.remove(chunk.group);
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const shared = new Set<THREE.Material>([
    this.asphalt, this.dirt, this.whiteLine, this.yellowLine,
    this.dashMat, this.treeTrunk, this.treeLeaf, this.curbMaterial,
  ]);
  const removed = new Set<THREE.Object3D>();
  chunk.group.traverse((obj) => {
    removed.add(obj);
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    geometries.add(mesh.geometry);
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (!shared.has(material)) materials.add(material);
    }
  });
  this.collectibles = this.collectibles.filter((item) => !removed.has(item));
  this.turbines = this.turbines.filter((item) => !removed.has(item));
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  this.chunks.delete(k);
  }

  setTheme(session: number): number {
    const themes = [
      [0x8fc9f2, 0xc2d2ba], [0xe3ad82, 0xd3a67c], [0x9ccfe5, 0x9fc9bd],
      [0xb4c8e5, 0xb8c4ac], [0x84cbe3, 0xb5d0a4], [0xe6c38b, 0xd3b18a],
      [0xa6bae1, 0xa6b8a5], [0x9bd3e3, 0xb8c5a4], [0xa699c9, 0xb4a8b7],
      [0xe3bca2, 0xb7c4a2],
    ];
    const [sky, grass] = themes[Math.min(9, Math.floor(Math.max(0, session - 1) / 10))];
    (this.ground.material as THREE.MeshStandardMaterial).color.setHex(grass);
    if (this.skyMaterial) {
      this.skyMaterial.uniforms.topColor.value.setHex(sky);
      this.skyMaterial.uniforms.bottomColor.value.setHex(sky).lerp(new THREE.Color(0xffffff), 0.55);
    }
    return sky;
  }

  resetCourse(): void {
    for (const [key, chunk] of this.chunks) this.removeChunk(key, chunk);
    this.collectedChunks.clear();
    this.ensureAround(0);
  }

  ensureAround(playerZ: number): void {
    const current = Math.round(playerZ / CHUNK);
    const keep = 3;
    for (let k = current - keep; k <= current + keep; k++) {
      if (!this.chunks.has(k)) this.chunks.set(k, this.buildChunk(k));
    }
    for (const [k, chunk] of this.chunks) {
      if (Math.abs(k - current) > keep + 1) {
        this.removeChunk(k, chunk);
      }
    }
    this.ground.position.x = roadX(playerZ);
    this.ground.position.z = Math.round(playerZ / 1000) * 1000;
  }

  nearestRoad(x: number, z: number): { x: number; offset: number; onRoad: boolean; heading: number } {
    const a = roadX(z);
    const b = secondaryX(z);
    const da = Math.abs(x - a);
    const db = Math.abs(x - b);
    if (courseSeed || da <= db) {
      return { x: a, offset: da, onRoad: da < roadWidth() * 0.52, heading: roadDir(z) };
    }
    return {
      x: b,
      offset: db,
      onRoad: db < SECONDARY_WIDTH * 0.55,
      heading: pathDir(secondaryX, z),
    };
  }

  takeCollectible(mesh: THREE.Mesh): void {
    if (typeof mesh.userData.chunkKey === "number") this.collectedChunks.add(mesh.userData.chunkKey);
    mesh.visible = false;
    mesh.userData.collect = false;
  }

  updateVisuals(dt: number, playerZ: number): void {
    for (const t of this.turbines) {
      const hub = t.userData.hub as THREE.Group | undefined;
      if (hub) hub.rotation.z += dt * 1.4;
    }
    for (const c of this.collectibles) {
      if (!c.visible) continue;
      c.rotation.y += dt * 1.8;
      c.position.y = 1.6 + Math.sin(performance.now() * 0.003 + c.position.z * 0.01) * 0.25;
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const cloud = this.clouds[i];
      cloud.position.x += dt * (2 + (i % 3));
      if (cloud.position.x > 900) cloud.position.x = -900;
      cloud.position.z = playerZ - 500 - i * 180;
    }
  }

  setStudioVisible(visible: boolean): void {
    this.studio.visible = visible;
    this.group.visible = !visible;
    this.ground.visible = !visible;
  }
}
