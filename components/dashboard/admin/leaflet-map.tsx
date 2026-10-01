'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapMarkerData {
  id: string;
  type: 'onsite' | 'remote_check_in' | 'remote_check_out';
  latitude: number;
  longitude: number;
  name: string; // Nama tempat untuk onsite, nama siswa untuk remote
  details?: {
    time?: string;
    studentName?: string;
    status?: string;
    checkoutTime?: string;
    date?: string;
  };
}

export interface LeafletMapProps {
  markers: MapMarkerData[];
  zoom?: number;
}

// Helper validasi koordinat geografis
function isValidCoord(lat: any, lng: any): boolean {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return false;
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (isNaN(numLat) || isNaN(numLng) || !isFinite(numLat) || !isFinite(numLng)) return false;
  if (numLat < -90 || numLat > 90 || numLng < -180 || numLng > 180) return false;
  if (numLat === 0 && numLng === 0) return false;
  return true;
}

// Helper untuk membuat SVG Pin modern dan berwarna-warni secara dinamis
const createCustomIcon = (color: string, label: string) => {
  return L.divIcon({
    html: `
      <div class="relative flex items-center justify-center" style="width: 32px; height: 32px;">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${color}" width="32" height="32" class="drop-shadow-md">
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
        </svg>
        <span class="absolute text-[8px] font-bold text-white" style="top: 7px; text-transform: uppercase;">
          ${label}
        </span>
      </div>
    `,
    className: 'custom-leaflet-icon',
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
};

export default function LeafletMap({ markers = [], zoom = 12 }: LeafletMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!mapRef.current) return;

    // Filter hanya marker dengan koordinat valid
    const validMarkers = (markers || []).filter((m) =>
      isValidCoord(m?.latitude, m?.longitude)
    );

    // Koordinat default (Tengah Jakarta/Indonesia jika kosong)
    const defaultCenter: [number, number] = [-6.2088, 106.8456];
    let centerCoords: [number, number] = defaultCenter;

    if (validMarkers.length > 0) {
      const sumLat = validMarkers.reduce((acc, m) => acc + Number(m.latitude), 0);
      const sumLng = validMarkers.reduce((acc, m) => acc + Number(m.longitude), 0);
      const avgLat = sumLat / validMarkers.length;
      const avgLng = sumLng / validMarkers.length;
      if (isValidCoord(avgLat, avgLng)) {
        centerCoords = [avgLat, avgLng];
      }
    }

    // 1. Inisialisasi Peta (jika belum ada)
    if (!mapInstance.current) {
      // Pastikan container bersih jika ada instance sebelumnya (e.g. fast-refresh)
      const container = mapRef.current as any;
      if (container._leaflet_id) {
        container._leaflet_id = null;
      }

      const map = L.map(mapRef.current, {
        zoomControl: true,
      }).setView(centerCoords, zoom);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);

      mapInstance.current = map;
      layerGroupRef.current = L.layerGroup().addTo(map);

      // Trigger invalidateSize setelah render container
      setTimeout(() => {
        if (mapInstance.current) {
          mapInstance.current.invalidateSize();
        }
      }, 200);
    }

    // 2. Bersihkan layer marker lama
    if (layerGroupRef.current) {
      layerGroupRef.current.clearLayers();
    }

    if (validMarkers.length === 0) return;

    // 3. Tambahkan Marker Baru ke Peta
    const addedMarkers: L.Marker[] = [];
    const remotePairs: { [studentKey: string]: { in?: MapMarkerData; out?: MapMarkerData } } = {};

    validMarkers.forEach((m) => {
      let iconColor = '#3b82f6'; // Biru bawaan untuk Onsite
      let label = 'PKL';
      let popupHtml = '';

      const lat = Number(m.latitude);
      const lng = Number(m.longitude);

      if (m.type === 'onsite') {
        iconColor = '#1d4ed8'; // Indigo gelap
        label = 'ON';
        popupHtml = `
          <div class="p-2 space-y-1 font-sans">
            <h4 class="font-bold text-sm text-foreground border-b pb-1">${m.name}</h4>
            <p class="text-xs text-muted-foreground"><strong>Tipe:</strong> Onsite (PKL Lapangan)</p>
            <p class="text-xs text-muted-foreground"><strong>Koordinat:</strong> ${lat.toFixed(5)}, ${lng.toFixed(5)}</p>
          </div>
        `;
      } else if (m.type === 'remote_check_in') {
        iconColor = '#10b981'; // Hijau
        label = 'IN';
        popupHtml = `
          <div class="p-2 space-y-1 font-sans">
            <h4 class="font-bold text-sm text-foreground border-b pb-1">${m.name}</h4>
            <p class="text-xs text-muted-foreground"><strong>Tipe Absen:</strong> Remote (Check-in)</p>
            <p class="text-xs text-muted-foreground"><strong>Waktu:</strong> ${m.details?.time || '-'}</p>
            <p class="text-xs text-muted-foreground"><strong>Tanggal:</strong> ${m.details?.date || '-'}</p>
            <p class="text-xs text-primary font-medium"><strong>Lokasi:</strong> Unknown</p>
            <p class="text-xs text-muted-foreground"><strong>Koordinat:</strong> ${lat.toFixed(5)}, ${lng.toFixed(5)}</p>
          </div>
        `;

        // Catat pasangannya untuk digambar jalur pergeserannya
        const key = `${m.details?.studentName || m.name}_${m.details?.date}`;
        if (!remotePairs[key]) remotePairs[key] = {};
        remotePairs[key].in = m;
      } else if (m.type === 'remote_check_out') {
        iconColor = '#ef4444'; // Merah
        label = 'OUT';
        popupHtml = `
          <div class="p-2 space-y-1 font-sans">
            <h4 class="font-bold text-sm text-foreground border-b pb-1">${m.name}</h4>
            <p class="text-xs text-muted-foreground"><strong>Tipe Absen:</strong> Remote (Check-out/Pulang)</p>
            <p class="text-xs text-muted-foreground"><strong>Waktu:</strong> ${m.details?.time || '-'}</p>
            <p class="text-xs text-muted-foreground"><strong>Tanggal:</strong> ${m.details?.date || '-'}</p>
            <p class="text-xs text-primary font-medium"><strong>Lokasi:</strong> Unknown</p>
            <p class="text-xs text-muted-foreground"><strong>Koordinat:</strong> ${lat.toFixed(5)}, ${lng.toFixed(5)}</p>
          </div>
        `;

        // Catat pasangannya untuk digambar jalur pergeserannya
        const key = `${m.details?.studentName || m.name}_${m.details?.date}`;
        if (!remotePairs[key]) remotePairs[key] = {};
        remotePairs[key].out = m;
      }

      try {
        const customIcon = createCustomIcon(iconColor, label);
        const marker = L.marker([lat, lng], { icon: customIcon }).bindPopup(popupHtml);

        if (layerGroupRef.current) {
          marker.addTo(layerGroupRef.current);
        }
        addedMarkers.push(marker);
      } catch (err) {
        console.warn('Gagal menambahkan marker ke peta:', err);
      }
    });

    // 4. Gambar Garis Jalur (Polyline) pergeseran check-in ke check-out remote
    Object.values(remotePairs).forEach((pair) => {
      if (pair.in && pair.out) {
        if (isValidCoord(pair.in.latitude, pair.in.longitude) && isValidCoord(pair.out.latitude, pair.out.longitude)) {
          const start: [number, number] = [Number(pair.in.latitude), Number(pair.in.longitude)];
          const end: [number, number] = [Number(pair.out.latitude), Number(pair.out.longitude)];
          
          // Hanya gambar jika ada pergeseran posisi (jarak lebih dari 10 meter)
          const distance = mapInstance.current?.distance(start, end) || 0;
          if (distance > 10) {
            try {
              const polyline = L.polyline([start, end], {
                color: '#6366f1', // Indigo
                weight: 3,
                dashArray: '5, 8', // Garis putus-putus
                opacity: 0.8,
              }).bindPopup(`
                <div class="p-2 space-y-1 font-sans text-xs">
                  <p class="font-bold text-foreground/90">Jalur Absen Remote</p>
                  <p class="text-muted-foreground">Jarak pergeseran check-in ke check-out siswa: <strong>${distance.toFixed(0)} meter</strong></p>
                </div>
              `);
              
              if (layerGroupRef.current) {
                polyline.addTo(layerGroupRef.current);
              }
            } catch (err) {
              console.warn('Gagal menambahkan polyline ke peta:', err);
            }
          }
        }
      }
    });

    // 5. Fit bounds agar peta otomatis fokus mencakup semua marker
    if (addedMarkers.length > 0 && mapInstance.current) {
      try {
        const group = L.featureGroup(addedMarkers);
        const bounds = group.getBounds();
        if (bounds.isValid()) {
          mapInstance.current.fitBounds(bounds.pad(0.15), {
            maxZoom: 15,
            animate: true,
          });
        }
      } catch (err) {
        console.warn('Gagal menyesuaikan bounds peta:', err);
      }
    }
  }, [markers, zoom]);

  // Bersihkan peta saat komponen di-unmount
  useEffect(() => {
    return () => {
      if (mapInstance.current) {
        try {
          mapInstance.current.remove();
        } catch {
          // Abaikan error saat unmount
        }
        mapInstance.current = null;
      }
    };
  }, []);

  return (
    <div 
      ref={mapRef} 
      className="w-full h-96 md:h-[480px] rounded-2xl border border-border/80 shadow-inner overflow-hidden bg-muted/40 relative z-10"
    />
  );
}
