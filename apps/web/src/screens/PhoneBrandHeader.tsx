// The brand line across the top of a phone page: the name in marker over a highlighter stroke.

export function PhoneBrandHeader({ brand }: { brand: string }) {
  return (
    <div
      style={{
        alignSelf: "flex-start",
        position: "relative",
        padding: "0 6px",
        maxWidth: "100%",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          insetInline: 0,
          bottom: 3,
          height: 12,
          background: "var(--opg-highlight)",
          borderRadius: 4,
          transform: "rotate(-1deg)",
        }}
      />
      <div
        className="opg-marker opg-festival-wordmark"
        style={{
          position: "relative",
          fontSize: 24,
          lineHeight: 1.2,
          overflowWrap: "anywhere",
        }}
      >
        <span className="opg-brand-original">{brand}</span>
        <span className="opg-brand-festival">Последний эфир · 2026</span>
      </div>
    </div>
  );
}
