"use client";

import { useEffect, useRef } from "react";
import {
  createChart,
  createSeriesMarkers,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  LineStyle,
  type IChartApi,
  type SeriesMarker,
  type Time,
} from "lightweight-charts";
import { C, MONO } from "@/lib/theme";
import type { DailyBar, EarningsInfo } from "@/lib/types";
import { macdSeries, rsiSeries, vwapSeries } from "@/lib/indicators";

export type ChartStudies = { vwap: boolean; macd: boolean; rsi: boolean };

/* Candlestick chart with volume histogram and opt-in studies.
   VWAP overlays the price pane; MACD and RSI open their own panes below. */
export function CandleChart({
  bars,
  studies,
  intrinsic,
  week52High,
  week52Low,
  earnings,
}: {
  bars: DailyBar[];
  studies: ChartStudies;
  intrinsic: number;
  week52High: number;
  week52Low: number;
  earnings?: EarningsInfo;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);

  const height = 340 + (studies.macd ? 110 : 0) + (studies.rsi ? 110 : 0);

  useEffect(() => {
    const el = mountRef.current;
    if (!el || !bars.length) return;

    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { color: "transparent" },
        textColor: C.muted,
        fontFamily: MONO,
        fontSize: 10,
        panes: { separatorColor: C.border, enableResize: false },
      },
      grid: {
        vertLines: { color: C.grid },
        horzLines: { color: C.grid },
      },
      rightPriceScale: { borderColor: C.border },
      timeScale: { borderColor: C.border, rightOffset: 4 },
      crosshair: {
        vertLine: { color: C.muted, labelBackgroundColor: C.panelSoft },
        horzLine: { color: C.muted, labelBackgroundColor: C.panelSoft },
      },
    });
    chartRef.current = chart;

    // price pane: candles + volume underlay + reference lines
    const candles = chart.addSeries(CandlestickSeries, {
      upColor: C.green,
      downColor: C.red,
      wickUpColor: C.green,
      wickDownColor: C.red,
      borderVisible: false,
    });
    // whitespace extension lets the upcoming earnings flag render beyond the last bar
    const candleData: Parameters<typeof candles.setData>[0] = bars.map((b) => ({
      time: b.date,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
    }));
    const nextEarnings = earnings?.next;
    if (nextEarnings && nextEarnings > bars[bars.length - 1].date) {
      const cursor = new Date(bars[bars.length - 1].date + "T00:00:00Z");
      const end = new Date(nextEarnings + "T00:00:00Z");
      while (cursor < end) {
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        const day = cursor.getUTCDay();
        if (day !== 0 && day !== 6) candleData.push({ time: cursor.toISOString().slice(0, 10) });
      }
    }
    candles.setData(candleData);

    // earnings flags: past dates on record + the next scheduled date
    const barDates = new Set(bars.map((b) => b.date));
    const markers: SeriesMarker<Time>[] = (earnings?.dates || [])
      .filter((d) => barDates.has(d))
      .map((d) => ({
        time: d as Time,
        position: "belowBar" as const,
        color: C.muted,
        shape: "square" as const,
        text: "E",
        size: 0.6,
      }));
    if (nextEarnings && candleData.some((c) => c.time === nextEarnings)) {
      // markers snap to the nearest bar that has data, so a future date needs its own point
      const flag = chart.addSeries(LineSeries, {
        color: "transparent",
        lastValueVisible: false,
        priceLineVisible: false,
        crosshairMarkerVisible: false,
      });
      flag.setData([{ time: nextEarnings, value: bars[bars.length - 1].close }]);
      createSeriesMarkers(flag, [
        {
          time: nextEarnings as Time,
          position: "inBar",
          color: C.amber,
          shape: "square",
          text: `E ${nextEarnings.slice(5)}`,
          size: 0.8,
        },
      ]);
    }
    if (markers.length) createSeriesMarkers(candles, markers);

    const volume = chart.addSeries(HistogramSeries, {
      priceScaleId: "vol",
      priceFormat: { type: "volume" },
      lastValueVisible: false,
      priceLineVisible: false,
    });
    chart.priceScale("vol").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    volume.setData(
      bars.map((b) => ({
        time: b.date,
        value: b.volume,
        color: b.close >= b.open ? "rgba(46, 219, 138, 0.35)" : "rgba(255, 77, 94, 0.35)",
      }))
    );

    const refLine = (price: number, color: string, title: string) =>
      price > 0 &&
      candles.createPriceLine({
        price,
        color,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: false,
        title,
      });
    refLine(week52High, C.green, "52W H");
    refLine(week52Low, C.red, "52W L");
    refLine(intrinsic, "#5BA8FF", "INTRINSIC");

    if (studies.vwap) {
      const vwap = chart.addSeries(LineSeries, {
        color: C.amber,
        lineWidth: 2,
        lastValueVisible: false,
        priceLineVisible: false,
        crosshairMarkerVisible: false,
      });
      vwap.setData(vwapSeries(bars));
    }

    let paneIndex = 1;
    if (studies.macd) {
      const { macd, signal, hist } = macdSeries(
        bars,
        "rgba(46, 219, 138, 0.6)",
        "rgba(255, 77, 94, 0.6)"
      );
      const histSeries = chart.addSeries(
        HistogramSeries,
        { lastValueVisible: false, priceLineVisible: false },
        paneIndex
      );
      histSeries.setData(hist);
      const macdLine = chart.addSeries(
        LineSeries,
        { color: C.amber, lineWidth: 2, lastValueVisible: false, priceLineVisible: false },
        paneIndex
      );
      macdLine.setData(macd);
      const signalLine = chart.addSeries(
        LineSeries,
        { color: C.text, lineWidth: 1, lastValueVisible: false, priceLineVisible: false },
        paneIndex
      );
      signalLine.setData(signal);
      paneIndex++;
    }

    if (studies.rsi) {
      const rsi = chart.addSeries(
        LineSeries,
        { color: C.amber, lineWidth: 2, lastValueVisible: false, priceLineVisible: false },
        paneIndex
      );
      rsi.setData(rsiSeries(bars));
      rsi.createPriceLine({
        price: 70,
        color: C.red,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: false,
        title: "70",
      });
      rsi.createPriceLine({
        price: 30,
        color: C.green,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: false,
        title: "30",
      });
    }

    // price pane gets the lion's share of the height
    try {
      const panes = chart.panes();
      if (panes.length > 1) panes[0].setStretchFactor(3);
    } catch {
      /* pane sizing is cosmetic — ignore if API shifts */
    }

    // fitContent() anchors to the last candle, which would hide the future earnings flag
    chart
      .timeScale()
      .setVisibleLogicalRange({ from: 0, to: candleData.length + (nextEarnings ? 16 : 3) });

    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, [bars, studies.vwap, studies.macd, studies.rsi, intrinsic, week52High, week52Low, earnings]);

  return <div ref={mountRef} style={{ width: "100%", height }} />;
}
