import { useEffect, useRef, useState } from "react";
import { Map as MapIcon, Flag, ChevronRight } from "lucide-react";
import { formatTime, TRIAL_GATES } from "@/game/progress";
import { Showroom } from "./showroom";
import { gameApi, useGameStore } from "@/game/store";
import { CareerScreen, VictoryScreen } from "./career-screen";

function TouchKey({
  id,
  label,
  wide,
}: {
  id: "gas" | "brake" | "left" | "right" | "reverse";
  label: string;
  wide?: boolean;
}) {
  return (
    <button
      type="button"
      className={`touch-btn${wide ? " wide" : ""}`}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.classList.add("is-down");
        gameApi.touch(id, true, event.pointerId);
      }}
      onPointerUp={(event) => {
        event.currentTarget.classList.remove("is-down");
        gameApi.touch(id, false, event.pointerId);
      }}
      onPointerCancel={(event) => {
        event.currentTarget.classList.remove("is-down");
        gameApi.touch(id, false, event.pointerId);
      }}
      onLostPointerCapture={(event) => {
        event.currentTarget.classList.remove("is-down");
        gameApi.touch(id, false, event.pointerId);
      }}
    >
      {label}
    </button>
  );
}

function MiniMap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const phase = useGameStore((s) => s.phase);

  useEffect(() => {
    if (phase !== "playing" && phase !== "paused") return;
    let frame = 0;
    const loop = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) gameApi.drawMinimap(ctx, canvas.width, canvas.height);
      }
      if (phase === "playing") frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  return <canvas ref={canvasRef} className="minimap race-map-canvas" width={360} height={360} aria-label="Minimap" />;
}

function PauseMenu() {
  const save = useGameStore((s) => s.save);
  return (
    <div className="pause">
      <div className="pause-card">
        <h2>Paused</h2>
        <button type="button" className="primary-btn" onClick={() => gameApi.resume()} style={{ marginTop: 0 }}>
          Resume
        </button>
        <button type="button" className="ghost-btn" onClick={() => gameApi.openGarage()}>
          Garage
        </button>
        <p className="pause-help">W/S · Drive or brake<br />A/D · Steer &nbsp; Space · Drift<br />Shift · Nitro &nbsp; E · Exit or enter<br />C · Camera &nbsp; R · Rescue &nbsp; P · Pause</p>
        <div className="settings-row">
          <span>Master</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={save.settings.master}
            onChange={(e) => gameApi.setSetting("master", Number(e.target.value))}
          />
        </div>
        <div className="settings-row">
          <span>Engine</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={save.settings.sfx}
            onChange={(e) => gameApi.setSetting("sfx", Number(e.target.value))}
          />
        </div>
        <div className="settings-row">
          <span>Camera shake</span>
          <button type="button" className="ghost-btn" onClick={() => gameApi.setSetting("shake", !save.settings.shake)}>
            {save.settings.shake ? "On" : "Off"}
          </button>
        </div>
      </div>
    </div>
  );
}

function RaceProgress() {
  const hud=useGameStore(s=>s.hud);
  const mode=useGameStore(s=>s.mode);
  const progress=Math.max(0,Math.min(1,mode==="career" ? hud.raceDistance/Math.max(1,hud.raceLength) : hud.trialGates/TRIAL_GATES));
  return <div className="race-progress" role="progressbar" aria-label="Course progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress*100)}>
    <span className="progress-start" aria-hidden="true">●</span>
    <div className="progress-rail"><div className="progress-fill" style={{width:`${progress*100}%`}}/>
      <div className="progress-car" style={{left:`${progress*100}%`}}><ChevronRight size={14}/></div>
    </div>
    <Flag className="progress-finish" size={19} aria-label="Finish"/>
  </div>;
}

