import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { QrCode, Search } from 'lucide-react';
import api from '../services/api.js';

export default function QRScannerPage() {
  const navigate = useNavigate();
  const [manualId, setManualId] = useState('MACHINE-001');
  const [error, setError] = useState('');
  const scannerRef = useRef(null);

  const resolveMachineId = async (rawScannedText) => {
    setError('');
    let extractedId = rawScannedText.trim();
    try {
      const parsed = JSON.parse(rawScannedText);
      if (parsed.machineId) extractedId = parsed.machineId;
    } catch {
      // Plain string machine ID
    }

    try {
      const { data } = await api.get(`/machines/${encodeURIComponent(extractedId)}`);
      navigate(`/machines/${data.machine.machineId}`);
    } catch (err) {
      setError(err.response?.data?.message || `No machine found for QR code "${extractedId}"`);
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

  return (
    <main className="page-container" style={{ maxWidth: '640px' }}>
      <div className="page-header">
        <div>
          <h1>QR Machine Identification Scanner</h1>
          <p>Scan the physical asset QR label to validate against MongoDB and load its XR maintenance workspace.</p>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div id="qr-reader-container" style={{ width: '100%' }} />
      </div>

      <div className="card">
        <h2 style={{ fontSize: '0.95rem', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <QrCode size={16} color="#38bdf8" /> Manual Machine ID Lookup Fallback
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            resolveMachineId(manualId);
          }}
          style={{ display: 'flex', gap: '0.6rem' }}
        >
          <input
            className="input mono"
            value={manualId}
            onChange={(e) => setManualId(e.target.value)}
            placeholder="Enter Machine ID (e.g. MACHINE-001)"
          />
          <button type="submit" className="btn btn-primary">
            <Search size={15} /> Load Asset
          </button>
        </form>
      </div>
    </main>
  );
}
