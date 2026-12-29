import { useEffect, useRef, useState } from "react";
import { Gift, ChevronRight, ChevronLeft, Map, Star } from "lucide-react";
import { CAREER_LEVELS, LEVELS_PER_SESSION, SESSION_COUNT } from "@/game/career";
import { MODS } from "@/game/mods";
import { getCar, SEASON_CARS } from "@/game/catalog";
import { SeasonMap } from "./season-map";
import { seasonTheme } from "@/game/season-theme";
import { formatTime } from "@/game/progress";
import { gameApi, useGameStore } from "@/game/store";

export function CareerScreen() {
  const save = useGameStore(s=>s.save);
  const selected = useGameStore(s=>s.selectedLevel);
  const [season,setSeason]=useState(()=>Math.ceil(selected/LEVELS_PER_SESSION));
  const mapRef=useRef<HTMLDivElement>(null);
  const levels=CAREER_LEVELS.slice((season-1)*LEVELS_PER_SESSION,season*LEVELS_PER_SESSION);
  const level=levels.find(l=>l.id===selected) ?? levels[0];
  const theme=seasonTheme(season), gift=SEASON_CARS[season-1];
  const completed=levels.filter(l=>save.careerRecords[l.id]).length;
  const complete=Object.keys(save.careerRecords).length;
  const unlocked=level.id<=save.level;
  useEffect(()=>{
    const map=mapRef.current;
    if(!map) return;
    const i=Math.max(0,levels.findIndex(l=>l.id===selected));
    const tops=[1030,945,850,785,680,610,505,430,325,190];
    map.scrollTop=Math.max(0,(tops[i]/1120)*map.scrollHeight-map.clientHeight*.58);
    // Center the current stop when entering a season.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[season]);
  const lastSeason=Math.ceil(save.level/LEVELS_PER_SESSION);
  const changeSeason=(n:number)=>{
    if(n<1 || n>lastSeason) return;
    setSeason(n);
    const first=(n-1)*LEVELS_PER_SESSION+1;
    if(first<=save.level) gameApi.selectLevel(first);
  };
  return <section className="career-map-screen" aria-label="Career world map"
    style={{"--season-accent":theme.accent,"--season-light":theme.light,"--season-land":theme.land} as React.CSSProperties}>
    <header className="map-header">
      <div className="map-title"><span className="map-title-icon"><Map size={21}/></span><div><p>APEX VALLEY · CAREER</p><h1>Season map</h1></div></div>
      <div className="map-header-right"><span className="map-total"><Star size={15} fill="#ffd66b"/> {complete}/{CAREER_LEVELS.length}</span>
        <button className="ghost-btn" onClick={()=>gameApi.openGarage()}>Garage</button></div>
    </header>
    <div className="season-map-nav">
      <button aria-label="Previous season" disabled={season===1} onClick={()=>changeSeason(season-1)}><ChevronLeft size={19}/></button>
      <div className="season-select-wrap">
        <label htmlFor="map-season">Season {String(season).padStart(2,"0")} · {completed}/10 levels</label>
        <select id="map-season" value={season} onChange={e=>changeSeason(Number(e.target.value))}>
          {Array.from({length:SESSION_COUNT},(_,i)=><option key={i} value={i+1} disabled={i+1>lastSeason}>
            {String(i+1).padStart(2,"0")} · {CAREER_LEVELS[i*LEVELS_PER_SESSION].sessionName}{i*LEVELS_PER_SESSION+1>save.level?" · Locked":""}
          </option>)}
        </select>
      </div>
      <button aria-label="Next season" disabled={season>=lastSeason} onClick={()=>changeSeason(season+1)}><ChevronRight size={19}/></button>
      <div className="season-gift-tag"><Gift size={17}/><span>{completed===10?"Earned":"Season gift"}<strong>{gift.name}</strong></span></div>
    </div>
    <div className="map-scroll" ref={mapRef}
      onPointerDown={e=>{
        if(e.pointerType!=="touch") return;
        const el=e.currentTarget;
        el.dataset.dragStartX=String(e.clientX);
        el.dataset.dragStartY=String(e.clientY);
        el.dataset.dragLast=String(matchMedia("(orientation: portrait)").matches ? e.clientX : e.clientY);
        el.dataset.dragged="false";
      }}
      onPointerMove={e=>{
        const el=e.currentTarget;
        if(e.pointerType!=="touch" || el.dataset.dragLast===undefined) return;
        const rotated=matchMedia("(orientation: portrait)").matches &&
          matchMedia("(pointer: coarse) and (hover: none)").matches;
        const point=rotated ? e.clientX : e.clientY;
        const distance=Math.hypot(e.clientX-Number(el.dataset.dragStartX),e.clientY-Number(el.dataset.dragStartY));
        if(distance>6 && el.dataset.dragged!=="true") {
          el.dataset.dragged="true";
          el.setPointerCapture(e.pointerId);
        }
        if(el.dataset.dragged==="true") {
          const delta=Number(el.dataset.dragLast)-point;
          el.scrollTop += rotated ? -delta : delta;
          el.dataset.dragLast=String(point);
        }
      }}
      onPointerUp={e=>{delete e.currentTarget.dataset.dragLast;}}
      onPointerCancel={e=>{delete e.currentTarget.dataset.dragLast;}}
      onClickCapture={e=>{
        if(e.currentTarget.dataset.dragged==="true") {
          e.preventDefault();e.stopPropagation();e.currentTarget.dataset.dragged="false";
        }
      }}>
      <SeasonMap season={season} levels={levels} selected={selected} unlocked={save.level} records={save.careerRecords}
        onSelect={id=>gameApi.selectLevel(id)}/>
    </div>
    <footer className="map-detail">
      <div><p className="eyebrow">{level.id>save.level?"Locked level":level.special?"Rival showdown":"Race level"} · {level.round}</p>
        <h2>{level.name}</h2><p>{level.length.toLocaleString()} m · {level.special?level.rival:"3 rivals"}</p></div>
      <button className="primary-btn" disabled={!unlocked} onClick={()=>gameApi.startDrive()}>
        {unlocked?`Start level ${level.round}`:"Locked"} <ChevronRight size={17}/>
      </button>
    </footer>
  </section>;
}

export function VictoryScreen() {
  const result = useGameStore(s=>s.careerResult);
  const [stage,setStage] = useState<"score"|"gift"|"opening"|"reveal">("score");
  useEffect(()=>{
    if(stage!=="opening") return;
    const timer=window.setTimeout(()=>setStage("reveal"),1600);
    return ()=>window.clearTimeout(timer);
  },[stage]);
  if(!result) return null;
  const level=CAREER_LEVELS[result.level-1];
  const theme=seasonTheme(level.session);
  const stars=result.place===1?3:result.place===2?2:1;
  const score=Math.max(0,(5-result.place)*1000-result.collisions*50);
  const next=()=>{
    if(!result.won || result.level>=CAREER_LEVELS.length) {gameApi.openCareer();return;}
    gameApi.openCareer();
    gameApi.selectLevel(result.level+1);
    gameApi.startDrive();
  };
  return <section className="victory-screen score-screen" aria-label="Race results"
    style={{"--celebration-a":theme.accent,"--celebration-b":theme.light,"--celebration-c":theme.sky} as React.CSSProperties}>
    <div className="confetti" aria-hidden="true">
      {Array.from({length:48},(_,i)=><i key={i} style={{left:`${i*37%100}%`,animationDelay:`${i%8*.12}s`,animationDuration:`${2.5+i%4*.35}s`}}/>)}
    </div>
    <div className="victory-card score-card" key={stage==="score"?"score":"gift"}>
      {stage==="score"?<>
        <p className="eyebrow">Season {level.session} · Level {level.round}</p>
        <h1>Race score</h1>
        <div className="score-stars" aria-label={`${stars} out of 3 stars`}>
          {[1,2,3].map(n=><Star key={n} className={n<=stars?"earned":""} size={42} fill={n<=stars?"currentColor":"none"} style={{animationDelay:`${n*.18}s`}}/>)}
        </div>
        <div className="score-total">{score.toLocaleString()} <small>PTS</small></div>
        <div className="result-stats">
          <span>Place <strong>#{result.place}</strong></span>
          <span>Time <strong>{formatTime(result.seconds)}</strong></span>
          <span>Collisions <strong>{result.collisions}</strong></span>
          <span>Damage <strong>{result.damage}%</strong></span>
        </div>
        {!result.won && <p>Win this level to unlock the next one.</p>}
        <button className="primary-btn" onClick={()=>result.box?setStage("gift"):next()}>{result.box?"Continue to gift":result.won?"Next level":"Career map"} <ChevronRight size={18}/></button>
      </>:<>
        <p className="eyebrow">Level {level.round} reward</p>
        <h1>{stage==="reveal"?"Gift unlocked!":"Gift box"}</h1>
        {stage!=="reveal"?<div className={`gift-visual ${stage}`} aria-hidden="true"><Gift size={76}/></div>:
          <div className="prize-reveal" role="status"><Gift size={42}/>
            {result.box?.cash? <strong>${result.box.cash.toLocaleString()}</strong>:null}
            {result.box?.carId && <strong>{getCar(result.box.carId).name}</strong>}
            {result.box?.modId && <strong>{MODS.find(m=>m.id===result.box?.modId)?.name}</strong>}
          </div>}
        {stage==="gift" && <button className="primary-btn" onClick={()=>setStage("opening")}>Open gift</button>}
        {stage==="opening" && <p role="status">Opening gift…</p>}
        {stage==="reveal" && <button className="primary-btn" onClick={next}>Next level <ChevronRight size={18}/></button>}
      </>}
      <button className="ghost-btn score-map" onClick={()=>gameApi.openCareer()}>Career map</button>
    </div>
  </section>;
}
