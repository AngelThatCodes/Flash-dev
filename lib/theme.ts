/* FLASH terminal palette — do not drift toward a generic dashboard look */
export const C = {
  bg: "#0A0E12",
  panel: "#10161D",
  panelSoft: "#0D1319",
  border: "#1E2933",
  amber: "#FFB300",
  amberDim: "#8A6400",
  green: "#2EDB8A",
  red: "#FF4D5E",
  text: "#D8E0E8",
  muted: "#66788A",
  grid: "#16202B",
};

export const MONO =
  "'IBM Plex Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

export const fmt = (n: number | null | undefined, d = 2) =>
  n === null || n === undefined || isNaN(n)
    ? "—"
    : "$" +
      Number(n).toLocaleString("en-US", {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      });

export const pct = (n: number | null | undefined) =>
  n === null || n === undefined || isNaN(n)
    ? "—"
    : `${n > 0 ? "+" : ""}${Number(n).toFixed(1)}%`;
