import { circuitShapes } from "@/game/circuit";

export function TrackMap({ seed, compact = false }: { seed: number; compact?: boolean }) {
  const shape = circuitShapes[(seed - 1) % circuitShapes.length];
  const points = shape.map(([x,y]) => [160+x*111, 110+y*78]);
  const n = points.length;
  let path = `M ${points[0][0]} ${points[0][1]}`;
  for (let i=0;i<n;i++) {
    const a=points[(i+n-1)%n], b=points[i], c=points[(i+1)%n], d=points[(i+2)%n];
    path += ` C ${b[0]+(c[0]-a[0])/6} ${b[1]+(c[1]-a[1])/6}, ${c[0]-(d[0]-b[0])/6} ${c[1]-(d[1]-b[1])/6}, ${c[0]} ${c[1]}`;
  }
  path += " Z";
  return <svg className={compact ? "track-map compact" : "track-map"} viewBox="0 0 320 220" role="img" aria-label="Circuit layout">
    <path d={path} fill="none" stroke="currentColor" strokeWidth="23" opacity=".15" />
    <path d={path} fill="none" stroke="currentColor" strokeWidth="15" strokeLinejoin="round" />
    <path d={path} fill="none" stroke="#f5fff6" strokeWidth="1.5" strokeDasharray="5 5" />
    <circle cx={points[0][0]} cy={points[0][1]} r="5" fill="#fff" stroke="#17643c" strokeWidth="2" />
  </svg>;
}
