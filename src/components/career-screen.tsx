import { useEffect, useRef, useState } from "react";
import { Lock, Trophy, Gift, ChevronRight, ChevronLeft, Map, Star } from "lucide-react";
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
  const changeSeason=(n:number)=>{
    if(n<1 || n>SESSION_COUNT) return;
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
          {Array.from({length:SESSION_COUNT},(_,i)=><option key={i} value={i+1}>
            {String(i+1).padStart(2,"0")} · {CAREER_LEVELS[i*LEVELS_PER_SESSION].sessionName}{i*LEVELS_PER_SESSION+1>save.level?" · Locked":""}
          </option>)}
        </select>
      </div>
      <button aria-label="Next season" disabled={season===SESSION_COUNT} onClick={()=>changeSeason(season+1)}><ChevronRight size={19}/></button>
      <div className="season-gift-tag"><Gift size={17}/><span>{completed===10?"Earned":"Season gift"}<strong>{gift.name}</strong></span></div>
    </div>
    <div className="map-scroll" ref={mapRef}>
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
  const result = useGameStore((s) => s.careerResult);
  const [boxState, setBoxState] = useState<"closed" | "opening" | "revealed">("closed");
  useEffect(() => {
    if (boxState === "opening") {
      const timer = window.setTimeout(() => setBoxState("revealed"), 1600);
      return () => window.clearTimeout(timer);
    }
    if (boxState === "revealed" || (result && result.won && !result.box)) {
      const timer = window.setTimeout(() => gameApi.openCareer(), boxState === "revealed" ? 4500 : 8000);
      return () => window.clearTimeout(timer);
    }
  }, [boxState, result]);
  if (!result) return null;
  const level = CAREER_LEVELS[result.level - 1];
  const theme = seasonTheme(level.session);
  const save = useGameStore.getState().save;
  const seasonComplete = result.won && Array.from({length:10},(_,i)=>save.careerRecords[(level.session-1)*10+i+1]).every(Boolean);
  return (
    <section className={`victory-screen medal-${result.won ? result.medal : "bronze"} celebration-${theme.effect} ${seasonComplete?"season-finished":""}`} aria-label="Level results"
      style={{"--celebration-a":theme.accent,"--celebration-b":theme.light,"--celebration-c":theme.sky} as React.CSSProperties}>
      {result.won && <div className="confetti" aria-hidden="true">
        {Array.from({ length: 80 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 8) * 0.12}s`, animationDuration: `${2.5 + (i % 4) * 0.35}s` }} />)}
      </div>}
      <div className="victory-card">
        <div className="medal-icon"><Trophy size={36} /></div>
        <p className="eyebrow">Season {level.session} · Level {level.round}</p>
        <h1>{seasonComplete ? "Season complete!" : result.won ? `${result.medal} medal` : "Race complete"}</h1>
        <h2>{level.name}</h2>
        <div className="result-stats">
          <span>Place <strong>#{result.place}</strong></span>
          <span>Time <strong>{formatTime(result.seconds)}</strong></span>
          <span>Collisions <strong>{result.collisions}</strong></span>
          <span>Damage <strong>{result.damage}%</strong></span>
          <span>Drift <strong>{result.driftScore.toLocaleString()}</strong></span>
          <span>Reward <strong>${result.reward.toLocaleString()}</strong></span>
        </div>
        {result.alreadyRewarded && result.won && <p>Level reward already collected. Your best record can still improve.</p>}
        {result.box && (
          <div className={`prize-box ${boxState}`}>
            <div className="box-art" aria-hidden="true"><Gift size={42} /></div>
            {boxState === "closed" && <button type="button" className="primary-btn" onClick={() => setBoxState("opening")}>Open prize box</button>}
            {boxState === "opening" && <p role="status">Opening your prize box…</p>}
            {boxState === "revealed" && (
              <div className="prize-reveal" role="status">
                <strong>Prize revealed!</strong>
                <p>${result.box.cash.toLocaleString()} bonus{result.box.carId ? ` + ${getCar(result.box.carId).name}` : ""}{result.box.modId ? ` + ${MODS.find(m=>m.id===result.box?.modId)?.name}` : ""}</p>
              </div>
            )}
          </div>
        )}
        {!result.won && (
          <div className="race-retry">
            <p>Finish first to unlock the next level.</p>
            <button type="button" className="primary-btn" onClick={() => gameApi.startDrive()}>Retry race</button>
          </div>
        )}
        {(!result.box || boxState === "revealed") && (
          <button type="button" className="ghost-btn" onClick={() => gameApi.openCareer()}>Continue to career</button>
        )}
      </div>
    </section>
  );
}
