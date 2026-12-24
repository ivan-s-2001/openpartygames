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

/** The lobby and result recap keep the show's brand color. */
export function useRoomFestivalGame(view: RoomView | null): void {
  useFestivalGame(view?.phase === "in-game" ? view.game?.id : null);
}
