import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { makeHostView, makeResult } from "./screens/fixtures/room";
import { useRoomFestivalGame } from "./useFestivalGame";
afterEach(cleanup);

it("uses the chosen show's look for start and awards, then restores the common game menu", () => {
  const { rerender, unmount } = renderHook(({ view }) => useRoomFestivalGame(view), {
    initialProps: { view: makeHostView({ phase: "starting", selectedGameId: "midnight-survival" }) },
  });
  const root = document.documentElement;
  expect(root.dataset.opgGame).toBe("midnight-survival");
  rerender({ view: makeHostView({ lobbyScreen: "results", lastResult: makeResult({ gameId: "midnight-survival" }) }) });
  expect(root.dataset.opgGame).toBe("midnight-survival");
  rerender({ view: makeHostView({ lobbyScreen: "pick", lastResult: makeResult({ gameId: "midnight-survival" }) }) });
  expect(root.dataset.opgGame).toBeUndefined();
  unmount();
});
