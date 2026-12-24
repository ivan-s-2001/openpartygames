// Avatar displays one of the 12 doodle avatars, or a dashed "open seat" when id is null.
import type { CSSProperties } from "react";
import { AVATARS, type AvatarId } from "@opg/protocol";
import { AVATAR_FILLS, renderAvatar } from "./avatar-art";
import { Icon } from "./Icon";

export type PuppetAction = "idle" | "walk" | "cheer" | "wave" | "think";

export interface AvatarProps {
  id: AvatarId | null;
  size?: number;
  style?: CSSProperties;
  /** Dim the doodle (e.g. an avatar already taken by another player). */
  faded?: boolean;
  /** Accessible label; when omitted the avatar is decorative and hidden from AT. */
  alt?: string;
  /** Original Ho Ho Huh? stop-motion sprite action in the holiday theme. */
  puppetAction?: PuppetAction;
}

export function Avatar({
  id,
  size = 72,
  style,
  faded = false,
  alt,
  puppetAction = "idle",
}: AvatarProps) {
  const props = {
    role: alt ? "img" : undefined,
    "aria-label": alt,
    "aria-hidden": alt ? undefined : true,
  } as const;

  if (!id) {
    return (
      <div
        {...props}
        style={{
          width: size,
          height: size,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          border: "3px dashed var(--opg-muted)",
          borderRadius: "50%",
          color: "var(--opg-ink-secondary)",
          ...style,
        }}
      >
        <Icon
          name="plus"
          size={Math.round(size * 0.4)}
          color="var(--opg-muted)"
        />
      </div>
    );
  }

  const sw = size >= 90 ? 4 : 5;
  const puppetIndex = Math.max(0, AVATARS.indexOf(id));
  const puppetFile = (puppetIndex % 8) + (puppetAction === "idle" ? "" : `-${puppetAction}`);
  return (
    <svg
      {...props}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{ overflow: "hidden", flexShrink: 0, opacity: faded ? 0.4 : 1, ...style }}
    >
      <g className="opg-original-avatar">{renderAvatar(id, sw)}</g>
      <g className="opg-hhh-puppet" data-puppet-action={puppetAction} data-legacy-puppet={puppetIndex >= 8 ? puppetIndex : undefined}>
        <image href={`/festival/ho-ho-huh/${puppetFile}.webp`} x="0" y="0" width="800" height="100" preserveAspectRatio="none" style={{animationDelay:`${-(puppetIndex%8)*.11}s`}} />
      </g>
      <g className="opg-festive-outfits" aria-hidden="true">
        <image className="opg-outfit opg-outfit-midnight" href="/festival/kitbitz/candle.webp" x="65" y="58" width="32" height="38" />
        <image className="opg-outfit opg-outfit-battle" href="/festival/kitbitz/coin.webp" x="68" y="66" width="29" height="29" />
        <image className="opg-outfit opg-outfit-imposter" href="/festival/kitbitz/magic.webp" x="65" y="62" width="33" height="33" />
        <image className="opg-outfit opg-outfit-ron" href="/festival/kitbitz/ticket.webp" x="61" y="68" width="36" height="28" />
        <image className="opg-outfit opg-outfit-mlt" href="/festival/kitbitz/goblet.webp" x="67" y="58" width="30" height="38" />
        <image className="opg-outfit opg-outfit-sketch" href="/festival/kitbitz/book.webp" x="68" y="65" width="29" height="29" />
        <image className="opg-outfit opg-outfit-doodle" href="/festival/kitbitz/doll.webp" x="65" y="61" width="32" height="36" />
      </g>
    </svg>
  );
}

export { AVATAR_FILLS };
