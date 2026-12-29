# IndusXR Field — Project Document

## Abstract

IndusXR Field is an industrial machine maintenance platform comprising a web application, an Android-first Expo/React Native mobile app, and an Express/MongoDB/Socket.IO backend. It gives field technicians mobile access to machine records, live telemetry, maintenance history, safety-gated procedures, QR scanning, and admin-approved machine management. The solution adds an interactive 3D machine viewer on the mobile machine-detail screen by embedding the existing Three.js viewer through `react-native-webview`, with the backend exposing `/mobile-viewer` for the built viewer bundle and `/assets` for GLB models and HDRI environment assets. A rear-camera AR overlay screen places the selected 3D machine model over live camera video with X-ray, exploded view, spin, scale, and reset controls. Offline mode supports read-only cached data with timestamps while all write operations remain server-dependent, and safety is enforced through server-side safety gates, one active maintenance session per machine via an atomic lock, and ownership/admin permission checks. The system retains the light visual language, website routes, backend contracts, `/fixes`, Socket.IO telemetry, and existing safety behavior.

---

## Problem Statement

Field technicians inspect and repair machines away from desktop workstations and often need machine identity, manuals, maintenance history, safety procedures, and live readings at the machine location. Plant and field environments may have weak or intermittent connectivity, so mobile workflows must show usable cached information without allowing unsafe or conflicting writes. The existing web and 3D experience was not available as a practical mobile workflow, and duplicating the 3D implementation for mobile would increase maintenance cost and visual drift. Technicians need fast machine lookup through QR labels or manual ID entry instead of navigating desktop-oriented screens, while maintenance procedures must prevent completion of safety-critical steps without required verification. Multiple users must not accidentally start duplicate maintenance sessions on the same machine, and conflict states must be recoverable. Mobile users also need a clear AR-style visual alignment preview without requiring a separate native AR application or modifying maintenance records from the AR view, and the mobile app must operate securely with token-based authentication, no secrets exposed to the WebView or AsyncStorage, and explicit production URL validation.

---

## Architecture (Solution Provided)

- **Client layer — Web app:** React + Vite application retained for dashboard, fleet views, 3D digital twin, `/fixes`, procedures, and admin workflows.
- **Client layer — Mobile app:** Expo SDK 58 + React Native + TypeScript app with Expo Router, light theme, QR scanner, camera overlay screen, and read-only offline cache.
- **Shared 3D viewer:** The existing Vite/Three.js viewer is reused inside the mobile app through `react-native-webview`, avoiding a second 3D implementation.
- **Backend layer:** Express REST API under `/api` with JWT authentication, Socket.IO telemetry, safety gates, maintenance session locking, and static asset mounts.
- **Data layer:** MongoDB stores users, machines, procedures, guides, maintenance sessions, and telemetry-related records; the assets directory stores GLB models and HDRI files.
- **Realtime layer:** Socket.IO pushes live telemetry; mobile reconnects and foreground transitions refetch REST snapshots to reconcile missed events.
- **Security boundary:** JWT/user data uses SecureStore; AsyncStorage holds only cached read data and non-secret active-session pointers; no JWT is passed into the WebView.
- **Offline boundary:** Cached reads remain available offline; login, registration, procedure writes, fault resolution, machine registration/deletion, and lock release require the backend.
- **AR scope:** Current AR is a rear-camera overlay preview using `expo-camera` behind a transparent WebGL viewer; it is client-side/read-only and is not depth-tracked ARCore/ARKit world AR.

