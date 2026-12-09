import React from 'react';
import { Printer, X, CarFront } from 'lucide-react';

const InvoiceModal = ({ booking, onClose }) => {
  if (!booking) return null;

  const total = Number(booking.totalAmount || 0);
  const gst = total * 0.18;
  const grandTotal = total + gst;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel animate-slide-in" onClick={(e) => e.stopPropagation()}>
        <div
          className="flex items-center justify-between p-4 no-print"
          style={{ borderBottom: '1px solid var(--border-color)' }}
        >
          <span className="font-bold text-sm">Tax Invoice</span>
          <button type="button" onClick={onClose} className="btn-ghost p-1" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div id="invoice-content" className="p-6" style={{ overflowY: 'auto' }}>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <div
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--primary)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <CarFront size={18} />
              </div>
              <div>
                <h2 className="text-lg font-bold">ParkSphere</h2>
                <p className="text-xs text-muted">Commercial Parking Receipt & Tax Invoice</p>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-muted">Invoice No.</div>
              <div className="font-bold text-sm tabular-nums">
                {booking.invoiceNumber || `INV-${String(booking._id).slice(-6).toUpperCase()}`}
              </div>
            </div>
          </div>

          <div
            className="grid grid-cols-2 gap-4 p-4 rounded-lg mb-6"
            style={{ backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}
          >
            <div>
              <div className="text-xs text-muted mb-1">Billed To</div>
              <div className="font-bold text-sm">{booking.driver?.name || 'Driver'}</div>
              {booking.driver?.email && <div className="text-xs text-muted">{booking.driver.email}</div>}
              {booking.vehicleNumber && (
                <div className="text-xs text-secondary mt-1">Vehicle: {booking.vehicleNumber}</div>
              )}
            </div>
            <div className="text-right">
              <div className="text-xs text-muted mb-1">Parking Facility</div>
              <div className="font-bold text-sm">{booking.slot?.name}</div>
              <div className="text-xs text-muted">{booking.slot?.address}</div>
              <div className="text-xs text-muted mt-1">
                Date: {new Date(booking.createdAt).toLocaleDateString()}
              </div>
            </div>
          </div>

          <table className="data-table mb-6">
            <thead>
              <tr>
                <th>Description</th>
                <th className="text-center">Hours</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <div className="font-semibold">Reserved Parking Bay</div>
                  <div className="text-xs text-muted">
                    {new Date(booking.startTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })} –{' '}
                    {new Date(booking.endTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                  </div>
                </td>
                <td className="text-center tabular-nums">{booking.hours || 1}</td>
                <td className="text-right tabular-nums">₹{total.toFixed(2)}</td>
              </tr>
              <tr>
                <td colSpan="2" className="text-right text-muted">
                  GST (18%)
                </td>
                <td className="text-right tabular-nums">₹{gst.toFixed(2)}</td>
              </tr>
              <tr>
                <td colSpan="2" className="text-right font-bold text-base">
                  Total Paid
                </td>
                <td className="text-right font-black text-base text-primary tabular-nums">
                  ₹{grandTotal.toFixed(2)}
                </td>
              </tr>
            </tbody>
          </table>

          <p className="text-center text-xs text-muted">
            Settled via {booking.paymentMethod || 'Card'} · ParkSphere Automated Billing
          </p>
        </div>

        <div
          className="p-4 flex gap-3 no-print"
          style={{ borderTop: '1px solid var(--border-color)', backgroundColor: 'var(--surface-subtle)' }}
        >
          <button type="button" onClick={onClose} className="btn btn-outline flex-1">
            Close
          </button>
          <button type="button" onClick={() => window.print()} className="btn btn-primary flex-1">
            <Printer size={15} /> Print / Save PDF
          </button>
        </div>
      </div>
    </div>
  );
};

export default InvoiceModal;
