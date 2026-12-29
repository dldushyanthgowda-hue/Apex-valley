import { useState } from "react";
import { ArrowLeft, ArrowRight, Flag, Timer, Wrench, Lock, Check, Gauge } from "lucide-react";
import { CAR_CATALOG, getCar, topSpeedKmh } from "@/game/catalog";
import { MODS, MOD_SLOTS, tunedCar, levelPrize, type ModSlot } from "@/game/mods";
import { gameApi, useGameStore } from "@/game/store";

export function Showroom() {
  const save = useGameStore(s=>s.save);
  const mode = useGameStore(s=>s.mode);
  const [index,setIndex] = useState(()=>Math.max(0,CAR_CATALOG.findIndex(c=>c.id===save.selectedCar)));
  const [slot,setSlot] = useState<ModSlot>("tires");
  const car = CAR_CATALOG[index], owned = save.ownedCars.includes(car.id);
  const active = save.selectedCar===car.id;
  const stats = tunedCar(car,save.loadout);
  const browse = (direction: number) => {
    const next = (index+direction+CAR_CATALOG.length)%CAR_CATALOG.length;
    setIndex(next);
    if(save.ownedCars.includes(CAR_CATALOG[next].id)) gameApi.selectCar(CAR_CATALOG[next].id);
    else gameApi.previewCar(CAR_CATALOG[next].id);
  };
  const unlockHint = (id: string) => {
    for(let n=1;n<=1000;n++) if(levelPrize(n)===id) return `Career level ${n}`;
    return "Career reward";
  };
  return <section className="showroom" aria-label="Vehicle showroom">
    <header className="showroom-top">
      <nav aria-label="Game modes">
        <button onClick={()=>{gameApi.setMode("career");gameApi.openCareer();}}><Flag size={18}/> Career</button>
        <button className={mode==="trial"?"nav-active":""} onClick={()=>gameApi.setMode("trial")}><Timer size={18}/> Time trial</button>
      </nav>
      <div className="showroom-logo">APEX VALLEY</div>
    </header>
    <div className="showroom-main">
      <aside className="mod-panel">
        <div className="mod-heading"><Wrench size={18}/><h2>Car modifications</h2></div>
        <p className="mod-sub">Earn parts and skins in Career.</p>
        <div className="mod-tabs" aria-label="Modification categories">
          {MOD_SLOTS.map(s=><button key={s} className={slot===s?"active":""} aria-pressed={slot===s} onClick={()=>setSlot(s)}>{s}</button>)}
        </div>
        <div className="mod-options">
          {MODS.filter(m=>m.slot===slot).map(m=>{
            const unlocked=save.ownedMods.includes(m.id), equipped=save.loadout[slot]===m.id;
            return <button key={m.id} className={equipped?"equipped":""} disabled={!unlocked} onClick={()=>{
              gameApi.equipMod(m.id);
              if(!owned) gameApi.previewCar(car.id);
            }}>
              <span><strong>{m.name}</strong><small>{unlocked?m.detail:unlockHint(m.id)}</small></span>
              {equipped?<Check size={16}/>:unlocked?<span className="equip-text">Equip</span>:<Lock size={15}/>}
            </button>;
          })}
        </div>
        <div className="showroom-stats">
          <div><Gauge size={15}/> Vehicle details</div>
          <p>Top speed <strong>{topSpeedKmh(stats)} km/h</strong></p>
          <p>Acceleration <strong>{stats.acceleration.toFixed(1)}</strong></p>
          <p>Tire grip <strong>{stats.grip.toFixed(1)}</strong></p>
          <p>Handling <strong>{stats.handling.toFixed(2)}</strong></p>
        </div>
      </aside>
    </div>
    <footer className="showroom-bottom">
      <div className="purchase-info"><span>{car.name}</span>
        <button className="primary-btn" disabled={active && mode!=="trial"} onClick={()=>{
          if(!owned) gameApi.buyCar(car.id);
          else if(!active) gameApi.selectCar(car.id);
          else if(mode==="trial") gameApi.startDrive();
        }}>{!owned ? `Buy · $${car.price.toLocaleString()}` : !active ? "Select car" : mode==="trial" ? "Start time trial" : "Selected"}</button>
        <small>Balance · ${save.cash.toLocaleString()}</small>
        {!owned && save.cash<car.price && <small>Need ${(car.price-save.cash).toLocaleString()} more</small>}
      </div>
      <div className="car-carousel">
        <button aria-label="Previous car" onClick={()=>browse(-1)}><ArrowLeft size={21}/></button>
        <span>{String(index+1).padStart(2,"0")} / {String(CAR_CATALOG.length).padStart(2,"0")}</span>
        <button aria-label="Next car" onClick={()=>browse(1)}><ArrowRight size={21}/></button>
      </div>
      <div className="bottom-tip">Parts are shared across your garage.</div>
    </footer>
  </section>;
}
