import { useEffect, useRef, useState } from "react";
import { GameOverlay } from "./game-overlay";
import type { ApexGame } from "@/game/engine";

export function GameApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let game: ApexGame | null = null;

    void import("@/game/engine").then(({ ApexGame: Game }) => {
      if (cancelled || !canvasRef.current) return;
      game = new Game(canvasRef.current);
    }).catch((reason: unknown) => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : "Unable to start the game.");
    });

    return () => {
      cancelled = true;
      game?.dispose();
    };
  }, []);

  return (
    <main className="game-root">
      <canvas ref={canvasRef} className="game-canvas" />
      {error ? <div className="pause"><div className="pause-card"><h2>Game could not start</h2><p>{error}</p><button className="primary-btn" onClick={()=>window.location.reload()}>Reload game</button></div></div> : <GameOverlay />}
    </main>
  );
}