```mermaid
flowchart LR
  subgraph CLIENT["Client Layer"]
    subgraph WEB["Web App — React + Vite"]
      W1["Dashboard & Fleet Views"]
      W2["Fixes Catalog (/fixes)"]
      W3["3D Digital Twin Viewer"]
      W4["Safety-Gated Procedures"]
    end

    subgraph MOBILE["IndusXR Field — Expo + React Native"]
      M1["Auth, Fleet, Fixes, History & Admin"]
      M2["Machine Detail"]
      M3["3D Viewer WebView<br/>Orbit / X-Ray / Exploded / Parts"]
      M4["AR Camera Overlay<br/>Scale / Spin / Reset"]
      M5["SecureStore + AsyncStorage<br/>Read-Only Offline Cache"]
      M6["QR Scanner + Manual Lookup"]
    end
  end

  subgraph SERVER["Backend Layer — Node.js + Express"]
    API["REST API (/api)<br/>Auth, Machines, Telemetry, Maintenance, Unity"]
    WS["Socket.IO<br/>Live Telemetry"]
    SAFE["Safety Gates & Atomic Session Lock<br/>One Active Maintenance Session per Machine"]
    STATIC["Static Asset Mounts<br/>/mobile-viewer & /assets"]
    SIM["Telemetry Simulator"]
  end

  DB[("MongoDB")]
  ASSETS[("GLB Models & HDRI Assets")]

  MOBILE -->|"HTTPS REST + JWT<br/>(LAN HTTP opt-in for local test)"| API
  MOBILE <-->|"WSS Live Telemetry"| WS
  MOBILE -->|"Load Viewer + GLB/HDRI"| STATIC
  WEB --> API
  WEB <--> WS
  WEB --> STATIC
  API --> SAFE
  API --> DB
  WS --> DB
  SIM --> WS
  SIM --> DB
  STATIC --> ASSETS
  M5 -.->|"Cached reads only when offline"| M1
```

---

## Outputs Achieved

### Product Outputs

- Mobile v1 flows implemented: technician login/registration, dashboard with live socket status, fleet search/filter, QR scan with manual lookup, machine detail, fixes catalog, maintenance history, profile, and admin machine management.
- Machine-detail 3D card implemented with orbit/pinch interaction, X-ray mode, exploded view, and selectable parts.
- AR camera-overlay screen implemented with rear-camera preview, 3D model overlay, X-ray, exploded view, spin toggle, scale controls, reset, and permission fallback actions.
- Backend static mounts added for the mobile viewer and machine assets without exposing environment or source files.
- Production configuration guard added: non-development builds reject plain HTTP unless the explicit local LAN test opt-in is set.
- Offline read-only behavior and cache clearing on logout retained; no offline write queue was introduced.
- Existing website and backend safety behavior preserved.

### Verification Outputs

- Mobile test suite: **11 suites, 91 tests passed**.
- Mobile TypeScript check: **passed**.
- Expo Doctor: **20/20 checks passed**.
- Expo export check: Android and iOS production JavaScript bundles exported successfully.
- Frontend production build: **passed**.
- Backend safety contract harness: **passed** after fixing the stale `latest-dev-session` cache issue in `backend/src/routes/unityRoutes.js`.
- Local backend verification: `/api/health`, `/mobile-viewer/`, viewer JavaScript bundle, and GLB model endpoint returned HTTP 200; path traversal checks returned 404.
- Security review: one critical stale-cache finding identified and fixed; follow-up review pass completed clean.

### Build & Documentation Outputs

- Android test APK built successfully: package `io.indusxr.field`, release assembly, debug-signed for local testing.
- Test APK size: **124,480,453 bytes**.
- Embedded bundle verified to include the mobile viewer, 3D machine card, AR screen, and `react-native-webview` package.
- Test APK backup available at: `C:\ixm\m\android\app\build\outputs\apk\release\app-release.apk`.
- Updated documentation: root `README.md`, `mobile/README.md`, and handoff plan `REMAINING_WORK.md`.

### Current Release Status and Boundaries

- Current status: **APK-build verified — not field-ready or store-ready**.
- No physical Android device acceptance run has been completed yet for camera permissions, WebView WebGL rendering, touch gestures, LAN login, live telemetry, offline behavior, safety procedures, or AR overlay alignment.
- iOS remains unverified because no macOS/Xcode/device run was completed.
- Current AR is a camera-overlay preview, not depth-tracked ARCore/ARKit world AR.
- No production HTTPS backend, release signing, store submission, production OTA channel, or physical-device acceptance record exists yet.
- Feature branch `feat/indusxr-field-mobile` remains unmerged; physical acceptance and release hardening are required before claiming a shipped product.
