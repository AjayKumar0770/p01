"use client";

import React, { useEffect, useRef, useState, useMemo } from "react";
import { createChart, UTCTimestamp, CandlestickSeries, LineSeries } from "lightweight-charts";
import {
  Candle,
  calculateSMA,
  calculateEMA,
  calculateBollingerBands,
  calculateRSI,
  calculateVolumeProfile
} from "../lib/indicators/math";
import { Eye, EyeOff, BarChart3, LineChart, Settings } from "lucide-react";
import { useScreenerStore } from "../client-core";
import { formatVolume } from "../utils/formatters";

export default function StockChart({ symbol }: { symbol: string }) {
  const mainChartRef = useRef<HTMLDivElement>(null);
  const rsiChartRef = useRef<HTMLDivElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);

  // Toggle visibility states
  const [showSMA20, setShowSMA20] = useState(true);
  const [showSMA50, setShowSMA50] = useState(true);
  const [showSMA200, setShowSMA200] = useState(true);
  const [showEMA, setShowEMA] = useState(true);
  const [showBB, setShowBB] = useState(true);
  const [showVolProfile, setShowVolProfile] = useState(true);
  const [showTabularData, setShowTabularData] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  // Configurable parameters
  const [sma20Period, setSma20Period] = useState(20);
  const [sma50Period, setSma50Period] = useState(50);
  const [sma200Period, setSma200Period] = useState(200);
  const [emaShortPeriod, setEmaShortPeriod] = useState(12);
  const [emaLongPeriod, setEmaLongPeriod] = useState(26);
  const [bbPeriod, setBbPeriod] = useState(20);
  const [bbStdDev, setBbStdDev] = useState(2);
  const [rsiPeriod, setRsiPeriod] = useState(14);
  const [volBins, setVolBins] = useState(24);

  const [history, setHistory] = useState<Candle[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch candlestick history
  useEffect(() => {
    if (!symbol) return;
    let isMounted = true;
    const fetchHistory = async () => {
      await Promise.resolve(); // Push state update out of synchronous effect
      if (!isMounted) return;
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"}/api/stocks/${symbol}/history`);
        if (!res.ok) throw new Error("Candles request failed");
        const data = await res.json() as Candle[];
        if (isMounted) {
          setHistory(data);
          setIsLoading(false);
        }
      } catch (err) {
        console.error(err);
        if (isMounted) {
          setError("Failed to load candles history");
          setIsLoading(false);
        }
      }
    };
    fetchHistory();
    return () => { isMounted = false; };
  }, [symbol]);

  // Live WebSocket Tick Binding for Chart
  const livePrice = useScreenerStore((state) => state.prices[symbol]);

  // Combine history with latest live price delta tick
  const historyWithLiveTick = useMemo(() => {
    if (history.length === 0) return [];
    if (!livePrice) return history;

    const last = history[history.length - 1];
    const liveTime = new Date().toISOString().split("T")[0];

    const currentLiveCandle: Candle = {
      time: liveTime,
      open: last.time === liveTime ? last.open : last.close,
      high: last.time === liveTime ? Math.max(last.high, livePrice.price) : Math.max(last.close, livePrice.price),
      low: last.time === liveTime ? Math.min(last.low, livePrice.price) : Math.min(last.close, livePrice.price),
      close: livePrice.price,
      volume: last.time === liveTime ? last.volume : livePrice.volume
    };

    if (last.time === liveTime) {
      return [...history.slice(0, -1), currentLiveCandle];
    } else {
      return [...history, currentLiveCandle];
    }
  }, [history, livePrice]);

  const indicators = useMemo(() => {
    if (history.length === 0) return null;

    const sma20 = calculateSMA(history, sma20Period);
    const sma50 = calculateSMA(history, sma50Period);
    const sma200 = calculateSMA(history, sma200Period);
    const emaShort = calculateEMA(history, emaShortPeriod);
    const emaLong = calculateEMA(history, emaLongPeriod);
    const bb = calculateBollingerBands(history, bbPeriod, bbStdDev);
    const rsi = calculateRSI(history, rsiPeriod);
    const volProfile = calculateVolumeProfile(history, volBins);

    return { sma20, sma50, sma200, emaShort, emaLong, bb, rsi, volProfile };
  }, [history, sma20Period, sma50Period, sma200Period, emaShortPeriod, emaLongPeriod, bbPeriod, bbStdDev, rsiPeriod, volBins]);

  const chartApiRef = useRef<any>(null);
  const rsiApiRef = useRef<any>(null);
  const seriesRefs = useRef<any>({});

  useEffect(() => {
    if (isLoading || history.length === 0 || !mainChartRef.current || !rsiChartRef.current) return;

    mainChartRef.current.innerHTML = "";
    rsiChartRef.current.innerHTML = "";

    const themeColors = {
      background: "#18181b",
      grid: "#27272a",
      text: "#a1a1aa",
      upColor: "#10b981",
      downColor: "#ef4444",
      sma20Color: "#14b8a6",
      sma50Color: "#f59e0b",
      sma200Color: "#f43f5e",
      emaShortColor: "#3b82f6",
      emaLongColor: "#ec4899",
      bbMiddle: "#8b5cf6",
      bbLines: "rgba(139, 92, 246, 0.4)",
      rsiLine: "#06b6d4",
      rsiGuide: "#4b5563"
    };

    const mainChart = createChart(mainChartRef.current, {
      width: mainChartRef.current.clientWidth || 600,
      height: 320,
      layout: {
        background: { color: themeColors.background },
        textColor: themeColors.text
      },
      grid: {
        vertLines: { color: themeColors.grid },
        horzLines: { color: themeColors.grid }
      },
      timeScale: {
        borderColor: themeColors.grid,
        timeVisible: true
      }
    });

    chartApiRef.current = mainChart;

    const candleSeries = mainChart.addSeries(CandlestickSeries, {
      upColor: themeColors.upColor,
      downColor: themeColors.downColor,
      borderDownColor: themeColors.downColor,
      borderUpColor: themeColors.upColor,
      wickDownColor: themeColors.downColor,
      wickUpColor: themeColors.upColor
    });
    seriesRefs.current.candle = candleSeries;

    const rsiChart = createChart(rsiChartRef.current, {
      width: rsiChartRef.current.clientWidth || 600,
      height: 120,
      layout: {
        background: { color: themeColors.background },
        textColor: themeColors.text
      },
      grid: {
        vertLines: { color: themeColors.grid },
        horzLines: { color: themeColors.grid }
      },
      timeScale: {
        borderColor: themeColors.grid
      }
    });
    rsiApiRef.current = rsiChart;

    seriesRefs.current.rsi = rsiChart.addSeries(LineSeries, {
      color: themeColors.rsiLine,
      lineWidth: 2,
      title: `RSI ${rsiPeriod}`
    });

    seriesRefs.current.rsi30 = rsiChart.addSeries(LineSeries, { color: themeColors.rsiGuide, lineWidth: 1, lineStyle: 3 });
    seriesRefs.current.rsi70 = rsiChart.addSeries(LineSeries, { color: themeColors.rsiGuide, lineWidth: 1, lineStyle: 3 });

    mainChart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (range) {
        rsiChart.timeScale().setVisibleLogicalRange(range);
      }
    });

    rsiChart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (range) mainChart.timeScale().setVisibleLogicalRange(range);
    });

    const handleResize = () => {
      if (!mainChartRef.current || !rsiChartRef.current) return;
      mainChart.resize(mainChartRef.current.clientWidth, 320);
      rsiChart.resize(rsiChartRef.current.clientWidth, 120);
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      mainChart.remove();
      rsiChart.remove();
      chartApiRef.current = null;
      rsiApiRef.current = null;
      seriesRefs.current = {};
    };
  }, [isLoading, history.length, rsiPeriod]);

  useEffect(() => {
    if (!chartApiRef.current || historyWithLiveTick.length === 0) return;
    
    const themeColors = {
      sma20Color: "#14b8a6",
      sma50Color: "#f59e0b",
      sma200Color: "#f43f5e",
      emaShortColor: "#3b82f6",
      emaLongColor: "#ec4899",
      bbMiddle: "#8b5cf6",
      bbLines: "rgba(139, 92, 246, 0.4)"
    };

    if (seriesRefs.current.candle) {
      seriesRefs.current.candle.setData(
        historyWithLiveTick.map((c) => ({
          time: c.time as unknown as UTCTimestamp,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close
        }))
      );
    }

    // SMA 20
    if (showSMA20 && indicators?.sma20) {
      if (!seriesRefs.current.sma20) {
        seriesRefs.current.sma20 = chartApiRef.current.addSeries(LineSeries, {
          color: themeColors.sma20Color,
          lineWidth: 2,
          title: `SMA ${sma20Period}`
        });
      }
      seriesRefs.current.sma20.setData(indicators.sma20.map(p => ({ time: p.time as unknown as UTCTimestamp, value: p.value })));
    } else if (seriesRefs.current.sma20) {
      chartApiRef.current.removeSeries(seriesRefs.current.sma20);
      seriesRefs.current.sma20 = null;
    }

    // SMA 50
    if (showSMA50 && indicators?.sma50) {
      if (!seriesRefs.current.sma50) {
        seriesRefs.current.sma50 = chartApiRef.current.addSeries(LineSeries, {
          color: themeColors.sma50Color,
          lineWidth: 2,
          title: `SMA ${sma50Period}`
        });
      }
      seriesRefs.current.sma50.setData(indicators.sma50.map(p => ({ time: p.time as unknown as UTCTimestamp, value: p.value })));
    } else if (seriesRefs.current.sma50) {
      chartApiRef.current.removeSeries(seriesRefs.current.sma50);
      seriesRefs.current.sma50 = null;
    }

    // SMA 200
    if (showSMA200 && indicators?.sma200) {
      if (!seriesRefs.current.sma200) {
        seriesRefs.current.sma200 = chartApiRef.current.addSeries(LineSeries, {
          color: themeColors.sma200Color,
          lineWidth: 2,
          title: `SMA ${sma200Period}`
        });
      }
      seriesRefs.current.sma200.setData(indicators.sma200.map(p => ({ time: p.time as unknown as UTCTimestamp, value: p.value })));
    } else if (seriesRefs.current.sma200) {
      chartApiRef.current.removeSeries(seriesRefs.current.sma200);
      seriesRefs.current.sma200 = null;
    }

    // EMA Short & Long
    if (showEMA && indicators) {
      if (!seriesRefs.current.emaShort) {
        seriesRefs.current.emaShort = chartApiRef.current.addSeries(LineSeries, {
          color: themeColors.emaShortColor,
          lineWidth: 1.5,
          title: `EMA ${emaShortPeriod}`
        });
      }
      seriesRefs.current.emaShort.setData(indicators.emaShort.map(p => ({ time: p.time as unknown as UTCTimestamp, value: p.value })));

      if (!seriesRefs.current.emaLong) {
        seriesRefs.current.emaLong = chartApiRef.current.addSeries(LineSeries, {
          color: themeColors.emaLongColor,
          lineWidth: 1.5,
          title: `EMA ${emaLongPeriod}`
        });
      }
      seriesRefs.current.emaLong.setData(indicators.emaLong.map(p => ({ time: p.time as unknown as UTCTimestamp, value: p.value })));
    } else {
      if (seriesRefs.current.emaShort) {
        chartApiRef.current.removeSeries(seriesRefs.current.emaShort);
        seriesRefs.current.emaShort = null;
      }
      if (seriesRefs.current.emaLong) {
        chartApiRef.current.removeSeries(seriesRefs.current.emaLong);
        seriesRefs.current.emaLong = null;
      }
    }

    // Bollinger Bands
    if (showBB && indicators?.bb) {
      if (!seriesRefs.current.bbUpper) {
        seriesRefs.current.bbUpper = chartApiRef.current.addSeries(LineSeries, { color: themeColors.bbLines, lineWidth: 1, lineStyle: 1, title: `BB Upper (${bbPeriod}, ${bbStdDev})` });
        seriesRefs.current.bbMiddle = chartApiRef.current.addSeries(LineSeries, { color: themeColors.bbMiddle, lineWidth: 1, title: "BB Middle" });
        seriesRefs.current.bbLower = chartApiRef.current.addSeries(LineSeries, { color: themeColors.bbLines, lineWidth: 1, lineStyle: 1, title: "BB Lower" });
      }
      seriesRefs.current.bbUpper.setData(indicators.bb.map(p => ({ time: p.time as unknown as UTCTimestamp, value: p.upper })));
      seriesRefs.current.bbMiddle.setData(indicators.bb.map(p => ({ time: p.time as unknown as UTCTimestamp, value: p.middle })));
      seriesRefs.current.bbLower.setData(indicators.bb.map(p => ({ time: p.time as unknown as UTCTimestamp, value: p.lower })));
    } else {
      if (seriesRefs.current.bbUpper) {
        chartApiRef.current.removeSeries(seriesRefs.current.bbUpper);
        chartApiRef.current.removeSeries(seriesRefs.current.bbMiddle);
        chartApiRef.current.removeSeries(seriesRefs.current.bbLower);
        seriesRefs.current.bbUpper = null;
        seriesRefs.current.bbMiddle = null;
        seriesRefs.current.bbLower = null;
      }
    }

    // RSI
    if (seriesRefs.current.rsi && indicators?.rsi) {
      seriesRefs.current.rsi.setData(indicators.rsi.map(p => ({ time: p.time as unknown as UTCTimestamp, value: p.value })));
    }

    if (seriesRefs.current.rsi30) {
      seriesRefs.current.rsi30.setData(historyWithLiveTick.map(c => ({ time: c.time as unknown as UTCTimestamp, value: 30 })));
    }
    if (seriesRefs.current.rsi70) {
      seriesRefs.current.rsi70.setData(historyWithLiveTick.map(c => ({ time: c.time as unknown as UTCTimestamp, value: 70 })));
    }

    let rafId: number | null = null;
    const drawVolumeProfile = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const canvas = overlayCanvasRef.current;
        if (!canvas || !mainChartRef.current || !showVolProfile) {
          if (canvas) {
            const ctx = canvas.getContext("2d");
            if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
          }
          return;
        }

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.width = mainChartRef.current.clientWidth;
        canvas.height = 320;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const range = chartApiRef.current.timeScale().getVisibleLogicalRange();
        let visibleData = historyWithLiveTick;
        if (range) {
          const startIdx = Math.max(0, Math.floor(range.from));
          const endIdx = Math.min(historyWithLiveTick.length - 1, Math.ceil(range.to));
          if (startIdx <= endIdx) {
            visibleData = historyWithLiveTick.slice(startIdx, endIdx + 1);
          }
        }

        if (visibleData.length === 0) return;
        const volProfile = calculateVolumeProfile(visibleData, volBins);
        const { bins } = volProfile;

        const maxVol = Math.max(...bins.map(b => b.volume));
        const profileWidth = canvas.width * 0.25;

        bins.forEach((bin) => {
          const yMin = seriesRefs.current.candle.priceToCoordinate(bin.priceMin);
          const yMax = seriesRefs.current.candle.priceToCoordinate(bin.priceMax);

          if (yMin === null || yMax === null) return;

          const height = Math.abs(yMax - yMin);
          const y = Math.min(yMin, yMax);
          const width = (bin.volume / maxVol) * profileWidth;

          ctx.fillStyle = bin.isPoc ? "rgba(245, 158, 11, 0.4)" : "rgba(161, 161, 170, 0.15)";
          ctx.strokeStyle = bin.isPoc ? "rgba(245, 158, 11, 0.8)" : "rgba(161, 161, 170, 0.3)";
          ctx.lineWidth = 1;

          ctx.fillRect(10, y, width, height);
          ctx.strokeRect(10, y, width, height);

          if (bin.isPoc) {
            ctx.fillStyle = "#f59e0b";
            ctx.font = "10px sans-serif";
            ctx.fillText(`POC: ₹${((bin.priceMin + bin.priceMax)/2).toFixed(2)}`, width + 15, y + height/2 + 3);
          }
        });
      });
    };

    drawVolumeProfile();
    const handleRangeChange = () => drawVolumeProfile();
    chartApiRef.current.timeScale().subscribeVisibleLogicalRangeChange(handleRangeChange);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (chartApiRef.current) {
        chartApiRef.current.timeScale().unsubscribeVisibleLogicalRangeChange(handleRangeChange);
      }
    };
  }, [historyWithLiveTick, showSMA20, showSMA50, showSMA200, showEMA, showBB, showVolProfile, indicators, sma20Period, sma50Period, sma200Period, emaShortPeriod, emaLongPeriod, bbPeriod, bbStdDev, volBins]);

  if (isLoading) {
    return (
      <div className="flex h-[450px] w-full flex-col items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-400">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-amber-500 border-t-transparent"></div>
        <p className="mt-4 text-sm font-medium">Recompiling Indicator Channels...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-[450px] w-full items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-red-400">
        <p className="text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-4 shadow-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <span className="bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded text-sm font-mono border border-amber-500/20">{symbol}</span>
            Technical Indicator Synchronizer
          </h2>
          <p className="text-xs text-zinc-400">Continuous canvas charting overlays & raw momentum evaluation</p>
        </div>

        {/* Toggles */}
        <div className="flex flex-wrap gap-2 text-xs">
          <button
            onClick={() => setShowSMA20(!showSMA20)}
            aria-label={showSMA20 ? "Hide 20 SMA" : "Show 20 SMA"}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition ${
              showSMA20
                ? "bg-teal-500/10 border-teal-500/30 text-teal-400"
                : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800"
            }`}
          >
            {showSMA20 ? <Eye className="h-3 w-3" aria-hidden="true" /> : <EyeOff className="h-3 w-3" aria-hidden="true" />}
            SMA {sma20Period}
          </button>
          <button
            onClick={() => setShowSMA50(!showSMA50)}
            aria-label={showSMA50 ? "Hide SMA" : "Show SMA"}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition ${
              showSMA50
                ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800"
            }`}
          >
            {showSMA50 ? <Eye className="h-3 w-3" aria-hidden="true" /> : <EyeOff className="h-3 w-3" aria-hidden="true" />}
            SMA {sma50Period}
          </button>
          <button
            onClick={() => setShowSMA200(!showSMA200)}
            aria-label={showSMA200 ? "Hide 200 SMA" : "Show 200 SMA"}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition ${
              showSMA200
                ? "bg-rose-500/10 border-rose-500/30 text-rose-400"
                : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800"
            }`}
          >
            {showSMA200 ? <Eye className="h-3 w-3" aria-hidden="true" /> : <EyeOff className="h-3 w-3" aria-hidden="true" />}
            SMA {sma200Period}
          </button>
          <button
            onClick={() => setShowEMA(!showEMA)}
            aria-label={showEMA ? "Hide EMA" : "Show EMA"}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition ${
              showEMA
                ? "bg-blue-500/10 border-blue-500/30 text-blue-400"
                : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800"
            }`}
          >
            {showEMA ? <Eye className="h-3 w-3" aria-hidden="true" /> : <EyeOff className="h-3 w-3" aria-hidden="true" />}
            EMA {emaShortPeriod}/{emaLongPeriod}
          </button>
          <button
            onClick={() => setShowBB(!showBB)}
            aria-label={showBB ? "Hide Bollinger Bands" : "Show Bollinger Bands"}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition ${
              showBB
                ? "bg-violet-500/10 border-violet-500/30 text-violet-400"
                : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800"
            }`}
          >
            {showBB ? <Eye className="h-3 w-3" aria-hidden="true" /> : <EyeOff className="h-3 w-3" aria-hidden="true" />}
            BB
          </button>
          <button
            onClick={() => setShowVolProfile(!showVolProfile)}
            aria-label={showVolProfile ? "Hide Volume Profile" : "Show Volume Profile"}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition ${
              showVolProfile
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800"
            }`}
          >
            {showVolProfile ? <Eye className="h-3 w-3" aria-hidden="true" /> : <EyeOff className="h-3 w-3" aria-hidden="true" />}
            Vol Profile
          </button>
          <button
            onClick={() => setShowTabularData(!showTabularData)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold transition ${
              showTabularData
                ? "bg-white/10 border-white/20 text-white"
                : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800"
            }`}
            aria-label="Toggle screen reader accessible historical table"
          >
            {showTabularData ? <LineChart className="h-3 w-3" aria-hidden="true" /> : <BarChart3 className="h-3 w-3" aria-hidden="true" />}
            Tabular View (Accessible)
          </button>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold transition ${
              showSettings
                ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800"
            }`}
            aria-label="Toggle settings panel"
          >
            <Settings className="h-3.5 w-3.5" />
            Config
          </button>
        </div>
      </div>

      {/* Collapsible Settings Grid */}
      {showSettings && (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl text-[11px] text-zinc-400">
          <div>
            <label className="block text-zinc-300 font-semibold mb-1">SMA 20 Period</label>
            <input
              type="number"
              value={sma20Period}
              onChange={(e) => setSma20Period(Math.max(1, parseInt(e.target.value) || 20))}
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-white text-[11px] font-mono focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-zinc-300 font-semibold mb-1">SMA 50 Period</label>
            <input
              type="number"
              value={sma50Period}
              onChange={(e) => setSma50Period(Math.max(1, parseInt(e.target.value) || 50))}
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-white text-[11px] font-mono focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-zinc-300 font-semibold mb-1">SMA 200 Period</label>
            <input
              type="number"
              value={sma200Period}
              onChange={(e) => setSma200Period(Math.max(1, parseInt(e.target.value) || 200))}
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-white text-[11px] font-mono focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-zinc-300 font-semibold mb-1">EMA Short</label>
            <input
              type="number"
              value={emaShortPeriod}
              onChange={(e) => setEmaShortPeriod(Math.max(1, parseInt(e.target.value) || 12))}
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-white text-[11px] font-mono focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-zinc-300 font-semibold mb-1">EMA Long</label>
            <input
              type="number"
              value={emaLongPeriod}
              onChange={(e) => setEmaLongPeriod(Math.max(1, parseInt(e.target.value) || 26))}
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-white text-[11px] font-mono focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-zinc-300 font-semibold mb-1">BB Period</label>
            <input
              type="number"
              value={bbPeriod}
              onChange={(e) => setBbPeriod(Math.max(1, parseInt(e.target.value) || 20))}
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-white text-[11px] font-mono focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-zinc-300 font-semibold mb-1">BB StdDev</label>
            <input
              type="number"
              step="0.1"
              value={bbStdDev}
              onChange={(e) => setBbStdDev(Math.max(0.1, parseFloat(e.target.value) || 2))}
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-white text-[11px] font-mono focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-zinc-300 font-semibold mb-1">RSI Period</label>
            <input
              type="number"
              value={rsiPeriod}
              onChange={(e) => setRsiPeriod(Math.max(1, parseInt(e.target.value) || 14))}
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-white text-[11px] font-mono focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-zinc-300 font-semibold mb-1">Vol Profile Bins</label>
            <input
              type="number"
              value={volBins}
              onChange={(e) => setVolBins(Math.max(5, parseInt(e.target.value) || 24))}
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-white text-[11px] font-mono focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>
      )}

      <div className="relative">
        <div className={`space-y-2 ${showTabularData ? "sr-only" : ""}`}>
          <div className="relative h-[320px] w-full" ref={mainChartRef} />
          {showVolProfile && (
            <canvas
              ref={overlayCanvasRef}
              className="absolute top-0 left-0 pointer-events-none z-10"
              style={{ height: 320 }}
            />
          )}
          <div className="h-[120px] w-full" ref={rsiChartRef} />
        </div>

        {showTabularData && (
          <div className="h-[448px] overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-900 p-2 font-mono text-xs text-zinc-300">
            <table className="w-full text-left border-collapse" aria-label="Historical metrics data table">
              <caption className="text-left py-1 text-zinc-400 font-bold block">Historical metrics log (latest 30 days)</caption>
              <thead>
                <tr className="border-b border-zinc-800 bg-zinc-950 text-zinc-400 uppercase tracking-wider text-[10px]">
                  <th scope="col" className="p-2">Date</th>
                  <th scope="col" className="p-2">Open</th>
                  <th scope="col" className="p-2">High</th>
                  <th scope="col" className="p-2">Low</th>
                  <th scope="col" className="p-2">Close</th>
                  <th scope="col" className="p-2">Volume</th>
                  <th scope="col" className="p-2">RSI ({rsiPeriod})</th>
                </tr>
              </thead>
              <tbody>
                {historyWithLiveTick
                  .slice(-30)
                  .reverse()
                  .map((candle, idx) => {
                    const rsiVal = indicators?.rsi?.find(r => r.time === candle.time)?.value;
                    return (
                      <tr key={idx} className="border-b border-zinc-800/50 hover:bg-zinc-950/40">
                        <td className="p-2 text-zinc-400">{candle.time}</td>
                        <td className="p-2">₹{candle.open.toFixed(2)}</td>
                        <td className="p-2 text-emerald-500">₹{candle.high.toFixed(2)}</td>
                        <td className="p-2 text-rose-500">₹{candle.low.toFixed(2)}</td>
                        <td className="p-2 font-semibold">₹{candle.close.toFixed(2)}</td>
                        <td className="p-2 text-zinc-400">{formatVolume(candle.volume)}</td>
                        <td className="p-2 text-cyan-400">
                          {rsiVal !== undefined ? rsiVal.toFixed(2) : "N/A"}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
