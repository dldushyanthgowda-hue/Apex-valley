import { useId } from "react";
import { Lock, Star, Flag, Check } from "lucide-react";
import { seasonTheme } from "@/game/season-theme";
import { type CareerRecord, type CareerLevel } from "@/game/career";

const points = [
  [330,1030],[205,945],[275,850],[450,785],[390,680],
  [220,610],[285,505],[465,430],[355,325],[320,190],
] as const;
function routePath(points: readonly (readonly number[])[]) {
  let d=`M ${points[0][0]} ${points[0][1]}`;
  for(let i=0;i<points.length-1;i++) {
    const a=points[Math.max(0,i-1)], b=points[i], c=points[i+1], e=points[Math.min(points.length-1,i+2)];
    d+=` C ${b[0]+(c[0]-a[0])/6} ${b[1]+(c[1]-a[1])/6}, ${c[0]-(e[0]-b[0])/6} ${c[1]-(e[1]-b[1])/6}, ${c[0]} ${c[1]}`;
  }
  return d;
}
function seasonPoints(season:number) {
  if(season===1) return points;
  return points.map(([x,y],i)=>[
    Math.max(145,Math.min(555,(season%2===0?700-x:x)+Math.sin(season*1.3+i)*22)),
    y
  ]);
}
const rand=(n:number)=>{const v=Math.sin(n*78.233+19.19)*43758.5453;return v-Math.floor(v);};

