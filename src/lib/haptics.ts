// Very short haptic feedback for major actions. Silently no-ops if unsupported.
export type HapticPreset = "light" | "medium" | "heavy";

const PRESETS: Record<HapticPreset, number | number[]> = {
  light: 10,
  medium: 16,
  heavy: 24,
};

export function haptic(pattern: number | number[] | HapticPreset = 12) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      const resolved = typeof pattern === "string" ? PRESETS[pattern] : pattern;
      navigator.vibrate(resolved);
    }
  } catch {
    // ignore
  }
}
