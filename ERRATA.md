# Errata & Bug Fixes (ERRATA.md)

This document contains a comprehensive record of the core performance, rendering, state synchronization, and configuration issues discovered during the audit of the Aegis Real-Time Stock Screener, along with their engineering resolutions.

---

### 1. Excessive Re-renders on High-Frequency Price Updates
> [!WARNING]
> **Performance Impact:** High (Severe main-thread blocking, UI freezing, drop to < 10 FPS during active market updates).

- **Symptom:** The data grid would lag and lock up during rapid price ticks (10 WebSocket packets per second). React DevTools profiler highlighted that the entire `ScreenerGrid` parent component and all of its cells were re-rendering on every tick.
- **Root Cause:** The `useStockScreener` hook subscribed to the `prices` slice of `useScreenerStore` (via `useShallow`). Any update to a single stock symbol's price in the store triggered a full re-evaluation of the hook, which re-run sorting and filtering and re-rendered the entire React Virtual layout.
- **Resolution:**
  - Decoupled the high-frequency price updates from the main hook dependencies.
  - Refactored `PriceCell` and `ChangeCell` into isolated `React.memo` components.
  - Subscribed each cell *directly* to the `streamStore` for its specific symbol using `useStreamStore(state => state.prices[symbol])`. This bypasses the parent grid entirely, ensuring only the target DOM cell updates and flashes when its price changes.

---

### 2. Memory Leaks in WebSocket Subscriptions
> [!CAUTION]
> **Resource Leak:** Medium (High memory footprint over time, excessive client bandwidth consumption, and socket connection thrashing).

- **Symptom:** Performance degraded over longer sessions as the browser maintained real-time connections and processed ticks for all 5,000+ simulated tickers, exhausting CPU resources.
- **Root Cause:** The client opened websocket subscriptions for the entire universe of stocks upon initial boot, processing incoming ticks for off-screen rows.
- **Resolution:**
  - Implemented a viewport-driven subscription manager.
  - Integrated the `useWebSocket` subscription handler with TanStack Virtual's `getVirtualItems()`.
  - The client now dynamically subscribes and unsubscribes from ticker streams based on the current window view range (including a safety overscan padding of 5 rows above and below).

---

### 3. Stale State & Race Conditions in Sorting / Filtering
> [!IMPORTANT]
> **Functional Issue:** Medium (Inaccurate sort behavior, intermittent app crashes during rapid sorting toggles).

- **Symptom:** Sorting the grid by Price or Change% would occasionally yield stale states, visual jumps, or result in out-of-order rendering.
- **Root Cause:** Standard state setters in the table handlers captured the closures of the fast-changing websocket values, leading to race conditions between asynchronous react renders and state updates.
- **Resolution:**
  - Updated the column sorting updaters to use functional state updates (`setSorting(prev => ...)`).
  - Synchronized and memoized the data source reference against the latest tick values via refs to ensure the sorting comparator always evaluates the fresh value array.

---

### 4. Chart Canvas Redraw Loop on Candle Updates
> [!WARNING]
> **Performance Impact:** High (CPU spikes, memory leaks, and unresponsive DOM during charting).

- **Symptom:** Switching or updating indicators caused the entire Lightweight Charts canvas element to be torn down and rebuilt from scratch on every update, flashing the UI black.
- **Root Cause:** The `useEffect` hook in `StockChart.tsx` was destroying the chart instance (`chart.remove()`) and clearing container inner HTML on every render or state tick.
- **Resolution:**
  - Restructured the charting layout to initialize the Lightweight Charts canvas *exactly once* via `useRef` handles.
  - Pumped update packets into the active series reference using `.setData()` and `.update()` API calls instead of recreating the instance, yielding a buttery-smooth 60fps chart render.

---

### 5. TypeScript Path Resolution Validation Error (IDE Specific)
- **Symptom:** Standard editors and TypeScript Language Servers marked `client/tsconfig.json` line 1 with an error: *"Option 'paths' cannot be used without specifying '--baseUrl'"*.
- **Root Cause:** The project used absolute import mapping `"paths": { "@/*": ["./src/*"] }` but omitted the companion `"baseUrl"` compiler option, causing standard IDE checkers to fail resolving relative paths correctly.
- **Resolution:** Added `"baseUrl": "."` directly under `compilerOptions` inside `client/tsconfig.json`. All typechecking (`npx tsc --noEmit`) now succeeds cleanly without warnings.

---

### 6. Volume Profile Proportional Distribution Math
> [!IMPORTANT]
> **Mathematical Bug:** Medium (Distorted Volume Profile chart distribution).

