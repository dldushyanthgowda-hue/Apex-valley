import * as THREE from "three";
import type { ModId } from "./mods";
import type { CarDef } from "./catalog";

export type BuiltCar = {
  group: THREE.Group;
  wheels: THREE.Group[];
  frontWheels: THREE.Group[];
  bodyMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
};

function mat(color: number, extras: ConstructorParameters<typeof THREE.MeshStandardMaterial>[0] = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.45, ...extras });
}

function box(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  extra?: (mesh: THREE.Mesh) => void,
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  extra?.(mesh);
  parent.add(mesh);
  return mesh;
}

function makeWheel(black: THREE.Material, rimColor: number): THREE.Group {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.48, 18), black);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.5, 16),
    mat(rimColor, { metalness: 0.85, roughness: 0.18 }),
  );
  rim.rotation.z = Math.PI / 2;
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.52, 12),
    mat(0x22262c, { metalness: 0.7, roughness: 0.25 }),
  );
  hub.rotation.z = Math.PI / 2;
  wheel.add(tire, rim, hub);
  return wheel;
}

export function createCarMesh(def: CarDef, skin: ModId = "stock-skin", signature: ModId = "stock-signature"): BuiltCar {
  const group = new THREE.Group();
  group.name = "player-car";
  const bodyMat = mat(def.color, { metalness: 0.58, roughness: 0.28 });
  const accentMat = mat(def.accent, { metalness: 0.35, roughness: 0.4 });
  const black = mat(0x111214, { metalness: 0.3, roughness: 0.4 });
  const glass = mat(def.glass, { roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.72 });
  const head = new THREE.MeshStandardMaterial({
    color: 0xfff4d2,
    emissive: 0xffe7a8,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  const tail = new THREE.MeshStandardMaterial({
    color: 0xff2a2a,
    emissive: 0xff1010,
    emissiveIntensity: 1.15,
    roughness: 0.4,
  });

  const style = def.body;
  const cabinLift = style === "suv" ? 0.28 : style === "super" ? -0.12 : 0;
  const length = style === "wagon" ? 1.12 : style === "super" ? 1.06 : 1;
  const height = style === "suv" ? 1.18 : style === "hatch" ? 0.92 : 1;

  box(group, 4.55, 0.78 * height, 8.15 * length, bodyMat, 0, 1.02 + cabinLift * 0.2, 0);
  box(group, 4.82, 0.42, 7.55 * length, black, 0, 0.7, 0.05);
  box(group, 4.18, 0.3, 2.55, bodyMat, 0, 1.48 + cabinLift * 0.15, -2.45 * length);
  box(group, 2.35, 0.12, 2.15, bodyMat, 0, 1.66 + cabinLift * 0.15, -2.48 * length);

  if (style === "cyber") {
    const profile = new THREE.Shape();
    profile.moveTo(-1.9,1.55); profile.lineTo(-0.6,2.85);
    profile.lineTo(1.35,2.9); profile.lineTo(2.5,1.55); profile.closePath();
    const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(profile,{depth:3.8,bevelEnabled:false}),bodyMat);
    shell.rotation.y = -Math.PI/2; shell.position.x = 1.9; shell.castShadow = true; group.add(shell);
    const windshield = box(group,3.35,0.04,1.72,glass,0,2.24,-1.24);
    windshield.rotation.x = -Math.PI/4;
    for (const x of [-1.93,1.93]) {
      const window = box(group,0.035,0.65,1.55,glass,x,2.36,0.25);
      window.rotation.x = 0.03;
    }
  } else {
    const cabin = box(group, style === "super" ? 3.35 : 3.55,
      (style === "suv" ? 1.42 : 1.18) * height,
      style === "wagon" ? 4.2 : style === "truck" ? 2.9 : 3.55,
      glass, 0, 2.02 + cabinLift, style === "wagon" ? 0.85 : style === "truck" ? -0.95 : 0.45);
    cabin.scale.set(1, 1, 0.96);
    box(group,3.62,0.16,style === "wagon" ? 3.8 : style === "truck" ? 2.8 : 3.25,
      bodyMat,0,2.64+cabinLift+(style==="suv"?0.18:0),
      style === "wagon" ? 0.7 : style === "truck" ? -0.95 : 0.48);
  }
  if (style === "truck" || style === "cyber") {
    box(group,3.8,0.06,2.1,black,0,1.46,2.8);
    for (const x of [-2.05,2.05]) box(group,0.3,0.48,2.3,bodyMat,x,1.62,2.8);
    box(group,4.2,0.4,0.25,bodyMat,0,1.6,3.9);
  }

  if (style !== "cyber") for (const x of [-1.58, 1.58]) {
    const pillar = box(group, 0.16, 1.15, 0.18, bodyMat, x, 2.12 + cabinLift, style === "truck" ? -2.2 : -1.12);
    pillar.rotation.x = -0.15;
  }

  for (const x of [-2.32, 2.32]) {
    box(group, 0.22, 0.32, 6.4 * length, black, x, 0.67, 0.15);
  }

  box(group, 4.72, 0.38, 0.42, black, 0, 0.72, -4.08 * length);
  box(group, 4.15, 0.14, 0.32, black, 0, 0.52, -4.02 * length);
  box(group, 4.72, 0.38, 0.42, black, 0, 0.72, 4.08 * length);
  box(group, 3.9, 0.22, 0.38, black, 0, 0.5, 3.98 * length);
  box(group, 4.15, 0.28, style === "wagon" ? 1.6 : 1.15, style === "super" ? bodyMat : black, 0, 1.48, 3.05 * length);

  for (const x of [-2.12, 2.12]) {
    const fender = box(group, 0.55, 0.32, 2.25, bodyMat, x, 1.18, -2.15 * length);
    fender.rotation.z = x < 0 ? -0.04 : 0.04;
  }

  if (style === "super" || style === "coupe") {
    box(group, 4.3, 0.16, 0.32, accentMat, 0, style === "super" ? 2.35 : 2.1, 3.75 * length);
    for (const x of [-1.6, 1.6]) box(group, 0.14, 0.7, 0.14, black, x, 1.75, 3.75 * length);
  }

  if (style === "suv") {
    box(group, 3.8, 0.12, 2.4, accentMat, 0, 2.05, 3.1);
    const rack = box(group, 2.6, 0.08, 2.8, black, 0, 3.18, 0.3);
    rack.castShadow = true;
  }

  for (const x of [-1.45, 1.45]) box(group, 0.85, 0.25, 0.15, head, x, 1.2, -4.12 * length);
  for (const x of [-1.5, 1.5]) box(group, 0.8, 0.25, 0.15, tail, x, 1.15, 4.12 * length);

  const grille = box(group, 2.4, 0.28, 0.12, accentMat, 0, 1.05, -4.18 * length);
  grille.castShadow = false;

  const wheels: THREE.Group[] = [];
  const frontWheels: THREE.Group[] = [];
  const zFront = -2.65 * length;
  const zRear = 2.65 * length;
  const xTrack = style === "suv" ? 2.45 : 2.35;
  for (const [x, z, front] of [
    [-xTrack, zFront, true],
    [xTrack, zFront, true],
    [-xTrack, zRear, false],
    [xTrack, zRear, false],
  ] as const) {
    const wheel = makeWheel(black, style === "super" ? 0xe8ecf0 : 0xbfc4c8);
    wheel.position.set(x, 0.72, z);
    group.add(wheel);
    wheels.push(wheel);
    if (front) frontWheels.push(wheel);
  }

  if (signature === `signature-${def.id}`) {
    if (style === "truck") {
      for (const x of [-2.2,2.2]) box(group,0.3,0.25,5,accentMat,x,1.15,0);
    } else if (style === "cyber") {
      for (const x of [-1.85,1.85]) box(group,0.16,0.14,2.1,accentMat,x,2.93,0.3);
    } else {
      box(group,4.6,0.18,0.8,accentMat,0,2.25,3.7);
    }
  }
  if (skin === "tiger-skin" || skin === "circuit-skin") {
    const canvas = document.createElement("canvas"); canvas.width = 256; canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#f1e8c7";
    if (skin === "tiger-skin") {
      for (let i=0;i<5;i++) {
        const y=20+i*48;
        ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(115,y+17); ctx.lineTo(0,y+36); ctx.fill();
        ctx.beginPath(); ctx.moveTo(256,y+5); ctx.lineTo(143,y+29); ctx.lineTo(256,y+41); ctx.fill();
      }
    } else {
      ctx.fillRect(90,0,25,256); ctx.fillRect(141,0,25,256);
      ctx.fillRect(82,0,4,256); ctx.fillRect(170,0,4,256);
    }
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const decal = new THREE.MeshStandardMaterial({map:texture, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, roughness:0.5});
    const hood = new THREE.Mesh(new THREE.PlaneGeometry(3.7,2.3),decal);
    hood.rotation.x = -Math.PI/2; hood.position.set(0,1.82 + cabinLift*0.15,-2.48*length);
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(3.3,2.7),decal);
    roof.rotation.x = -Math.PI/2; roof.position.set(0,2.74+cabinLift+(style==="super"?0.18:0),0.48);
    group.add(hood,roof);
  }
  group.scale.set(...def.scale);
  return { group, wheels, frontWheels, bodyMat, accentMat };
}

