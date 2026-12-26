import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Html5QrcodeScanner } from 'html5-qrcode';
import {
  ArrowRight,
  ArrowUpRight,
  QrCode,
  ScanLine,
  Search,
  Server,
  Smartphone
} from 'lucide-react';
import api from '../services/api.js';

const QUICK_LOOKUPS = [
  'MACHINE-001',
  'MACHINE-002',
  'MACHINE-003',
  'MACHINE-004'
];

const SCAN_TIPS = [
  {
    title: 'Hold steady at 15–30 cm',
    text: 'Keep the entire QR label inside the viewfinder frame while the scanner locks on.'
  },
  {
    title: 'Even light beats bright glare',
    text: 'Angle the label away from direct overhead light so the printed code stays readable.'
  },
  {
    title: 'Use the manual ID fallback',
    text: 'If the tag is worn or the camera is unavailable, type the machine ID printed on the housing.'
  }
];

export default function QRScannerPage() {
  const navigate = useNavigate();
  const [manualId, setManualId] = useState('MACHINE-001');
  const [error, setError] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const scannerRef = useRef(null);

  const resolveMachineId = async (rawScannedText) => {
    setError('');
    let extractedId = rawScannedText.trim();
    if (!extractedId) {
      setError('Enter a machine ID to look up an asset.');
      return;
    }
    try {
      const parsed = JSON.parse(rawScannedText);
      if (parsed.machineId) extractedId = parsed.machineId;
    } catch {
      // Plain string machine ID
    }

    setLookingUp(true);
    try {
      const { data } = await api.get(`/machines/${encodeURIComponent(extractedId)}`);
      navigate(`/machines/${data.machine.machineId}`);
    } catch (err) {
      setError(err.response?.data?.message || `No machine found for QR code "${extractedId}"`);
    } finally {
      setLookingUp(false);
    }
  };

  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      'qr-reader-container',
      { fps: 10, qrbox: { width: 240, height: 240 } },
      false
    );
    scannerRef.current = scanner;

    scanner.render(
      (decodedText) => {
        scanner.clear().catch(() => {});
        resolveMachineId(decodedText);
      },
      () => {
        // Ignore frame-by-frame scan misses
      }
    );

    return () => {
      scanner.clear().catch(() => {});
    };
  }, []);

  const handleManualSubmit = (event) => {
    event.preventDefault();
    resolveMachineId(manualId);
  };

  return (
    <main className="page-container">
      <div className="page-header">
        <div className="page-heading">
          <span className="eyebrow">Field tools · Asset identification</span>
          <h1>
            Scan. Identify. <span className="title-accent">Inspect.</span>
          </h1>
          <p>
            Point the camera at an asset QR label to validate it against the registry and jump straight
            into that machine&apos;s digital twin and maintenance workspace.
          </p>
        </div>
        <div className="page-actions">
          <Link to="/machines" className="btn btn-secondary">
            <Server size={16} /> Machine library
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="scan-layout">
        <section className="card scanner-card" aria-labelledby="qr-scanner-title">
          <div className="scanner-head">
            <h2 className="scanner-head-title" id="qr-scanner-title">
              <ScanLine size={18} /> Live QR scanner
            </h2>
            <span className="scanner-live">Camera ready</span>
          </div>

          <div className="scanner-stage">
            <div id="qr-reader-container" style={{ width: '100%' }} />
          </div>

          <p className="helper-text">
            Camera access requires HTTPS or localhost. If prompted, allow camera permission for this site
            — or use the manual lookup on the right.
          </p>
        </section>

        <div className="scan-side">
          <section className="card" aria-labelledby="manual-lookup-title">
            <div className="section-head" style={{ marginBottom: '0.95rem' }}>
              <div>
                <span className="section-kicker">No camera?</span>
                <h2 className="section-title" id="manual-lookup-title">
                  <QrCode size={18} /> Manual machine lookup
                </h2>
              </div>
            </div>

            <form className="manual-form" onSubmit={handleManualSubmit}>
              <input
                className="input mono"
                aria-label="Machine ID"
                value={manualId}
                onChange={(e) => setManualId(e.target.value)}
                placeholder="e.g. MACHINE-001"
              />
              <button type="submit" className="btn btn-primary" disabled={lookingUp}>
                {lookingUp ? <span className="spinner spinner-light" /> : <Search size={15} />}
                {lookingUp ? 'Loading…' : 'Load asset'}
              </button>
            </form>

            <div className="quick-lookups" aria-label="Quick lookup examples">
              {QUICK_LOOKUPS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="quick-lookup-btn"
                  onClick={() => {
                    setManualId(id);
                    resolveMachineId(id);
                  }}
                >
                  {id} <ArrowUpRight size={12} />
                </button>
              ))}
            </div>

            <p className="helper-text">
              Machine IDs are printed on every QR label. Lookup resolves the asset and opens its profile
              with live telemetry shortcuts.
            </p>
          </section>

          <section className="tips-card" aria-labelledby="scan-tips-title">
            <span className="tips-kicker">Field tips</span>
            <h2 className="tips-title" id="scan-tips-title">
              A clean scan, first time.
            </h2>
            <ul className="tips-list">
              {SCAN_TIPS.map((tip, index) => (
                <li key={tip.title}>
                  <span className="tip-num">{String(index + 1).padStart(2, '0')}</span>
                  <p>
                    <strong>{tip.title}</strong>
                    {tip.text}
                  </p>
                </li>
              ))}
            </ul>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '1.25rem' }}>
              <Link to="/ar/MACHINE-001" className="btn btn-light btn-sm">
                <Smartphone size={14} /> Open mobile WebAR
              </Link>
              <Link to="/machines" className="btn btn-on-dark btn-sm">
                Browse assets <ArrowRight size={14} />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
