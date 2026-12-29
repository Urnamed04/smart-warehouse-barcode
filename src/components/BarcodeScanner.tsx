'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Keyboard, Search } from 'lucide-react';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';

interface BarcodeScannerProps {
  onDetected: (barcode: string) => void;
  initialBarcode?: string;
  label?: string;
}

export default function BarcodeScanner({
  onDetected,
  initialBarcode = '',
  label = 'Scan atau Masukkan Barcode',
}: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState(initialBarcode);
  const [scannerHint, setScannerHint] = useState<string | null>(null);

  // Buffer untuk mendeteksi scanner barcode eksternal (keyboard wedge)
  const keyBufferRef = useRef<string>('');
  const lastKeyTimeRef = useRef<number>(0);

  // Listener global untuk scanner barcode eksternal (USB/Bluetooth keyboard mode)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      // Jika fokus sedang berada di input lain selain input barcode manual,
      // kita tetap tangkap jika ketikan sangat cepat (< 45ms antar karakter)
      const now = Date.now();
      const delta = now - lastKeyTimeRef.current;
      lastKeyTimeRef.current = now;

      if (delta > 80) {
        keyBufferRef.current = '';
      }

      if (e.key === 'Enter') {
        if (keyBufferRef.current.length >= 6 && !isInputFocused) {
          e.preventDefault();
          const scanned = keyBufferRef.current.trim();
          keyBufferRef.current = '';
          setManualCode(scanned);
          setScannerHint(`Terbaca dari scanner eksternal: ${scanned}`);
          onDetected(scanned);
        } else {
          keyBufferRef.current = '';
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        keyBufferRef.current += e.key;
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onDetected]);

  // Cleanup kamera saat unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  function stopCamera() {
    if (controlsRef.current) {
      try {
        controlsRef.current.stop();
      } catch {
        // ignore
      }
      controlsRef.current = null;
    }
    setCameraActive(false);
  }

  async function startCamera() {
    setCameraError(null);
    setScannerHint(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        'Kamera tidak tersedia pada browser ini atau koneksi bukan HTTPS/localhost. Gunakan input manual atau scanner eksternal.'
      );
      return;
    }

    try {
      setCameraActive(true);
      const codeReader = new BrowserMultiFormatReader();
      const devices = await BrowserMultiFormatReader.listVideoInputDevices();

      // Prioritaskan kamera belakang pada HP
      const backCamera =
        devices.find((d) =>
          /back|rear|environment|belakang/i.test(d.label)
        ) || devices[devices.length - 1];

      if (!videoRef.current) {
        throw new Error('Elemen video tidak siap.');
      }

      const controls = await codeReader.decodeFromVideoDevice(
        backCamera?.deviceId,
        videoRef.current,
        (result) => {
          if (result) {
            const text = result.getText().trim();
            if (text) {
              setManualCode(text);
              setScannerHint(`Barcode terbaca via kamera: ${text}`);
              stopCamera();
              onDetected(text);
            }
          }
        }
      );

      controlsRef.current = controls;
    } catch (err) {
      stopCamera();
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal mengakses kamera. Pastikan izin kamera diaktifkan.';
      setCameraError(
        `Tidak dapat membuka kamera (${msg}). Gunakan input manual atau scanner eksternal.`
      );
    }
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = manualCode.trim();
    if (!cleaned) return;
    setScannerHint(null);
    onDetected(cleaned);
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900 text-sm sm:text-base">
            {label}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Gunakan kamera HP, scanner USB/Bluetooth (keyboard mode), atau ketik
            manual.
          </p>
        </div>

        {!cameraActive ? (
          <button
            type="button"
            onClick={startCamera}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors shadow-xs"
          >
            <Camera className="w-4 h-4" />
            Buka Kamera
          </button>
        ) : (
          <button
            type="button"
            onClick={stopCamera}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors"
          >
            <CameraOff className="w-4 h-4" />
            Tutup Kamera
          </button>
        )}
      </div>

      {/* Area Kamera */}
      {cameraActive && (
        <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-slate-800 aspect-video max-h-72 flex items-center justify-center">
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            muted
            playsInline
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-64 h-28 border-2 border-blue-400 rounded-lg shadow-[0_0_0_9999px_rgba(15,23,42,0.45)] flex items-end justify-center pb-1">
              <span className="text-[11px] text-blue-200 bg-slate-900/80 px-2 py-0.5 rounded">
                Arahkan barcode ke dalam kotak
              </span>
            </div>
          </div>
        </div>
      )}

      {cameraError && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs sm:text-sm text-amber-800">
          {cameraError}
        </div>
      )}

      {scannerHint && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs sm:text-sm text-emerald-800 font-medium">
          {scannerHint}
        </div>
      )}

      {/* Input Manual / Scanner Eksternal */}
      <form onSubmit={handleManualSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Keyboard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Ketik atau scan barcode (contoh: 8991002000018)"
            className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors shrink-0"
        >
          <Search className="w-4 h-4" />
          Cari
        </button>
      </form>
    </div>
  );
}
