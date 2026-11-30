# Web-Based AR & VR Maintenance Assistance System for Industrial Machines (`IndusXR`)

Complete full-stack + Unity XR industrial maintenance system featuring:
1. **Backend (`backend/`)**: Node.js, Express, MongoDB/Mongoose, JWT Auth + Role-Based Access Control, QR Code PNG generator, Socket.IO real-time telemetry simulator, rule-based fault detection, safety-gated step progression, and short-lived Unity Launch Token bridge.
2. **Frontend (`frontend/`)**: React 18, Vite, Three.js interactive 3D Electric Induction Motor Digital Twin (all 7 components: `MotorCasing`, `Stator`, `Rotor`, `Shaft`, `Bearings`, `CoolingFan`, `TerminalBox`), `html5-qrcode` live camera QR scanner, real-time fault monitoring dashboard, and all 10 platform pages.
3. **Unity XR Client (`unity-client/`)**: Unity 2022.3 LTS URP package manifest & modular C# scripts for deep-link bootstrapping (`IndusXRBootstrapper`), 3D Digital Twin kinematics (`MotorDigitalTwinController`), AR Foundation image tracking (`ARMachineAnchorController`), and XR Interaction Toolkit VR grab/reassembly training (`VRTrainingGrabValidator`).

---

## Quick Start Sequence

### 1. Start MongoDB & Backend API
```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run dev
```
*Seeded credentials:*
- **Technician:** `tech@indusxr.io` / `Tech@123`
- **Administrator:** `admin@indusxr.io` / `Admin@123`

### 2. Start React Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### 3. Open Unity XR Client
Open `unity-client/` in **Unity 2022.3 LTS** (Universal Render Pipeline). Unity Package Manager will automatically resolve `AR Foundation`, `ARCore`, `XR Interaction Toolkit`, `OpenXR`, and `Newtonsoft.Json` from `Packages/manifest.json`.
