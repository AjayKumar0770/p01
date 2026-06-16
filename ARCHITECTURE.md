# Project Architecture (ARCHITECTURE.md)

## Component Hierarchy
- **ScreenerGrid**: The main table component utilizing `@tanstack/react-table` and `@tanstack/react-virtual` to display and virtualize the list of stocks efficiently.
  - **Column Pinning**: Symbol is pinned left by default. Headers and cells listen for right-click events to trigger a context menu for pinning/unpinning other columns dynamically, utilizing calculated offsets and visual shadow boundaries.
  - **Keyboard Navigation**: Captures directional keys (`Arrow` keys), row jumping (`Home` / `End`), and page scrolling (`PageUp` / `PageDown` by 10 rows).
  - **PriceCell**: A memoized sub-component for rendering live price updates with 300ms flash animations (green for price up, red for price down).
  - **ChangeCell**: A memoized sub-component for rendering live percentage changes.
- **FilterPanel**: Manages, parses, and displays active screening filters and presets for the screener.
- **StockChart**: Renders high-performance canvas-based TradingView lightweight charts for individual selected stocks.
  - **Indicators**: Draws SMA 20, SMA 50, and SMA 200 overlays using separate color-coded line series.
  - **Indicator Settings Panel**: A collapsible configurations panel allowing users to adjust periods for SMA, EMA, Bollinger Bands, RSI, and Volume Profile bins.
- **StockDetails**: Displays detailed financial statistics, ratios, and balance sheet tables of the selected stock.
- **Cheatsheet Modal**: A discoverable keyboard shortcuts modal triggered by the `?` hotkey or the header shortcuts button, with built-in accessibility focus and Escape closing handlers.

---

## Zustand State Management Data Flows
- **`uiStore` (`useUIStore`)**: Manages general UI state including the `selectedSymbol`, `columnVisibility`, and `sorting` preferences. Updates here trigger re-renders only in affected UI components.
- **`streamStore` (`useStreamStore`)**: Manages high-frequency live price updates from WebSockets. Optimized for extreme performance so that `PriceCell` and `ChangeCell` subscribe directly to a single symbol's price in the store, bypassing parent container re-renders entirely.
- **Offline Slice & Database Cache**:
  - **`indexedDB.ts`**: Implements a client-side database caching layer that stores the 5,000+ stock list universe.
  - **`isOffline` State**: Listens to global window `online`/`offline` browser events. If offline, the core store falls back to `IndexedDB` cached records to populate the screener. Going online triggers an immediate reconnect to the WebSocket tick server.

---

## Technology Decision Logs
- **Next.js (App Router)**: Selected for modern React server-side rendering, routing structure, and quick production bundling.
- **Zustand over Redux**: Chosen for minimal boilerplate and its lightweight capability to handle high-frequency transient state updates efficiently, which is critical for the continuous WebSocket stream.
- **TanStack Virtual**: Essential architectural choice for rendering 5,000+ stock records. By only rendering elements inside the user's viewport, it keeps DOM node counts low and scrolling fluid at 60 FPS.
- **TanStack Table**: A headless UI approach gives complete flexibility to style the complex data grid with CSS/Tailwind without being locked into a specific component library design.
- **IndexedDB for Offline Fallback**: Replaced standard in-memory caching with IndexedDB, ensuring that the application remains fully functional even in complete network isolation or server down times.
- **Indian Locale Formatting (`en-IN`)**: Handled price and market capitalization values using strict Rupee prefixing (`₹`) and Lakh/Crore grouping standards mandated by SEBI guidelines rather than standard Western formatting.

