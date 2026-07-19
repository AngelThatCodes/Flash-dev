"use client";

import { useEffect, useRef } from "react";
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  LineStyle,
  type IChartApi,
} from "lightweight-charts";
import { C, MONO } from "@/lib/theme";
import type { DailyBar } from "@/lib/types";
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
}: {
  bars: DailyBar[];
  studies: ChartStudies;
  intrinsic: number;
  week52High: number;
  week52Low: number;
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
    candles.setData(
      bars.map((b) => ({ time: b.date, open: b.open, high: b.high, low: b.low, close: b.close }))
    );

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

    chart.timeScale().fitContent();

    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, [bars, studies.vwap, studies.macd, studies.rsi, intrinsic, week52High, week52Low]);

  return <div ref={mountRef} style={{ width: "100%", height }} />;
}