function SpeedMeter() {
  const hud=useGameStore(s=>s.hud);
  const fraction=Math.min(1,hud.speed/300);
  return <div className={`race-speed ${hud.boosting?"boosting":""}`} aria-label={`Speed ${hud.speed} kilometers per hour`}>
    <svg viewBox="0 0 180 88" aria-hidden="true">
      <path d="M15 78 A75 75 0 0 1 165 78" fill="none" stroke="#174432" strokeWidth="10" strokeLinecap="round"/>
      <path d="M15 78 A75 75 0 0 1 165 78" fill="none" stroke="#83ee9c" strokeWidth="8" strokeLinecap="round"
        pathLength="100" strokeDasharray={`${fraction*100} 100`}/>
      {Array.from({length:21},(_,i)=>{
        const angle=Math.PI+i*Math.PI/20;
        return <line key={i} x1={90+61*Math.cos(angle)} y1={78+61*Math.sin(angle)}
          x2={90+(i%5===0?52:56)*Math.cos(angle)} y2={78+(i%5===0?52:56)*Math.sin(angle)}
          stroke={i/20<=fraction?"#b0f9bd":"#77a78a"} strokeWidth={i%5===0?2.5:1.5}/>;
      })}
    </svg>
    <div className="speed-readout"><strong>{hud.speed}</strong><span>KM/H</span></div>
  </div>;
}

function MapPause({close}:{close:()=>void}) {
  const mode=useGameStore(s=>s.mode);
  return <div className="race-map-dialog" role="dialog" aria-modal="true" aria-label="Race map">
    <div className="race-map-card"><h2>Race map</h2><MiniMap/>
      <button className="primary-btn" onClick={close}>Resume race</button>
      <button className="ghost-btn" onClick={()=>mode==="career"?gameApi.openCareer():gameApi.openGarage()}>
        {mode==="career"?"Return to career":"Return to garage"}
      </button>
    </div>
  </div>;
}

export function GameOverlay() {
  const phase=useGameStore(s=>s.phase), save=useGameStore(s=>s.save), hud=useGameStore(s=>s.hud);
  const mode=useGameStore(s=>s.mode), ready=useGameStore(s=>s.ready), selected=useGameStore(s=>s.selectedLevel);
  const [mapOpen,setMapOpen]=useState(false);
  useEffect(()=>{ if(phase!=="paused") setMapOpen(false); },[phase]);
  const openMap=()=>{setMapOpen(true);gameApi.pause();};
  const closeMap=()=>{setMapOpen(false);gameApi.resume();};
  const place=["1st","2nd","3rd","4th"][Math.max(0,Math.min(3,hud.racePlace-1))];
  return <div className="overlay">
    {phase==="garage" && <Showroom/>}
    {phase==="career" && <CareerScreen/>}
    {phase==="victory" && <VictoryScreen/>}
    {phase==="playing" && <>
      {hud.boosting && <div className="boost-effect" aria-hidden="true"/>}
      {hud.raceCountdown>0 && <div className="race-countdown" role="status">{hud.raceCountdown}</div>}
      <div className="race-hud-top">
        <div className="race-ident">
          {mode==="career" && <><span>Level {selected}</span><strong>{place} place</strong></>}
        </div>
        <RaceProgress/>
        <button className="race-map-button" onClick={openMap} aria-label="Open race map"><MapIcon size={19}/><span>Map</span></button>
      </div>
      {hud.impact && <div className="impact-flash" aria-hidden="true"/>}
      <SpeedMeter/>
      <div className="race-touch" aria-label="Touch driving controls">
        <div className="race-touch-steer"><TouchKey id="left" label="Left"/><TouchKey id="right" label="Right"/></div>
        <div className="race-touch-pedals"><TouchKey id="reverse" label="Reverse"/><TouchKey id="brake" label="Brake"/><TouchKey id="gas" label="Gas"/></div>
      </div>
    </>}
    {phase==="paused" && (mapOpen?<MapPause close={closeMap}/>:<PauseMenu/>)}
    {phase==="finished" && <div className="pause"><section className="pause-card results-card" aria-label="Time trial results">
      <p className="results-label">Time trial complete</p><h2>{formatTime(hud.trialSeconds)}</h2>
      <p>Best time · {save.bestTrialSeconds?formatTime(save.bestTrialSeconds):"—"}</p>
      <button className="primary-btn" onClick={()=>gameApi.startDrive()}>Race again</button>
      <button className="ghost-btn" onClick={()=>gameApi.openGarage()}>Garage</button>
    </section></div>}
    {!ready && <div className="pause"><div className="pause-card"><h2>Loading valley</h2><p>Building the road ahead.</p></div></div>}
  </div>;
}
