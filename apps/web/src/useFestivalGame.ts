import { useEffect } from "react";
import type { RoomView } from "@opg/protocol";

/** Present the current game as its own show without touching gameplay state. */
export function useFestivalGame(id: string | null | undefined): void {
  useEffect(() => {
    if (!id) return undefined;
    document.documentElement.dataset.opgGame = id;
    return () => {
      if (document.documentElement.dataset.opgGame === id) delete document.documentElement.dataset.opgGame;
    };
  }, [id]);
}

/** Only the chosen show and its outcome inherit its visual world. The common menu stays festive. */
function festivalGame(view: RoomView | null): string | null | undefined {
  if (!view) return null;
  switch (view.phase) {
    case "in-game": return view.game?.id;
    case "starting": return view.selectedGameId;
    case "lobby": return view.lobbyScreen === "results" ? view.lastResult?.gameId : null;
  }
  return null;
}

export function useRoomFestivalGame(view: RoomView | null): void {
  useFestivalGame(festivalGame(view));
}