function Landscape({season, complete}:{season:number; complete:boolean}) {
  const t=seasonTheme(season), id=useId().replace(/:/g,"");
  const stops=seasonPoints(season), route=routePath(stops);
  const sky=`url(#${id}sky)`, ground=`url(#${id}ground)`;
  const water=["lake","coast"].includes(t.landmark);
  const tree=(x:number,y:number,s:number,key:number)=> <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="4" cy="3" rx="21" ry="7" fill="#274b3d" opacity=".2"/>
    <path d="M-4 0 L-3 -25 L4 -25 L5 0Z" fill="#805b3e"/>
    {["canyon","desert"].includes(t.landmark)
      ? <><path d="M-5 -7 V-50 Q0 -59 5 -50 V-7Z" fill="#679553"/><path d="M-4 -23 H-15 V-36 M5 -31 H16 V-43" fill="none" stroke="#679553" strokeWidth="8" strokeLinecap="round"/></>
      : <><path d="M-22 -14 L0 -52 L22 -14Z" fill={t.hill}/><path d="M-17 -29 L0 -65 L17 -29Z" fill={t.accent}/><path d="M-12 -43 L0 -73 L12 -43Z" fill={t.hill}/><path d="M0 -73 L-3 -50 L-12 -43Z" fill={t.light} opacity=".55"/></>}
  </g>;
  const mountain=(x:number,y:number,s:number,key:number)=> <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-105 0 L-63 -47 L-42 -40 L-8 -109 L20 -74 L38 -80 L102 0Z" fill={t.far}/>
    <path d="M-8 -109 L-19 -52 L-42 -40 L-63 -47 L-105 0 L-6 -24 L19 -74Z" fill={t.hill} opacity=".75"/>
    <path d="M-8 -109 L-26 -72 L-10 -80 L3 -68 L20 -74Z" fill={t.light}/>
  </g>;
  const landmark=()=> {
    if(t.landmark==="turbine") return <g transform="translate(540 235)">
      {[0,1,2].map((v)=><g key={v} transform={`translate(${v*38-48} ${v%2*35}) scale(${.8+v*.08})`}>
        <path d="M-4 0 L-2 -68 H3 L6 0Z" fill="#e9f5e6"/>
        <g className="map-rotor" transform="translate(0 -68)">{[0,120,240].map(a=><path key={a} transform={`rotate(${a})`} d="M0 0 L-5 -29 L1 -40 L4 -10Z" fill="#f4fff5"/>)}</g>
      </g>)}
    </g>;
    if(water) return <g transform="translate(535 262)"><path d="M-75 0 Q-20 -32 68 -8 Q35 14 -75 0Z" fill="#4b9fba"/><path d="M-45 -3 Q0 -13 42 -8 M-18 3 L22 1" stroke="#dbf6ef" strokeWidth="3" fill="none"/></g>;
    if(["canyon","desert"].includes(t.landmark)) return <g transform="translate(535 260)"><path d="M-55 0 L-37 -62 L-10 -66 L0 -36 L20 -83 L46 -79 L60 0Z" fill={t.hill}/><path d="M-37 -62 L-10 -66 L-6 -54 L-40 -50Z M20 -83 L46 -79 L51 -68 L15 -69Z" fill={t.light}/></g>;
    return mountain(535,265,.85,0);
  };
  const scenery = (x:number,y:number,scale:number,key:number) => <g key={key} transform={`translate(${x} ${y}) scale(${scale})`}>
    <ellipse cx="0" cy="5" rx="45" ry="12" fill="#315445" opacity=".22"/>
    {["lake","coast"].includes(t.landmark) ? <>
      <path d="M-40 0 Q-15 -22 37 -6 Q15 15 -40 0Z" fill="#469bb9"/>
      <path d="M-28 -2 Q0 -13 28 -5" fill="none" stroke="#b9eff0" strokeWidth="3"/>
      <path d="M-5 -3 L8 -24 L22 -3Z" fill="#fff1c8"/><path d="M8 -24 V2" stroke="#795f43" strokeWidth="2"/>
    </> : ["canyon","desert"].includes(t.landmark) ? <>
      <path d="M-37 0 L-30 -34 L-13 -39 L-7 -17 L9 -48 L28 -45 L38 0Z" fill={t.hill}/>
      <path d="M-30 -34 L-13 -39 L-10 -31 L-32 -27Z M9 -48 L28 -45 L30 -37 L6 -40Z" fill={t.light}/>
      <path d="M-29 -15 L-9 -20 M4 -24 L31 -28" stroke={t.light} strokeWidth="3" opacity=".6"/>
    </> : t.landmark==="turbine" ? <>
      {[0,1].map(i=><g key={i} transform={`translate(${i*30-16} 0)`}>
        <path d="M-3 0 L-1 -46 H2 L5 0Z" fill="#e7f4df"/>
        <g transform="translate(0 -46)">{[0,120,240].map(a=><path key={a} transform={`rotate(${a})`} d="M0 0 L-4 -20 L2 -28 L3 -5Z" fill="#f5f9e9"/>)}</g>
      </g>)}
    </> : <>
      <path d="M-30 0 V-26 L-3 -37 L25 -25 V0Z" fill={t.light}/>
      <path d="M-30 -26 L-3 -46 L25 -27 V0 H-3 V-35Z" fill={t.hill}/>
      <path d="M-37 -26 L-6 -48 L31 -28 L24 -22 L-5 -39 L-31 -20Z" fill={t.accent}/>
      <path d="M-21 -16 h9 v9 h-9Z M4 -20 h9 v10 h-9Z" fill="#ffd879"/>
      <path d="M-8 0 V-15 H-1 V0Z" fill="#73513b"/>
      {t.landmark==="snow" && <path d="M-37 -27 L-6 -50 L31 -29 L20 -27 L-6 -43 L-27 -24Z" fill="#f4faff"/>}
      <path d="M-40 0 L-35 -15 L-29 0Z M28 0 L34 -20 L41 0Z" fill={t.accent}/>
    </>}
  </g>;
  return <svg className="landscape-art" viewBox="0 0 700 1120" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id={id+"sky"} x2="0" y2="1"><stop stopColor={t.sky}/><stop offset="1" stopColor={t.light}/></linearGradient>
      <linearGradient id={id+"ground"} x2=".8" y2="1"><stop stopColor={t.light}/><stop offset=".24" stopColor={t.land}/><stop offset="1" stopColor={t.hill}/></linearGradient>
    </defs>
    <rect width="700" height="1120" fill={sky}/>
    <circle cx="115" cy="84" r="39" fill={t.light} opacity=".95"/>
    <g className="map-clouds" fill="#fff" opacity=".48">
      <path d="M30 143 Q45 121 68 128 Q82 101 107 126 Q130 123 142 142Z"/>
      <path d="M465 89 Q478 70 499 76 Q516 52 538 73 Q565 69 582 91Z"/>
    </g>
    {[-20,135,305,475,660].map((x,i)=>mountain(x,217+(i%2)*18,.85+(i%3)*.2,i))}
    <path d="M0 220 Q95 180 195 223 T400 215 T700 218 V1120 H0Z" fill={ground}/>
    <path d="M0 392 Q115 315 220 373 T440 355 T700 344 V443 Q555 403 440 451 T190 444 T0 470Z" fill={t.hill} opacity=".45"/>
    <path d="M0 706 Q105 625 205 702 T430 683 T700 648 V753 Q550 732 422 778 T210 780 T0 807Z" fill={t.light} opacity=".23"/>
    {water && <g><path d="M-25 467 Q130 430 175 525 T346 625 Q463 652 467 737 T715 835 L715 901 Q448 824 399 766 T246 682 Q146 650 110 579 T-25 550Z" fill="#479fc2" opacity=".88"/><path d="M0 495 Q112 467 153 542 T314 655 Q432 682 436 737 T700 863" fill="none" stroke="#b7eced" strokeWidth="6" opacity=".65"/></g>}
    {Array.from({length:42},(_,i)=>{
      const x=rand(i+10)*700,y=285+rand(i+120)*805;
      const near=stops.some(([px,py])=>Math.hypot(px-x,py-y)<72);
      return near?null:tree(x,y,.48+rand(i+250)*.58,i);
    })}
    {Array.from({length:55},(_,i)=><g key={i} transform={`translate(${rand(i+600)*700} ${270+rand(i+700)*830})`} opacity=".55">
      <ellipse rx="9" ry="3" fill={t.light}/><path d="M-4 0 l-3 -8 M0 0 l2 -10 M4 0 l5 -6" stroke={t.hill} strokeWidth="2" fill="none"/>
    </g>)}
    {landmark()}
    {[[80,350],[592,510],[80,710],[600,890],[85,1035],[570,360]].map(([x,y],i)=>scenery(x,y,.8+(i%3)*.13,i))}

    <path d={route} fill="none" stroke="#3d5945" strokeWidth="40" strokeLinecap="round" opacity=".35" transform="translate(0 6)"/>
    <path d={route} fill="none" stroke={t.road} strokeWidth="34" strokeLinecap="round"/>
    <path d={route} fill="none" stroke="#fff6d5" strokeWidth="24" strokeLinecap="round"/>
    <path d={route} fill="none" stroke={t.accent} strokeWidth="3" strokeDasharray="9 13" strokeLinecap="round" opacity=".65"/>
    <g transform="translate(320 144)">
      <path d="M0 36 V-13" stroke="#72533c" strokeWidth="5" strokeLinecap="round"/>
      <path d="M2 -13 Q24 -23 43 -10 L43 13 Q22 1 2 12Z" fill={t.accent}/>
      <path d="M8 -10 l9 0 0 8 -9 0Z M17 -2 h9 v8 h-9Z M26 -11 h9 v8 h-9Z" fill="#fff6dc"/>
    </g>
    <g className={complete?"map-festival active":"map-festival"} opacity={complete?1:.75}>
      {[0,1,2].map((burst)=><g key={burst} transform={`translate(${260+burst*75} ${65+(burst%2)*24})`}>
        {Array.from({length:8},(_,i)=><path key={i} transform={`rotate(${i*45})`} d="M0 -7 L0 -16" stroke={burst===1?"#fff2a3":t.accent} strokeWidth="3" strokeLinecap="round"/>)}
      </g>)}
    </g>
    <g className="map-atmosphere">
      {Array.from({length:22},(_,i)=><g key={i} className={`map-particle effect-${t.effect}`} style={{animationDelay:`-${rand(i+800)*6}s`,animationDuration:`${3+rand(i+850)*5}s`}} transform={`translate(${rand(i+900)*700} ${rand(i+950)*1100})`}>
        {["stars","sparks","fireflies"].includes(t.effect)
          ? <path d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2Z" fill={t.light}/>
          : t.effect==="snow" ? <circle r="4" fill="#fff"/>
          : <ellipse rx="6" ry="3" fill={t.light} transform="rotate(-30)"/>}
      </g>)}
    </g>
  </svg>;
}

