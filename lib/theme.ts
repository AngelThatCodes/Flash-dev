/* FLASH terminal palette — black + deep teal, flowing-wave backdrop.
   Keep the terminal feel: mono font, hard panel edges, dim muted labels. */
export const C = {
  bg: "#040807",
  panel: "#0A1412",
  panelSoft: "#081210",
  border: "#16332E",
  amber: "#19C6AC", // primary accent (teal — key name kept to avoid churn)
  amberDim: "#0B5F52",
  green: "#2EDB8A",
  red: "#FF4D5E",
  text: "#D9E6E2",
  muted: "#5F7A73",
  grid: "#0E211D",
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
