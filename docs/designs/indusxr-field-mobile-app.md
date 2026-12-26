# IndusXR Field — separate mobile app

## Request

The user rejected the PWA-inside-the-website approach and asked for a full separate mobile app for IndusXR field technicians, planned through `/gstack-autoplan`.

## Draft scope

A new standalone Expo + React Native + TypeScript app under `mobile/`, sharing the existing IndusXR backend APIs without changing backend contracts. It will cover the complete field workflow: sign in, machine list/search, QR scan, live telemetry and faults, safety-gated maintenance procedures, problem fixes/assists catalog, maintenance history, profile, and handoff to the existing web AR/digital-twin experience. The existing Vite website stays untouched.

## Implementation plan (draft file list)

- Create `mobile/package.json`, `mobile/app.json`, `mobile/tsconfig.json`, `mobile/babel.config.js`, `mobile/.env.example`, `mobile/README.md`.
- Create Expo Router screens under `mobile/app/`: `_layout.tsx`, `index.tsx`, `login.tsx`, `scan.tsx`, `machines/[machineId].tsx`, `procedures/[procedureCode].tsx`, `fixes.tsx`, `history.tsx`, `profile.tsx`.
- Create `mobile/src/` API client, auth context, socket hook, theme tokens, and reusable UI components for telemetry cards, status badges, safety gates, and troubleshoot guides.
- Add tests for API URL resolution, auth/session storage, telemetry threshold evaluation, QR payload parsing, and safety-gate step blocking.
- Update root `README.md` with mobile run instructions.
