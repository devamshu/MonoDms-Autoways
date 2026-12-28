/** The one shadow for things that float; fields rely on their border. */
export const softShadow = {
  shadowColor: "rgba(16, 24, 40, 0.08)",
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 1,
  shadowRadius: 8,
  elevation: 2,
} as const;