export function SeasonMap({ season, levels, selected, unlocked, records, onSelect }: {
  season:number; levels:CareerLevel[]; selected:number; unlocked:number; records:Record<number,CareerRecord>; onSelect:(id:number)=>void;
}) {
  const stops=seasonPoints(season);
  return <div className="illustrated-map" style={{"--map-accent":seasonTheme(season).accent} as React.CSSProperties}>
    <Landscape season={season} complete={levels.every(l=>Boolean(records[l.id]))}/>
    {levels.map((level,i)=>{
      const [x,y]=stops[i], locked=level.id>unlocked, record=records[level.id], current=level.id===unlocked;
      const stars=record ? ({bronze:1,silver:2,gold:3}[record.medal]) : 0;
      return <button type="button" key={level.id} disabled={locked} aria-label={`Level ${level.round}: ${level.name}${locked?", locked":record?`, ${record.medal}`:""}`}
        aria-pressed={selected===level.id} onClick={()=>onSelect(level.id)}
        className={`map-node ${locked?"locked":""} ${current?"current":""} ${selected===level.id?"selected":""} ${level.special?"special":""}`}
        style={{left:`${x/7}%`,top:`${y/11.2}%`}}>
        <span className="node-disc">{level.round}</span>
        {locked && <span className="node-lock" aria-hidden="true"><Lock size={10}/></span>}
        {record ? <span className="node-stars" aria-hidden="true">{[1,2,3].map(n=><Star key={n} size={14} fill={n<=stars?"#ffd66b":"#64766c"}/>)}</span>
          : current ? <span className="node-marker"><Flag size={12}/> Next</span> : level.special&&!locked ? <span className="node-marker"><Check size={12}/> Duel</span> : null}
      </button>;
    })}
  </div>;
}