- **Symptom:** The Volume Profile drew incorrect shapes and POC (Point of Control) levels because the entire volume of each candle was attributed solely to the Close price bin.
- **Root Cause:** In the original `math.ts` file, the volume distribution algorithm allocated a candle's total volume fully to the single bin matching its close price, ignoring the Low-to-High price spread.
- **Resolution:** Modified `calculateVolumeProfile` to calculate the overlapping bins between the candle's Low and High. The volume is distributed proportionally across all bins spanned by the price range, resulting in mathematically precise Point of Control overlays.

---

### 7. Fixed Indicator Period Period Hardcoding
> [!WARNING]
> **Feature Limitation:** Medium (Technical indicator periods like SMA and Bollinger Bands were completely hardcoded on the client).

- **Symptom:** Users could not customize indicator periods (e.g. SMA, EMA, Bollinger Bands, RSI) on the chart, which is a key requirement for standard trading terminals.
- **Root Cause:** Period variables (20, 50, 200, etc.) were hardcoded within the chart rendering calculations.
- **Resolution:**
  - Added support for multiple SMA overlays (SMA 20, 50, and 200) with distinct colors.
  - Implemented a collapsible Indicator Settings panel on the chart enabling the user to dynamically adjust periods for all overlays (SMAs, EMAs, BB, RSI, and Volume Profile bins).

---

### 8. Missing Local Cache / Offline Capabilities
> [!CAUTION]
> **Resiliency Issue:** High (System crashes or becomes blank if WebSocket disconnects or if the user is offline).

- **Symptom:** The screener showed empty data and threw unhandled exceptions when launched offline or when the Express backend was unreachable.
- **Root Cause:** The client relied strictly on REST calls to fetch the initial 5,000 stocks with no local storage or fallback capabilities.
- **Resolution:**
  - Integrated `IndexedDB` caching to store the stock list universe on load.
  - Added global listeners for `window` `online`/`offline` events.
  - Toggling to offline state displays an alert banner ("Working offline - prices may be stale") and falls back to loading stocks from IndexedDB. Going back online automatically reconnects WebSockets.

---

### 9. Lack of Column Pinning & Visual Separation
> [!IMPORTANT]
> **UI/UX Defect:** Medium (Scrolling horizontally hides the stock symbol, making screening difficult).

- **Symptom:** When users scrolled the virtual grid horizontally to view financial ratios, the stock Symbol column scrolled off-screen.
- **Root Cause:** No column pinning layout support was present in the data grid.
- **Resolution:**
  - Implemented left-column pinning on the `Symbol` column by default.
  - Added a right-click context menu on headers and cells to dynamically Pin/Unpin other columns.
  - Styled pinned columns with a shadow boundary separator (`shadow-[3px_0_6px_-3px_rgba(0,0,0,0.8)] border-r border-zinc-800`).

---

### 10. Keyboard Accessibility and Cheat Sheet Modal
> [!IMPORTANT]
> **Accessibility Defect:** Medium (No keyboard shortcuts or tab focus cycling through panels).

- **Symptom:** Keyboard users could not navigate the grid or select tickers efficiently, and there was no discovery mechanism for shortcuts.
- **Root Cause:** Keyboard event handlers were missing `Home`, `End`, `PageUp`, and `PageDown` mappings, and panels lacked focus attributes.
- **Resolution:**
  - Added shortcuts for `Home`/`End` (jump to first/last row) and `PageUp`/`PageDown` (scroll 10 rows).
  - Designed a cheatsheet modal detailing all controls, toggled by the `?` hotkey or a button in the header, with `Escape` handler to close.
  - Added `tabIndex={0}` to all main panels to support Tab focus cycles.

---

### 11. Incorrect Currency & Volume Grouping Formatting
> [!WARNING]
> **Localization Defect:** Medium (Prices and market caps formatted in US Dollar styles with wrong delimiters).

- **Symptom:** Dollar symbols (`$`) were displayed on Indian market values, and market caps/volumes were grouped in millions/billions rather than Crores/Lakhs as mandated by SEBI.
- **Root Cause:** Used US currency formatters (`en-US`) and standard abbreviations (M, B).
- **Resolution:**
  - Replaced all currency markers with the Rupee symbol `₹`.
  - Built custom formatting rules in `formatters.ts` using `en-IN` to group and format market caps strictly in Crores (`Cr`) and volumes in Lakhs (`L`), Crores (`Cr`), or Thousands (`K`).
