import { useEffect, useRef } from "react";
import { GameOverlay } from "./game-overlay";
import type { ApexGame } from "@/game/engine";

export function GameApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let game: ApexGame | null = null;

    void import("@/game/engine").then(({ ApexGame: Game }) => {
      if (cancelled || !canvasRef.current) return;
      game = new Game(canvasRef.current);
    });

    return () => {
      cancelled = true;
      game?.dispose();
    };
  }, []);

  return (
    <main className="game-root">
      <canvas ref={canvasRef} className="game-canvas" />
      <GameOverlay />
    </main>
  );
}