export function applyCarPaint(built: BuiltCar, def: CarDef): void {
  built.bodyMat.color.setHex(def.color);
  built.accentMat.color.setHex(def.accent);
  built.group.scale.set(...def.scale);
}

export function createDriver(): THREE.Group {
  const driver = new THREE.Group();
  const clothes = new THREE.MeshStandardMaterial({ color: 0x2a3340, roughness: 0.8 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc98c68, roughness: 0.7 });
  const shoes = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.6 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x1a1614, roughness: 0.9 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.22, 0.42), clothes);
  torso.position.y = 1.85;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), skin);
  head.position.y = 2.74;
  const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.33, 12, 10), hair);
  hairMesh.position.set(0, 2.86, -0.02);
  hairMesh.scale.set(1, 0.7, 1.05);
  driver.add(torso, head, hairMesh);

  for (const x of [-0.28, 0.28]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.92, 0.18), clothes);
    arm.position.set(x * 1.85, 1.88, 0);
    arm.name = "arm";
    driver.add(arm);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 0.24), x < 0 ? clothes : shoes);
    leg.position.set(x, 0.55, 0);
    leg.name = "leg";
    driver.add(leg);
  }

  driver.traverse((part) => {
    if ((part as THREE.Mesh).isMesh) part.castShadow = true;
  });
  return driver;
}

export function createTrafficCar(color: number, seed: number): THREE.Group {
  const def: CarDef = {
    id: "npc",
    name: "Traffic",
    price: 0,
    color,
    accent: 0x1a1c20,
    glass: 0x172b38,
    maxSpeed: 30,
    acceleration: 10,
    handling: 1,
    grip: 6,
    nitroPower: 0,
    scale: [0.9 + (seed % 10) * 0.012, 0.9, 0.92],
    body: seed % 3 === 0 ? "suv" : seed % 3 === 1 ? "hatch" : "coupe",
    description: "",
  };
  const built = createCarMesh(def);
  built.group.userData.npc = true;
  return built.group;
}
