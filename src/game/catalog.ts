export type BodyStyle = "coupe" | "hatch" | "suv" | "wagon" | "super" | "truck" | "cyber";

export type CarDef = {
  id: string;
  name: string;
  price: number;
  color: number;
  accent: number;
  glass: number;
  maxSpeed: number;
  acceleration: number;
  handling: number;
  grip: number;
  nitroPower: number;
  scale: [number, number, number];
  body: BodyStyle;
  description: string;
};

export const CAR_CATALOG: CarDef[] = [
  {
    id: "starter",
    name: "Sunset GT",
    price: 0,
    color: 0xb94a3c,
    accent: 0x1a1c20,
    glass: 0x172b38,
    maxSpeed: 42,
    acceleration: 16,
    handling: 1.55,
    grip: 7.2,
    nitroPower: 10,
    scale: [1, 1, 1],
    body: "coupe",
    description: "Balanced coupe. Honest handling, room to grow.",
  },
  {
    id: "sprint",
    name: "Azure Sprint",
    price: 1800,
    color: 0x2f5f8a,
    accent: 0xd8dee8,
    glass: 0x0e2230,
    maxSpeed: 48,
    acceleration: 22,
    handling: 1.9,
    grip: 6.4,
    nitroPower: 12,
    scale: [0.92, 0.9, 0.94],
    body: "hatch",
    description: "Lightweight city racer. Snaps into corners.",
  },
  {
    id: "trail",
    name: "Forest Trail",
    price: 4200,
    color: 0x3d6b45,
    accent: 0x2a2118,
    glass: 0x1a2a28,
    maxSpeed: 40,
    acceleration: 14,
    handling: 1.25,
    grip: 8.6,
    nitroPower: 9,
    scale: [1.14, 1.16, 1.08],
    body: "suv",
    description: "Tall explorer. Holds the dirt without drama.",
  },
  {
    id: "volt",
    name: "Silverline",
    price: 7800,
    color: 0xc8ccd4,
    accent: 0xb94a3c,
    glass: 0x101820,
    maxSpeed: 54,
    acceleration: 20,
    handling: 1.7,
    grip: 7.0,
    nitroPower: 14,
    scale: [0.98, 0.94, 1.02],
    body: "coupe",
    description: "Grand tourer. Long legs on the open valley.",
  },
  {
    id: "ember",
    name: "Ember Wagon",
    price: 11200,
    color: 0x8a4a32,
    accent: 0x1c1612,
    glass: 0x221810,
    maxSpeed: 46,
    acceleration: 18,
    handling: 1.45,
    grip: 6.8,
    nitroPower: 18,
    scale: [1.08, 1.04, 1.18],
    body: "wagon",
    description: "Nitro specialist. Charge the tank, empty the road.",
  },
  {
    id: "phantom",
    name: "Phantom Apex",
    price: 18600,
    color: 0x16181c,
    accent: 0xc8ccd4,
    glass: 0x0a1218,
    maxSpeed: 62,
    acceleration: 26,
    handling: 2.05,
    grip: 7.8,
    nitroPower: 16,
    scale: [0.96, 0.88, 1.06],
    body: "super",
    description: "Flagship. Quiet until you ask it to disappear.",
  },
];

const prefixes = ["Pine","Canyon","Lake","Highland","Coast","Dust","Summit","Wind","Twilight","Apex"];
const suffixes = ["Runner","Falcon","Comet","Ranger","Nova","Storm","Titan","Vortex","Horizon","Crown"];
const finishes = [0x2d8052,0x607f96,0xc5a46a,0x5274a0,0x98554c,0x557d74,0x727b89,0x795c91,0x487f83,0x999b9c];
export const SEASON_CARS: CarDef[] = Array.from({length:100},(_,i)=>{
  const body = (["coupe","truck","cyber"] as const)[i%3];
  return {
    id: `season-${i+1}`, name: `${prefixes[Math.floor(i/10)]} ${suffixes[i%10]}`,
    price: 0, color: finishes[i%10], accent: 0xd2d8d5, glass: 0x162b32,
    maxSpeed: (body==="truck"?43:body==="cyber"?49:46)+(i%7),
    acceleration: (body==="truck"?16:20)+(i%4),
    handling: (body==="truck"?1.3:body==="cyber"?1.65:1.75)+(i%3)*0.03,
    grip: (body==="truck"?8.5:7.2)+(i%3)*0.15,
    nitroPower: 11+i%5, scale: body==="truck"?[1.08,1.1,1.12]:body==="cyber"?[1.06,0.94,1.08]:[1,0.95,1.03],
    body, description: `Season ${i+1} exclusive · ${body==="cyber"?"Cyber truck":body==="truck"?"Pickup truck":"Sports car"}`,
  };
});
export const ALL_CARS = [...CAR_CATALOG,...SEASON_CARS];
export function isSeasonCar(id: string): boolean { return SEASON_CARS.some(c=>c.id===id); }
export function getCar(id: string): CarDef {
  return ALL_CARS.find((car) => car.id === id) ?? CAR_CATALOG[0];
}

export function topSpeedKmh(car: CarDef): number {
  return Math.round(car.maxSpeed * 3.6);
}
