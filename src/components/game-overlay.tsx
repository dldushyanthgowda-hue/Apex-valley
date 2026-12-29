import { useEffect, useRef } from "react";
import { Camera, Pause, RotateCcw } from "lucide-react";
import { formatTime, TRIAL_GATES } from "@/game/progress";
import { CAR_CATALOG, getCar, topSpeedKmh } from "@/game/catalog";
import { gameApi, useGameStore } from "@/game/store";
import { CAREER_LEVELS } from "@/game/career";
import { CareerScreen, VictoryScreen } from "./career-screen";

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <div className="hud-chip">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function TouchKey({
  id,
  label,
  wide,
}: {
  id: "gas" | "brake" | "left" | "right" | "nitro" | "drift" | "enter";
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
    if (phase !== "playing") return;
    let frame = 0;
    const loop = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) gameApi.drawMinimap(ctx, canvas.width, canvas.height);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  return <canvas ref={canvasRef} className="minimap" width={160} height={160} aria-label="Minimap" />;
}

function Garage() {
  const save = useGameStore((s) => s.save);
  const mode = useGameStore((s) => s.mode);
  const selected = getCar(save.selectedCar);

  return (
    <section className="garage" aria-label="Garage">
      <div>
        <div className="brand">
          <span className="brand-kicker">AV / RACING CHAMPIONSHIP</span>
          <h1>APEX VALLEY</h1>
          <p>Open-world arcade driving. Race rivals, build your garage, and master the valley.</p>
          <p className="stash">
            ${save.cash.toLocaleString()} · Level {save.level} · {save.ownedCars.length} cars
          </p>
        </div>
        <div className="mode-row" aria-label="Game modes">
          <button type="button" className={`mode-btn${mode === "career" ? " is-on" : ""}`} aria-pressed={mode === "career"} onClick={() => gameApi.setMode("career")}>
            Career
          </button>
          <button type="button" className={`mode-btn${mode === "trial" ? " is-on" : ""}`} aria-pressed={mode === "trial"} onClick={() => gameApi.setMode("trial")}>
            Time trial
          </button>
          <button type="button" className={`mode-btn${mode === "free" ? " is-on" : ""}`} aria-pressed={mode === "free"} onClick={() => gameApi.setMode("free")}>
            Free roam
          </button>
        </div>
        <p className="mode-description">
          {mode === "trial"
            ? `Race through ${TRIAL_GATES} gates. Best time: ${save.bestTrialSeconds ? formatTime(save.bestTrialSeconds) : "No record yet"}.`
            : mode === "career"
              ? "Race rivals across 100 seasons. Every fifth level features a rival duel."
              : "Explore the valley and collect bonus orbs."}
        </p>
        <div className="car-list">
          {CAR_CATALOG.map((car) => {
            const owned = save.ownedCars.includes(car.id);
            const on = save.selectedCar === car.id;
            return (
              <button
                key={car.id}
                type="button"
                className={`car-card${on ? " is-on" : ""}`}
                onClick={() => (owned ? gameApi.selectCar(car.id) : gameApi.buyCar(car.id))}
              >
                <span className="swatch" style={{ background: `#${car.color.toString(16).padStart(6, "0")}` }} />
                <div>
                  <h2>{car.name}</h2>
                  <p>
                    {car.description} · {topSpeedKmh(car)} km/h
                  </p>
                </div>
                <strong>
                  {on ? "Selected" : owned ? "Select" : `$${car.price.toLocaleString()}`}
                </strong>
              </button>
            );
          })}
        </div>
        <button type="button" className="primary-btn" onClick={() => mode === "career" ? gameApi.openCareer() : gameApi.startDrive()}>
          {mode === "trial" ? "Start time trial" : mode === "career" ? "Career levels" : "Start free roam"}
        </button>
      </div>
      <aside className="garage-side">
        <div className="garage-display-label"><span>VEHICLE SHOWROOM</span><strong>{selected.name}</strong></div>
        <div className="hud-chip">
          <span>Garage</span>
          <strong>
            ${save.cash.toLocaleString()} · L{save.level}
          </strong>
        </div>
        <article className="spec">
          <h3>{selected.name}</h3>
          <p>{selected.description}</p>
          <div className="bar">
            Speed
            <i>
              <b style={{ width: `${(selected.maxSpeed / 62) * 100}%` }} />
            </i>
          </div>
          <div className="bar">
            Punch
            <i>
              <b style={{ width: `${(selected.acceleration / 26) * 100}%` }} />
            </i>
          </div>
          <div className="bar">
            Grip
            <i>
              <b style={{ width: `${(selected.handling / 2.05) * 100}%` }} />
            </i>
          </div>
        </article>
        <p className="help">
          W throttle · S brake · A/D steer · Space drift · Shift nitro · E exit · C camera · R rescue · P pause
        </p>
      </aside>
    </section>
  );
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

export function GameOverlay() {
  const phase = useGameStore((s) => s.phase);
  const save = useGameStore((s) => s.save);
  const hud = useGameStore((s) => s.hud);
  const mode = useGameStore((s) => s.mode);
  const ready = useGameStore((s) => s.ready);

  return (
    <div className="overlay">
      {phase === "garage" && <Garage />}
      {phase === "career" && <CareerScreen />}
      {phase === "victory" && <VictoryScreen />}

      {phase === "playing" && (
        <>
          {hud.boosting && <div className="boost-effect" aria-hidden="true" />}
          {hud.raceCountdown > 0 && <div className="race-countdown" role="status">{hud.raceCountdown}</div>}
          <div className="hud-top">
            <div className="hud-left">
              <Chip label="Mode" value={mode === "trial" ? "Trial" : mode === "career" ? "Career" : "Roam"} />
              <Chip label="Level" value={String(save.level)} />
              <Chip label="Cash" value={`$${save.cash.toLocaleString()}`} />
            </div>
            <div className="hud-right">
              <Chip label="Car" value={hud.carName} />
              <button type="button" className="icon-btn" aria-label="Pause" onClick={() => gameApi.pause()}>
                <Pause size={18} />
              </button>
              <MiniMap />
            </div>
          </div>
          <div className="drive-info">
            {mode === "career" && (
              <div className="objective">Season {CAREER_LEVELS[useGameStore.getState().selectedLevel - 1].session} · Level {CAREER_LEVELS[useGameStore.getState().selectedLevel - 1].round} · Place {hud.racePlace}/4</div>
            )}
            {mode === "career" && (
              <>
                <div className="objective"><span className="bearing" style={{ transform: `rotate(${hud.gateBearing}rad)` }} aria-hidden="true">▲</span>Distance · {Math.min(hud.raceDistance, hud.raceLength)}/{hud.raceLength} m</div>
                <div className="objective">Damage · {hud.damage}%</div>
                {hud.specialRace && (
                  <div className="objective rival-label">
                    Rival · {hud.rivalName}
                    <span className="rival-meter" aria-label={`Rival condition ${100 - hud.rivalDamage}%`}>
                      <i style={{ width: `${100 - hud.rivalDamage}%` }} />
                    </span>
                  </div>
                )}
              </>
            )}
            {mode === "trial" && (
              <div className="objective">
                <span className="bearing" style={{ transform: `rotate(${hud.gateBearing}rad)` }} aria-hidden="true">▲</span>
                <span>{`Gate ${Math.min(hud.trialGates + 1, TRIAL_GATES)}/${TRIAL_GATES}` } · {hud.gateDistance} m</span>
              </div>
            )}
            {mode === "trial" && <div className="objective">Time · {formatTime(hud.trialSeconds)}</div>}
            {mode === "career" && <div className="objective">Time · {formatTime(hud.careerSeconds)} · Gold {formatTime(hud.careerTarget)}</div>}
            <div className="objective">Drift · {hud.driftScore.toLocaleString()}</div>
            <div className="drive-tools">
              <button type="button" className="ghost-btn" onClick={() => gameApi.cycleCamera()} aria-label="Change camera"><Camera size={16} /> Camera</button>
              <button type="button" className="ghost-btn" onClick={() => gameApi.rescue()} disabled={hud.onFoot} aria-label="Rescue to road"><RotateCcw size={16} /> Rescue</button>
            </div>
          </div>
          {hud.impact && <>
            <div className="impact-flash" aria-hidden="true" />
            <div className="impact-alert" role="status">{hud.impact} · {hud.damage}% damage</div>
          </>}
          <div className={`prompt${hud.prompt ? "" : " is-hidden"}`}>{hud.prompt || hud.mission}</div>
          <div className="hud-bottom">
            <div className="speedo">
              <div className="value">{hud.onFoot ? "WALK" : hud.speed}</div>
              <div className="unit">{hud.onFoot ? hud.nearCar ? "ENTER RANGE" : "ON FOOT" : `KM/H  ·  ${hud.gear}`}</div>
            </div>
            <div className="nitro-track" aria-label="Nitro">
              <div className="nitro-fill" style={{ width: `${Math.round(hud.nitro * 100)}%` }} />
            </div>
          </div>
          <div className="touch">
            <div className="touch-cluster">
              <TouchKey id="left" label="Left" />
              <TouchKey id="right" label="Right" />
            </div>
            <div className="touch-cluster">
              <div className="touch-col">
                <TouchKey id="nitro" label="Nitro" />
                <TouchKey id="drift" label="Drift" />
                <button
                  type="button"
                  className="touch-btn"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    gameApi.toggleVehicle();
                  }}
                >
                  {hud.onFoot ? "Enter" : "Exit"}
                </button>
              </div>
              <div className="touch-col">
                <TouchKey id="gas" label="Gas" wide />
                <TouchKey id="brake" label="Brake" wide />
              </div>
            </div>
          </div>
        </>
      )}

      {phase === "paused" && <PauseMenu />}
      {phase === "finished" && (
        <div className="pause">
          <section className="pause-card results-card" aria-label="Time trial results">
            <p className="results-label">Time trial complete</p>
            <h2>{formatTime(hud.trialSeconds)}</h2>
            <p>Best time · {save.bestTrialSeconds ? formatTime(save.bestTrialSeconds) : "—"}</p>
            <p>Drift score · {hud.driftScore.toLocaleString()}</p>
            <p>Reward · $1,200</p>
            <button type="button" className="primary-btn" onClick={() => gameApi.startDrive()}>Race again</button>
            <button type="button" className="ghost-btn" onClick={() => gameApi.openGarage()}>Garage</button>
          </section>
        </div>
      )}

      {!ready && (
        <div className="pause">
          <div className="pause-card">
            <h2>Loading valley</h2>
            <p className="help" style={{ textAlign: "left" }}>
              Building the road ahead.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
