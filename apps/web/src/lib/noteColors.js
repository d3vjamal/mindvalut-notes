export const NOTE_COLORS = [
  { name: "Default", color: "transparent", darkColor: "transparent" },
  { name: "Red", color: "#f28b82", darkColor: "#5c2b29" },
  { name: "Orange", color: "#fbbc04", darkColor: "#614a19" },
  { name: "Yellow", color: "#fff475", darkColor: "#635d19" },
  { name: "Green", color: "#ccff90", darkColor: "#345920" },
  { name: "Teal", color: "#a7ffeb", darkColor: "#16504b" },
  { name: "Blue", color: "#cbf0f8", darkColor: "#2d555e" },
  { name: "Dark Blue", color: "#aecbfa", darkColor: "#1e3a5f" },
  { name: "Purple", color: "#d7aefb", darkColor: "#42275e" },
  { name: "Pink", color: "#fdcfe8", darkColor: "#5b2245" },
  { name: "Brown", color: "#e6c9a8", darkColor: "#442f19" },
  { name: "Gray", color: "#e8eaed", darkColor: "#3c3f43" },
];

export function noteBackground(color, isDark) {
  if (!color || color === 'transparent') return undefined;
  if (!isDark) return color;
  return NOTE_COLORS.find(c => c.color === color || c.darkColor === color)?.darkColor ?? color;
}
