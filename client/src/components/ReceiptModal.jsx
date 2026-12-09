import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Printer, X, QrCode } from 'lucide-react';
import api from '../services/api';

const ReceiptModal = ({ booking, onClose }) => {
  const [qrValue, setQrValue] = useState('');

  useEffect(() => {
    if (!booking?._id) return;
    const fetchQR = async () => {
      try {
        const res = await api.get(`/bookings/${booking._id}/qr`);
        setQrValue(res.data.qr || res.data.qrCode || `PARKSPHERE_PASS:${booking._id}`);
      } catch {
        setQrValue(`PARKSPHERE_PASS:${booking._id}`);
      }
    };
    fetchQR();
  }, [booking?._id]);

  if (!booking) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel animate-slide-in" onClick={(e) => e.stopPropagation()}>
        <div
          className="flex items-center justify-between p-4 no-print"
          style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
        >
          <div className="flex items-center gap-2 font-bold text-sm">
            <QrCode size={17} /> Digital Entry Pass
          </div>
          <button type="button" onClick={onClose} style={{ color: '#ffffff' }} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="p-6" style={{ overflowY: 'auto' }}>
          <div className="text-center pb-5 mb-5" style={{ borderBottom: '1px dashed var(--border-color)' }}>
            <div className="text-xs text-muted uppercase font-semibold mb-1">Reservation Pass</div>
            <h3 className="text-xl font-bold mb-1">{booking.slot?.name}</h3>
            <p className="text-xs text-muted">{booking.slot?.address}</p>
            <span
              className={`badge mt-3 ${
                booking.status === 'CONFIRMED' || booking.status === 'COMPLETED'
                  ? 'badge-success'
                  : booking.status === 'PENDING'
                    ? 'badge-warning'
                    : 'badge-danger'
              }`}
            >
              {booking.status}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center mb-6">
            <div
              style={{
                padding: '14px',
                backgroundColor: '#ffffff',
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
              }}
            >
              <QRCodeSVG value={qrValue || `PARKSPHERE_PASS:${booking._id}`} size={148} />
            </div>
            <p className="text-xs text-muted mt-2">Scan at facility entry gate or show to attendant</p>
          </div>

          <div className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted">Booking Ref</span>
              <span className="font-bold tabular-nums">
                {booking.invoiceNumber || `#${String(booking._id).slice(-6).toUpperCase()}`}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Check-in</span>
              <span className="font-semibold">
                {new Date(booking.startTime).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Check-out</span>
              <span className="font-semibold">
                {new Date(booking.endTime).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
              </span>
            </div>
            {booking.vehicleNumber && (
              <div className="flex justify-between">
                <span className="text-muted">Vehicle</span>
                <span className="font-semibold">{booking.vehicleNumber}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 mt-1" style={{ borderTop: '1px solid var(--border-color)' }}>
              <span className="text-muted">Amount</span>
              <span className="font-bold text-primary tabular-nums">₹{booking.totalAmount}</span>
            </div>
          </div>
        </div>

        <div
          className="p-4 flex gap-3 no-print"
          style={{ borderTop: '1px solid var(--border-color)', backgroundColor: 'var(--surface-subtle)' }}
        >
          <button type="button" onClick={onClose} className="btn btn-outline flex-1">
            Close
          </button>
          <button type="button" onClick={() => window.print()} className="btn btn-primary flex-1">
            <Printer size={15} /> Print Pass
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReceiptModal;
