import { AVATARS } from "@opg/protocol";
/** The same identity chosen in the lobby; the spirit state changes costume lighting, not identity. */
export function Doll({ slot, ghost = false }: { slot: number; ghost?: boolean }) {
  const avatar = AVATARS[slot % AVATARS.length] ?? AVATARS[0];
  return <img className="opg-midnight-doll" data-ghost={ghost ? "" : undefined} src={`/festival/kitbitz/avatar-midnight-${avatar}.webp`} alt="" draggable={false}/>;
}
