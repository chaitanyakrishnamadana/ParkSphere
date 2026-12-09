import React, { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useNavigate } from 'react-router-dom';
import { getSlotCoords } from '../services/api';

const createPriceIcon = (price, status, isSelected) => {
  const bg =
    status === 'full'
      ? '#EF4444'
      : status === 'locked'
        ? '#D97706'
        : isSelected
          ? '#0F213E'
          : '#10B981';
  return L.divIcon({
    className: 'parksphere-map-pin',
    html: `<div style="
      background:${bg};
      color:#ffffff;
      font-family:Inter,sans-serif;
      font-weight:700;
      font-size:12px;
      padding:4px 9px;
      border-radius:9999px;
      border:2px solid #ffffff;
      box-shadow:0 4px 10px rgba(15,33,62,0.28);
      white-space:nowrap;
      transform:translate(-50%,-50%);
    ">₹${Math.round(price)}/hr</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
};

const FitBoundsController = ({ points }) => {
  const map = useMap();
  useEffect(() => {
    if (!points || points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 14, { animate: true });
    } else {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 14 });
    }
  }, [JSON.stringify(points), map]);
  return null;
};

const LocationPickerEvents = ({ onPickLocation }) => {
  useMapEvents({
    click(e) {
      if (onPickLocation) {
        onPickLocation([Number(e.latlng.lng.toFixed(6)), Number(e.latlng.lat.toFixed(6))]);
      }
    },
  });
  return null;
};

const MapComponent = ({
  slots = [],
  userLocation = null,
  selectedSlot = null,
  height = '440px',
  pickerMode = false,
  pickedCoords = null,
  onPickLocation = null,
}) => {
  const navigate = useNavigate();

  const validSlots = useMemo(() => {
    return (slots || [])
      .map((s) => {
        const coords = getSlotCoords(s);
        if (!coords || (coords[0] === 0 && coords[1] === 0)) return null;
        return { ...s, lat: coords[1], lng: coords[0] };
      })
      .filter(Boolean);
  }, [slots]);

  const points = useMemo(() => {
    const pts = validSlots.map((s) => [s.lat, s.lng]);
    if (pickedCoords && pickedCoords.length === 2) {
      pts.push([pickedCoords[1], pickedCoords[0]]);
    }
    if (userLocation?.lat && userLocation?.lon) {
      pts.push([userLocation.lat, userLocation.lon]);
    }
    return pts;
  }, [validSlots, pickedCoords, userLocation]);

  const defaultCenter = pickedCoords
    ? [pickedCoords[1], pickedCoords[0]]
    : validSlots.length
      ? [validSlots[0].lat, validSlots[0].lng]
      : userLocation
        ? [userLocation.lat, userLocation.lon]
        : [12.9716, 77.5946];

  return (
    <div
      style={{
        height,
        width: '100%',
        borderRadius: 'var(--radius-xl)',
        overflow: 'hidden',
        border: '1px solid var(--border-color)',
        position: 'relative',
      }}
    >
      <MapContainer center={defaultCenter} zoom={13} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {!pickerMode && points.length > 0 && <FitBoundsController points={points} />}
        {pickerMode && <LocationPickerEvents onPickLocation={onPickLocation} />}

        {userLocation?.lat && userLocation?.lon && (
          <CircleMarker
            center={[userLocation.lat, userLocation.lon]}
            radius={8}
            pathOptions={{ color: '#ffffff', weight: 2.5, fillColor: '#2563EB', fillOpacity: 1 }}
          >
            <Popup>
              <div style={{ fontFamily: 'Inter, sans-serif', fontSize: '12px', fontWeight: 600 }}>
                Your Current Location
              </div>
            </Popup>
          </CircleMarker>
        )}

        {pickerMode && pickedCoords && pickedCoords.length === 2 && (
          <Marker
            position={[pickedCoords[1], pickedCoords[0]]}
            icon={createPriceIcon(0, 'available', true)}
          >
            <Popup>Selected Parking Location</Popup>
          </Marker>
        )}

        {!pickerMode &&
          validSlots.map((slot) => {
            const isLocked = slot.locked && slot.lockExpiry && Date.now() < slot.lockExpiry;
            const isFull = slot.availableSpots === 0;
            const status = isFull ? 'full' : isLocked ? 'locked' : 'available';
            const isSelected = selectedSlot?._id === slot._id;

            return (
              <Marker
                key={slot._id}
                position={[slot.lat, slot.lng]}
                icon={createPriceIcon(slot.smartPrice || slot.pricePerHour || 50, status, isSelected)}
              >
                <Popup>
                  <div style={{ minWidth: '190px', fontFamily: 'Inter, sans-serif' }}>
                    <div style={{ fontWeight: 700, fontSize: '14px', color: '#0F172A', marginBottom: '2px' }}>
                      {slot.name}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '8px' }}>
                      {slot.address}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', fontSize: '12px' }}>
                      <span style={{ fontWeight: 700, color: '#0F213E' }}>
                        ₹{slot.smartPrice || slot.pricePerHour}/hr
                      </span>
                      <span style={{ color: isFull ? '#EF4444' : '#10B981', fontWeight: 600 }}>
                        {isFull ? 'Full' : `${slot.availableSpots}/${slot.totalSpots} spots`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/slot/${slot._id}`)}
                      style={{
                        width: '100%',
                        padding: '6px 10px',
                        backgroundColor: '#0F213E',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '6px',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      View & Reserve
                    </button>
                  </div>
                </Popup>
              </Marker>
            );
          })}
      </MapContainer>
    </div>
  );
};

export default MapComponent;
