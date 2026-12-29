import { useEffect, useState } from "react";
import { Lock, Trophy, Gift, Flag, Route, ChevronRight } from "lucide-react";
import { CAREER_LEVELS, LEVELS_PER_SESSION, SESSION_COUNT } from "@/game/career";
import { MODS } from "@/game/mods";
import { getCar, SEASON_CARS } from "@/game/catalog";
import { TrackMap } from "./track-map";
import { formatTime } from "@/game/progress";
import { gameApi, useGameStore } from "@/game/store";

export function CareerScreen() {
  const save = useGameStore((s) => s.save);
  const selected = useGameStore((s) => s.selectedLevel);
  const level = CAREER_LEVELS[selected - 1];
  const complete = Object.keys(save.careerRecords).length;
  const session = Math.floor((selected - 1) / LEVELS_PER_SESSION) + 1;
  const unlockedSession = Math.floor((save.level - 1) / LEVELS_PER_SESSION) + 1;
  const seasonCar = SEASON_CARS[session-1];
  const seasonComplete = Array.from({length:LEVELS_PER_SESSION},(_,i)=>save.careerRecords[(session-1)*LEVELS_PER_SESSION+i+1]).every(Boolean);
  const rounds = CAREER_LEVELS.slice((session - 1) * LEVELS_PER_SESSION, session * LEVELS_PER_SESSION);
  return (
    <section className="career-screen" aria-label="Career levels">
      <header className="career-header">
        <div>
          <p className="eyebrow">Apex Valley · Championship</p>
          <h1>Career</h1>
          <p>Explore closed circuits, race rivals, and earn championship rewards.</p>
        </div>
        <button type="button" className="ghost-btn" onClick={() => gameApi.openGarage()}>Garage</button>
      </header>
      <div className="career-progress">
        <span><Trophy size={17} /> {complete}/{CAREER_LEVELS.length} completed</span>
        <span>${save.cash.toLocaleString()}</span>
      </div>
      <div className="session-picker">
        <label htmlFor="career-session">Season</label>
        <select id="career-session" value={session} onChange={(event) => gameApi.selectLevel((Number(event.target.value) - 1) * LEVELS_PER_SESSION + 1)}>
          {Array.from({ length: SESSION_COUNT }, (_, i) => (
            <option key={i} value={i + 1} disabled={i + 1 > unlockedSession}>
              {String(i + 1).padStart(2, "0")} · {CAREER_LEVELS[i * LEVELS_PER_SESSION].sessionName}{i + 1 > unlockedSession ? " · Locked" : ""}
            </option>
          ))}
        </select>
      </div>
      <div className="circuit-feature">
        <div className="feature-copy">
          <p className="eyebrow"><Route size={16} /> Circuit directory · Season {session}</p>
          <h2>{level.sessionName}</h2>
          <p>10 circuits · {level.special ? "Rival showdown" : "Championship race"}</p>
          <p className="season-gift"><Gift size={15}/> {seasonComplete ? "Earned" : "Season gift"} · {seasonCar.name}</p>
        </div>
        <TrackMap seed={level.id} />
      </div>
      <div className="level-grid">
        {rounds.map((item) => {
          const locked = item.id > save.level;
          const record = save.careerRecords[item.id];
          return (
            <button type="button" key={item.id} className={`level-card${selected === item.id ? " selected" : ""}`}
              disabled={locked} aria-pressed={selected === item.id} onClick={() => gameApi.selectLevel(item.id)}>
              <TrackMap seed={item.id} compact />
              <span className="level-number">Level {String(item.round).padStart(2, "0")}{item.special ? " · Rival duel" : ""}</span>
              <strong>{item.name}</strong>
              <span>{locked ? <><Lock size={13} /> Locked</> : record ? <><Trophy size={13} /> {record.medal} · {formatTime(record.seconds)}</> : <><Flag size={13} /> Ready</>}</span>
            </button>
          );
        })}
      </div>
      <footer className="career-footer">
        <div>
          <p className="eyebrow">Selected route</p>
          <h2>{level.name}</h2>
          <p>{level.length.toLocaleString()} m · {level.special ? `Duel: ${level.rival}` : "3 rivals"} · Gold target {formatTime(level.targetSeconds)} · {save.careerRecords[level.id] ? "Reward collected" : `$${level.reward.toLocaleString()} first-win reward`}</p>
        </div>
        <button type="button" className="primary-btn" onClick={() => gameApi.startDrive()}>Start level {level.round} <ChevronRight size={18} /></button>
      </footer>
    </section>
  );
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
  return (
    <section className={`victory-screen medal-${result.won ? result.medal : "bronze"}`} aria-label="Level results">
      {result.won && <div className="confetti" aria-hidden="true">
        {Array.from({ length: 80 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 8) * 0.12}s`, animationDuration: `${2.5 + (i % 4) * 0.35}s` }} />)}
      </div>}
      <div className="victory-card">
        <div className="medal-icon"><Trophy size={36} /></div>
        <p className="eyebrow">Season {level.session} · Level {level.round}</p>
        <h1>{result.won ? `${result.medal} medal` : "Race complete"}</h1>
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
