// Avatar displays one of the 12 doodle avatars, or a dashed "open seat" when id is null.
import type { CSSProperties } from "react";
import type { AvatarId } from "@opg/protocol";
import { AVATAR_FILLS, renderAvatar } from "./avatar-art";
import { Icon } from "./Icon";

export interface AvatarProps {
  id: AvatarId | null;
  size?: number;
  style?: CSSProperties;
  /** Dim the doodle (e.g. an avatar already taken by another player). */
  faded?: boolean;
  /** Accessible label; when omitted the avatar is decorative and hidden from AT. */
  alt?: string;
}

function FestivalHat({ id }: { id: AvatarId }) {
  if (id === "star" || id === "sun" || id === "bean") {
    return <path d="M37 20l-5-13 12 7 6-14 6 14 12-7-5 13z" fill="#e2bb67" stroke="#835d35" strokeWidth="1.8" strokeLinejoin="round" />;
  }
  if (id === "robot" || id === "mushroom" || id === "cloud") {
    return <g transform="translate(2 2)"><path d="M34 22Q29 3 48 3T65 22" fill="#2c6b56" stroke="#183d35" strokeWidth="2" /><rect x="30" y="20" width="38" height="8" rx="4" fill="#fff2cb" stroke="#b48e50" strokeWidth="1.5" /><circle cx="49" cy="3" r="4" fill="#f3d9a1" /></g>;
  }
  return <g transform="rotate(-12 50 22)"><path d="M33 24q1-18 17-20 13-1 19 10l-8 9Z" fill="#b53949" stroke="#743043" strokeWidth="2" /><rect x="29" y="21" width="37" height="8" rx="4" fill="#fff7df" stroke="#b48e50" strokeWidth="1.6" /><circle cx="70" cy="14" r="5" fill="#fff7df" stroke="#b48e50" strokeWidth="1.6" /></g>;
}

export function Avatar({
  id,
  size = 72,
  style,
  faded = false,
  alt,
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
  return (
    <svg
      {...props}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{ flexShrink: 0, opacity: faded ? 0.4 : 1, ...style }}
    >
      <g className="opg-original-avatar">{renderAvatar(id, sw)}</g>
      <g className="opg-festive-avatar">
        <circle cx="50" cy="51" r="44" fill="#fff3d4" stroke="#ba985c" strokeWidth="2.6" />
        <circle cx="50" cy="51" r="39" fill="none" stroke="#d7b575" strokeWidth="1.3" strokeDasharray="1 5" />
        <g transform="translate(13 17) scale(.74)">
          {renderAvatar(id, sw)}
        </g>
        <FestivalHat id={id} />
        <path d="M10 58l3 5-3 5-3-5zm79 5 3 5-3 5-3-5z" fill="#d0a65e" />
      </g>
    </svg>
  );
}

export { AVATAR_FILLS };
