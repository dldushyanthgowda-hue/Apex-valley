import { useEffect, useState } from "react";
import { Lock, Trophy, Gift, Flag } from "lucide-react";
import { CAREER_LEVELS } from "@/game/career";
import { getCar } from "@/game/catalog";
import { formatTime } from "@/game/progress";
import { gameApi, useGameStore } from "@/game/store";

export function CareerScreen() {
  const save = useGameStore((s) => s.save);
  const selected = useGameStore((s) => s.selectedLevel);
  const level = CAREER_LEVELS[selected - 1];
  const complete = Object.keys(save.careerRecords).length;
  return (
    <section className="career-screen" aria-label="Career levels">
      <header className="career-header">
        <div>
          <p className="eyebrow">Apex Valley · Championship</p>
          <h1>Career</h1>
          <p>Choose a route, clear its gates, and earn medals and prizes.</p>
        </div>
        <button type="button" className="ghost-btn" onClick={() => gameApi.openGarage()}>Garage</button>
      </header>
      <div className="career-progress">
        <span><Trophy size={17} /> {complete}/{CAREER_LEVELS.length} completed</span>
        <span>${save.cash.toLocaleString()}</span>
      </div>
      <div className="level-grid">
        {CAREER_LEVELS.map((item) => {
          const locked = item.id > save.level;
          const record = save.careerRecords[item.id];
          return (
            <button type="button" key={item.id} className={`level-card${selected === item.id ? " selected" : ""}`}
              disabled={locked} aria-pressed={selected === item.id} onClick={() => gameApi.selectLevel(item.id)}>
              <span className="level-number">Level {String(item.id).padStart(2, "0")}</span>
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
          <p>{level.gates} gates · Gold target {formatTime(level.targetSeconds)} · ${level.reward.toLocaleString()} base reward</p>
        </div>
        <button type="button" className="primary-btn" onClick={() => gameApi.startDrive()}>Start level {level.id}</button>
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
    if (boxState === "revealed" || (result && !result.box)) {
      const timer = window.setTimeout(() => gameApi.openCareer(), boxState === "revealed" ? 4500 : 8000);
      return () => window.clearTimeout(timer);
    }
  }, [boxState, result]);
  if (!result) return null;
  const level = CAREER_LEVELS[result.level - 1];
  return (
    <section className={`victory-screen medal-${result.medal}`} aria-label="Level results">
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 28 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 8) * 0.12}s`, animationDuration: `${2.5 + (i % 4) * 0.35}s` }} />)}
      </div>
      <div className="victory-card">
        <div className="medal-icon"><Trophy size={36} /></div>
        <p className="eyebrow">Level {result.level} complete</p>
        <h1>{result.medal} medal</h1>
        <h2>{level.name}</h2>
        <div className="result-stats">
          <span>Time <strong>{formatTime(result.seconds)}</strong></span>
          <span>Collisions <strong>{result.collisions}</strong></span>
          <span>Drift <strong>{result.driftScore.toLocaleString()}</strong></span>
          <span>Reward <strong>${result.reward.toLocaleString()}</strong></span>
        </div>
        {result.box && (
          <div className={`prize-box ${boxState}`}>
            <div className="box-art" aria-hidden="true"><Gift size={42} /></div>
            {boxState === "closed" && <button type="button" className="primary-btn" onClick={() => setBoxState("opening")}>Open prize box</button>}
            {boxState === "opening" && <p role="status">Opening your prize box…</p>}
            {boxState === "revealed" && (
              <div className="prize-reveal" role="status">
                <strong>Prize revealed!</strong>
                <p>${result.box.cash.toLocaleString()} bonus{result.box.carId ? ` + ${getCar(result.box.carId).name}` : ""}</p>
              </div>
            )}
          </div>
        )}
        {(!result.box || boxState === "revealed") && (
          <button type="button" className="ghost-btn" onClick={() => gameApi.openCareer()}>Continue to career</button>
        )}
      </div>
    </section>
  );
}
