import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";

/** The savings reel: an income bar splits into spent and saved, then the saved share counts up. 6 s at 30 fps. */
const SAVED_SHARE = 0.38;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const settle = Easing.bezier(0.16, 1, 0.3, 1);

export function SavingsComposition() {
  const frame = useCurrentFrame();

  const fill = interpolate(frame, [8, 50], [0, 1], { ...clamp, easing: settle });
  const split = interpolate(frame, [60, 96], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const savedPct = Math.round(interpolate(frame, [110, 150], [0, SAVED_SHARE * 100], { ...clamp, easing: settle }));
  const opacity = Math.min(
    interpolate(frame, [0, 10], [0, 1], clamp),
    interpolate(frame, [162, 180], [1, 0], clamp),
  );

  const savedShare = SAVED_SHARE * split;
  const spentPct = (1 - savedShare) * fill * 100;
  const savedPctWidth = savedShare * fill * 100;

  return (
    <AbsoluteFill
      style={{
        background: "var(--surface)",
        color: "var(--ink)",
        padding: "15% 9% 12%",
        justifyContent: "center",
        opacity,
      }}
    >
      <div style={{ fontSize: 22, color: "var(--dim)", fontWeight: 500, marginBottom: 18 }}>Income</div>

      <div
        style={{
          position: "relative",
          height: 120,
          borderRadius: 14,
          background: "var(--rule)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            width: `${spentPct}%`,
            background: "var(--soft)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: `${spentPct}%`,
            width: `${savedPctWidth}%`,
            background: "var(--accent)",
          }}
        />
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 22,
          fontSize: 22,
          fontWeight: 600,
          opacity: split,
        }}
      >
        <span style={{ color: "var(--dim)" }}>Spent</span>
        <span style={{ color: "var(--accent-text)" }}>Saved {savedPct}%</span>
      </div>

      <div style={{ marginTop: 40, fontSize: 16, color: "var(--dim)", opacity: split }}>
        An example split, not your numbers.
      </div>
    </AbsoluteFill>
  );
}
