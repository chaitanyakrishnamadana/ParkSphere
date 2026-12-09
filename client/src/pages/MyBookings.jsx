import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  MapPin,
  FileText,
  QrCode,
  XCircle,
  Search,
  AlertTriangle,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import InvoiceModal from '../components/InvoiceModal';
import ReceiptModal from '../components/ReceiptModal';
import { SkeletonList } from '../components/SkeletonCard';

const STATUS_BADGE = {
  PENDING: { cls: 'badge-warning', label: 'Pending Approval' },
  CONFIRMED: { cls: 'badge-success', label: 'Confirmed' },
  COMPLETED: { cls: 'badge-info', label: 'Completed' },
  CANCELLED: { cls: 'badge-danger', label: 'Cancelled' },
  REJECTED: { cls: 'badge-danger', label: 'Rejected' },
};

const MyBookings = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('upcoming'); // upcoming | history | cancelled | all
  const [invoiceBooking, setInvoiceBooking] = useState(null);
  const [passBooking, setPassBooking] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const res = await api.get('/bookings/my-bookings');
      setBookings(Array.isArray(res.data) ? res.data : []);
    } catch {
      showToast('Failed to load your bookings', 'error');
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.put(`/bookings/${cancelTarget._id}/cancel`);
      showToast('Reservation cancelled and spot released.', 'info');
      setCancelTarget(null);
      fetchBookings();
    } catch (err) {
      showToast(err?.response?.data?.msg || 'Failed to cancel booking', 'error');
    }
    setCancelling(false);
  };

  const upcomingList = useMemo(
    () => bookings.filter((b) => ['PENDING', 'CONFIRMED'].includes(b.status)),
    [bookings]
  );
  const historyList = useMemo(
    () => bookings.filter((b) => b.status === 'COMPLETED'),
    [bookings]
  );
  const cancelledList = useMemo(
    () => bookings.filter((b) => ['CANCELLED', 'REJECTED'].includes(b.status)),
    [bookings]
  );

  const displayed =
    tab === 'upcoming'
      ? upcomingList
      : tab === 'history'
        ? historyList
        : tab === 'cancelled'
          ? cancelledList
          : bookings;

  return (
    <div className="pt-header pb-12 min-h-screen">
      {invoiceBooking && (
        <InvoiceModal booking={invoiceBooking} onClose={() => setInvoiceBooking(null)} />
      )}
      {passBooking && (
        <ReceiptModal booking={passBooking} onClose={() => setPassBooking(null)} />
      )}

      {cancelTarget && (
        <div className="modal-backdrop" onClick={() => setCancelTarget(null)}>
          <div className="modal-panel p-6 animate-slide-in" style={{ maxWidth: '26rem' }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 rounded-full" style={{ backgroundColor: 'var(--danger-bg)', color: 'var(--danger)' }}>
                <AlertTriangle size={20} />
              </div>
              <h3 className="text-lg font-bold">Cancel Reservation?</h3>
            </div>
            <p className="text-sm text-muted mb-5">
              Are you sure you want to cancel your reservation at{' '}
              <span className="font-semibold text-main">{cancelTarget.slot?.name}</span>? The bay will be released immediately.
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setCancelTarget(null)} className="btn btn-outline flex-1">
                Keep Booking
              </button>
              <button type="button" onClick={confirmCancel} disabled={cancelling} className="btn btn-danger-outline flex-1">
                {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="container max-w-4xl">
        <button type="button" onClick={() => navigate('/dashboard')} className="btn btn-outline btn-sm mb-4">
          <ArrowLeft size={15} /> Back to Dashboard
        </button>

        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold">My Reservations & History</h1>
            <p className="text-sm text-muted">Manage upcoming stays, access entry passes, and download invoices.</p>
          </div>
          <button type="button" onClick={() => navigate('/dashboard?view=browse')} className="btn btn-primary btn-sm">
            <Search size={14} /> Book New Space
          </button>
        </div>

        <div className="tabs-container mb-6" style={{ display: 'inline-flex', flexWrap: 'wrap' }}>
          {[
            { id: 'upcoming', label: `Upcoming (${upcomingList.length})` },
            { id: 'history', label: `History (${historyList.length})` },
            { id: 'cancelled', label: `Cancelled (${cancelledList.length})` },
            { id: 'all', label: `All (${bookings.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`tab-btn ${tab === item.id ? 'active' : ''}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading ? (
          <SkeletonList count={4} />
        ) : displayed.length === 0 ? (
          <div className="card text-center py-12">
            <CalendarClock size={38} className="text-muted mx-auto mb-3" />
            <h3 className="text-base font-bold mb-1">No reservations in this view</h3>
            <p className="text-sm text-muted mb-5">Find available parking spaces near your destination.</p>
            <button type="button" onClick={() => navigate('/dashboard?view=browse')} className="btn btn-primary btn-sm">
              Find Parking
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {displayed.map((b) => {
              const badge = STATUS_BADGE[b.status] || STATUS_BADGE.PENDING;
              const canCancel = ['PENDING', 'CONFIRMED'].includes(b.status);

              return (
                <div key={b._id} className="card p-5">
                  <div className="flex flex-wrap justify-between items-start gap-4 mb-4 pb-3" style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`badge ${badge.cls}`}>{badge.label}</span>
                        <span className="text-xs text-muted tabular-nums">{b.invoiceNumber}</span>
                      </div>
                      <h3 className="text-lg font-bold">{b.slot?.name || 'Parking Facility'}</h3>
                      <p className="text-xs text-muted flex items-center gap-1 mt-1">
                        <MapPin size={13} /> {b.slot?.address}
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="text-xs text-muted">Total Fare</div>
                      <div className="text-xl font-black text-primary tabular-nums">₹{b.totalAmount}</div>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-4 gap-3 text-sm mb-4">
                    <div>
                      <div className="text-xs text-muted">Check-in</div>
                      <div className="font-semibold">
                        {new Date(b.startTime).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted">Check-out</div>
                      <div className="font-semibold">
                        {new Date(b.endTime).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted">Duration</div>
                      <div className="font-semibold">{b.hours || 1} hr{(b.hours || 1) > 1 ? 's' : ''}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted">Vehicle</div>
                      <div className="font-semibold">{b.vehicleNumber || b.driver?.vehicleNumber || '—'}</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 justify-end">
                    {['PENDING', 'CONFIRMED', 'COMPLETED'].includes(b.status) && (
                      <button type="button" onClick={() => setPassBooking(b)} className="btn btn-outline btn-sm">
                        <QrCode size={14} /> Entry Pass
                      </button>
                    )}
                    <button type="button" onClick={() => setInvoiceBooking(b)} className="btn btn-outline btn-sm">
                      <FileText size={14} /> Invoice
                    </button>
                    {canCancel && (
                      <button type="button" onClick={() => setCancelTarget(b)} className="btn btn-danger-outline btn-sm">
                        <XCircle size={14} /> Cancel Booking
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyBookings;
