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

export default function LeafletMap({ markers, zoom = 12 }: LeafletMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!mapRef.current) return;

    // 1. Inisialisasi Peta (jika belum ada)
    if (!mapInstance.current) {
      // Koordinat default (Tengah Jakarta/Indonesia jika kosong)
      const defaultCenter: [number, number] = [-6.2088, 106.8456];
      
      // Hitung koordinat tengah dari semua marker jika tersedia
      let centerCoords = defaultCenter;
      if (markers.length > 0) {
        const sumLat = markers.reduce((acc, m) => acc + m.latitude, 0);
        const sumLng = markers.reduce((acc, m) => acc + m.longitude, 0);
        centerCoords = [sumLat / markers.length, sumLng / markers.length];
      }

      const map = L.map(mapRef.current, {
        zoomControl: true,
      }).setView(centerCoords, zoom);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);

      mapInstance.current = map;
      layerGroupRef.current = L.layerGroup().addTo(map);
    }

    // 2. Bersihkan marker lama
    if (layerGroupRef.current) {
      layerGroupRef.current.clearLayers();
    }

    if (markers.length === 0) return;

    // 3. Tambahkan Marker Baru ke Peta
    const addedMarkers: L.Marker[] = [];
    const remotePairs: { [studentKey: string]: { in?: MapMarkerData; out?: MapMarkerData } } = {};

    markers.forEach((m) => {
      let iconColor = '#3b82f6'; // Biru bawaan untuk Onsite
      let label = 'PKL';
      let popupHtml = '';

      if (m.type === 'onsite') {
        iconColor = '#1d4ed8'; // Indigo gelap
        label = 'ON';
        popupHtml = `
          <div class="p-2 space-y-1 font-sans">
            <h4 class="font-bold text-sm text-gray-900 border-b pb-1">${m.name}</h4>
            <p class="text-xs text-gray-600"><strong>Tipe:</strong> Onsite (PKL Lapangan)</p>
            <p class="text-xs text-gray-500"><strong>Koordinat:</strong> ${m.latitude.toFixed(5)}, ${m.longitude.toFixed(5)}</p>
          </div>
        `;
      } else if (m.type === 'remote_check_in') {
        iconColor = '#10b981'; // Hijau
        label = 'IN';
        popupHtml = `
          <div class="p-2 space-y-1 font-sans">
            <h4 class="font-bold text-sm text-gray-900 border-b pb-1">${m.name}</h4>
            <p class="text-xs text-gray-600"><strong>Tipe Absen:</strong> Remote (Check-in)</p>
            <p class="text-xs text-gray-600"><strong>Waktu:</strong> ${m.details?.time || '-'}</p>
            <p class="text-xs text-gray-600"><strong>Tanggal:</strong> ${m.details?.date || '-'}</p>
            <p class="text-xs text-blue-600 font-medium"><strong>Lokasi:</strong> Unknown</p>
            <p class="text-xs text-gray-500"><strong>Koordinat:</strong> ${m.latitude.toFixed(5)}, ${m.longitude.toFixed(5)}</p>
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
            <h4 class="font-bold text-sm text-gray-900 border-b pb-1">${m.name}</h4>
            <p class="text-xs text-gray-600"><strong>Tipe Absen:</strong> Remote (Check-out/Pulang)</p>
            <p class="text-xs text-gray-600"><strong>Waktu:</strong> ${m.details?.time || '-'}</p>
            <p class="text-xs text-gray-600"><strong>Tanggal:</strong> ${m.details?.date || '-'}</p>
            <p class="text-xs text-blue-600 font-medium"><strong>Lokasi:</strong> Unknown</p>
            <p class="text-xs text-gray-500"><strong>Koordinat:</strong> ${m.latitude.toFixed(5)}, ${m.longitude.toFixed(5)}</p>
          </div>
        `;

        // Catat pasangannya untuk digambar jalur pergeserannya
        const key = `${m.details?.studentName || m.name}_${m.details?.date}`;
        if (!remotePairs[key]) remotePairs[key] = {};
        remotePairs[key].out = m;
      }

      const customIcon = createCustomIcon(iconColor, label);
      const marker = L.marker([m.latitude, m.longitude], { icon: customIcon })
        .bindPopup(popupHtml);

      if (layerGroupRef.current) {
        marker.addTo(layerGroupRef.current);
      }
      addedMarkers.push(marker);
    });

    // 4. Gambar Garis Jalur (Polyline) pergeseran check-in ke check-out remote
    Object.values(remotePairs).forEach((pair) => {
      if (pair.in && pair.out) {
        const start: [number, number] = [pair.in.latitude, pair.in.longitude];
        const end: [number, number] = [pair.out.latitude, pair.out.longitude];
        
        // Hanya gambar jika ada pergeseran posisi (jarak lebih dari 10 meter)
        const distance = mapInstance.current?.distance(start, end) || 0;
        if (distance > 10) {
          const polyline = L.polyline([start, end], {
            color: '#6366f1', // Indigo
            weight: 3,
            dashArray: '5, 8', // Garis putus-putus
            opacity: 0.8,
          }).bindPopup(`
            <div class="p-2 space-y-1 font-sans text-xs">
              <p class="font-bold text-gray-700">Jalur Absen Remote</p>
              <p class="text-gray-600">Jarak pergeseran check-in ke check-out siswa: <strong>${distance.toFixed(0)} meter</strong></p>
            </div>
          `);
          
          if (layerGroupRef.current) {
            polyline.addTo(layerGroupRef.current);
          }
        }
      }
    });

    // 5. Fit bounds agar peta otomatis fokus mencakup semua marker
    if (addedMarkers.length > 0 && mapInstance.current) {
      const group = L.featureGroup(addedMarkers);
      mapInstance.current.fitBounds(group.getBounds().pad(0.15), {
        maxZoom: 15,
        animate: true,
      });
    }

  }, [markers, zoom]);

  // Bersihkan peta saat komponen di-unmount
  useEffect(() => {
    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
      }
    };
  }, []);

  return (
    <div 
      ref={mapRef} 
      className="w-full h-96 md:h-[480px] rounded-2xl border border-gray-200/80 shadow-inner overflow-hidden bg-gray-50 relative z-10"
    />
  );
}
