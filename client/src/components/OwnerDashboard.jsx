import React, { useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  LayoutGrid,
  Building2,
  CalendarClock,
  BarChart3,
  Receipt,
  MessageSquare,
  Plus,
  Edit3,
  Trash2,
  Ban,
  Power,
  Check,
  X,
  Eye,
  Download,
  Clock,
  MapPin,
  TrendingUp,
} from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import { PARKING_TYPES } from '../services/mockData';
import OwnerAnalytics from './OwnerAnalytics';
import ChatList from './ChatList';
import ChatBox from './ChatBox';
import InvoiceModal from './InvoiceModal';
import { SkeletonList } from './SkeletonCard';

const OwnerDashboard = () => {
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [view, setView] = useState(searchParams.get('view') || 'overview');
  const [slots, setSlots] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bookingFilter, setBookingFilter] = useState('ALL');
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [invoiceBooking, setInvoiceBooking] = useState(null);
  const [blockModalSlot, setBlockModalSlot] = useState(null);
  const [blockForm, setBlockForm] = useState({ startDate: '', endDate: '', reason: '' });
  const [selectedChatUser, setSelectedChatUser] = useState(null);

  useEffect(() => {
    const v = searchParams.get('view');
    if (v) setView(v);
  }, [searchParams]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [slotsRes, bookingsRes] = await Promise.all([
        api.get('/slots/owner'),
        api.get('/bookings/owner-bookings'),
      ]);
      setSlots(Array.isArray(slotsRes.data) ? slotsRes.data : []);
      setBookings(Array.isArray(bookingsRes.data) ? bookingsRes.data : []);
    } catch {
      showToast('Failed to load owner workspace data', 'error');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const switchTab = (next) => {
    setView(next);
    setSearchParams({ view: next });
  };

  // KPI Metrics
  const now = Date.now();
  const currentMonthPrefix = new Date().toISOString().slice(0, 7);

  const metrics = useMemo(() => {
    const totalSpaces = slots.length;
    const activeListings = slots.filter((s) => s.isActive !== false).length;
    const currentReservations = bookings.filter((b) => {
      if (b.status !== 'CONFIRMED') return false;
      const start = new Date(b.startTime).getTime();
      const end = new Date(b.endTime).getTime();
      return start <= now && end >= now;
    }).length;
    const upcomingReservations = bookings.filter(
      (b) => ['PENDING', 'CONFIRMED'].includes(b.status) && new Date(b.endTime).getTime() >= now
    ).length;
    const monthlyRevenue = bookings
      .filter((b) => {
        if (!['CONFIRMED', 'COMPLETED'].includes(b.status)) return false;
        const d = new Date(b.startTime || b.createdAt).toISOString().slice(0, 7);
        return d === currentMonthPrefix;
      })
      .reduce((sum, b) => sum + (b.totalAmount || 0), 0);

    return {
      totalSpaces,
      activeListings,
      currentReservations,
      upcomingReservations,
      monthlyRevenue,
    };
  }, [slots, bookings, now, currentMonthPrefix]);

  const pendingBookings = useMemo(
    () => bookings.filter((b) => b.status === 'PENDING'),
    [bookings]
  );

  const filteredBookings = useMemo(() => {
    if (bookingFilter === 'ALL') return bookings;
    if (bookingFilter === 'UPCOMING') {
      return bookings.filter((b) => ['PENDING', 'CONFIRMED'].includes(b.status) && new Date(b.endTime).getTime() >= now);
    }
    return bookings.filter((b) => b.status === bookingFilter);
  }, [bookings, bookingFilter, now]);

  const handleBookingAction = async (bookingId, status) => {
    try {
      await api.put(`/bookings/${bookingId}`, { status });
      showToast(`Booking ${status.toLowerCase()}`, status === 'CONFIRMED' ? 'success' : 'info');
      setSelectedBooking(null);
      fetchData();
    } catch (err) {
      showToast(err?.response?.data?.msg || 'Failed to update booking', 'error');
    }
  };

  const handleToggleSlotActive = async (slot) => {
    try {
      await api.put(`/slots/${slot._id}`, { isActive: !(slot.isActive !== false) });
      showToast(
        slot.isActive !== false ? `${slot.name} paused` : `${slot.name} is now active`,
        'info'
      );
      fetchData();
    } catch {
      showToast('Failed to update listing status', 'error');
    }
  };

  const handleDeleteSlot = async (slot) => {
    if (!window.confirm(`Delete "${slot.name}"? This action cannot be undone.`)) return;
    try {
      await api.delete(`/slots/${slot._id}`);
      showToast('Parking space removed', 'info');
      fetchData();
    } catch {
      showToast('Failed to delete parking space', 'error');
    }
  };

  const handleAddBlockPeriod = async (e) => {
    e.preventDefault();
    if (!blockModalSlot) return;
    try {
      const res = await api.post(`/slots/${blockModalSlot._id}/block`, blockForm);
      setBlockModalSlot(res.data);
      setBlockForm({ startDate: '', endDate: '', reason: '' });
      showToast('Blocked period added', 'success');
      fetchData();
    } catch {
      showToast('Failed to add blocked period', 'error');
    }
  };

  const handleRemoveBlockPeriod = async (slotId, blockId) => {
    try {
      const res = await api.delete(`/slots/${slotId}/block/${blockId}`);
      setBlockModalSlot(res.data);
      showToast('Blocked period removed', 'info');
      fetchData();
    } catch {
      showToast('Failed to remove blocked period', 'error');
    }
  };

  const exportTransactionsCsv = () => {
    const rows = [
      ['Invoice', 'Date', 'Customer', 'Parking Space', 'Duration(h)', 'Status', 'Payment', 'Amount(INR)'],
      ...bookings.map((b) => [
        b.invoiceNumber || b._id,
        new Date(b.createdAt).toISOString().slice(0, 10),
        b.driver?.name || 'Driver',
        b.slot?.name || '',
        b.hours || 1,
        b.status,
        b.paymentMethod || 'CARD',
        b.totalAmount || 0,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `parksphere-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const TABS = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'spaces', label: `Spaces (${slots.length})`, icon: Building2 },
    { id: 'bookings', label: `Reservations (${pendingBookings.length > 0 ? `${pendingBookings.length} pending` : bookings.length})`, icon: CalendarClock },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'transactions', label: 'Revenue', icon: Receipt },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
  ];

  return (
    <div className="dashboard-page pt-header">
      {selectedChatUser && (
        <ChatBox
          receiverId={selectedChatUser._id}
          receiverName={selectedChatUser.name}
          onClose={() => setSelectedChatUser(null)}
        />
      )}

      {invoiceBooking && (
        <InvoiceModal booking={invoiceBooking} onClose={() => setInvoiceBooking(null)} />
      )}

      {/* Customer Booking Details Modal */}
      {selectedBooking && (
        <div className="modal-backdrop" onClick={() => setSelectedBooking(null)}>
          <div className="modal-panel p-6 animate-slide-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-4 pb-3" style={{ borderBottom: '1px solid var(--border-color)' }}>
              <div>
                <span className="text-xs text-muted uppercase font-semibold">Reservation Details</span>
                <h3 className="text-lg font-bold">{selectedBooking.slot?.name}</h3>
              </div>
              <button type="button" onClick={() => setSelectedBooking(null)} className="btn-ghost p-1">
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm mb-5">
              <div>
                <div className="text-xs text-muted">Customer Name</div>
                <div className="font-semibold">{selectedBooking.driver?.name || 'Driver'}</div>
              </div>
              <div>
                <div className="text-xs text-muted">Phone / Email</div>
                <div className="font-semibold">{selectedBooking.driver?.phone || selectedBooking.driver?.email || '—'}</div>
              </div>
              <div>
                <div className="text-xs text-muted">Vehicle Plate</div>
                <div className="font-semibold">{selectedBooking.vehicleNumber || selectedBooking.driver?.vehicleNumber || '—'}</div>
              </div>
              <div>
                <div className="text-xs text-muted">Invoice & Payment</div>
                <div className="font-semibold">{selectedBooking.invoiceNumber} · {selectedBooking.paymentMethod || 'CARD'}</div>
              </div>
              <div>
                <div className="text-xs text-muted">Check-in</div>
                <div className="font-semibold">{new Date(selectedBooking.startTime).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</div>
              </div>
              <div>
                <div className="text-xs text-muted">Check-out</div>
                <div className="font-semibold">{new Date(selectedBooking.endTime).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</div>
              </div>
            </div>

            <div className="p-3 rounded-lg mb-5 flex justify-between items-center" style={{ backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}>
              <span className="text-sm font-medium">Total Booking Value ({selectedBooking.hours || 1}h)</span>
              <span className="text-lg font-black text-primary tabular-nums">₹{selectedBooking.totalAmount}</span>
            </div>

            <div className="flex flex-wrap gap-2 justify-end">
              {selectedBooking.driver?._id && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedChatUser({ _id: selectedBooking.driver._id, name: selectedBooking.driver.name });
                    setSelectedBooking(null);
                  }}
                  className="btn btn-outline btn-sm"
                >
                  <MessageSquare size={14} /> Message Driver
                </button>
              )}
              {selectedBooking.status === 'PENDING' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleBookingAction(selectedBooking._id, 'REJECTED')}
                    className="btn btn-danger-outline btn-sm"
                  >
                    <X size={14} /> Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBookingAction(selectedBooking._id, 'CONFIRMED')}
                    className="btn btn-accent btn-sm"
                  >
                    <Check size={14} /> Approve
                  </button>
                </>
              )}
              {selectedBooking.status === 'CONFIRMED' && (
                <button
                  type="button"
                  onClick={() => handleBookingAction(selectedBooking._id, 'COMPLETED')}
                  className="btn btn-primary btn-sm"
                >
                  Mark Completed
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Block Dates Modal */}
      {blockModalSlot && (
        <div className="modal-backdrop" onClick={() => setBlockModalSlot(null)}>
          <div className="modal-panel p-6 animate-slide-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-4 pb-3" style={{ borderBottom: '1px solid var(--border-color)' }}>
              <div>
                <h3 className="text-lg font-bold">Block Dates & Maintenance</h3>
                <p className="text-xs text-muted">{blockModalSlot.name}</p>
              </div>
              <button type="button" onClick={() => setBlockModalSlot(null)} className="btn-ghost p-1">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddBlockPeriod} className="mb-5">
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="input-label">From Date</label>
                  <input
                    type="date"
                    className="input-field"
                    min={new Date().toISOString().slice(0, 10)}
                    value={blockForm.startDate}
                    onChange={(e) => setBlockForm({ ...blockForm, startDate: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="input-label">To Date</label>
                  <input
                    type="date"
                    className="input-field"
                    min={blockForm.startDate || new Date().toISOString().slice(0, 10)}
                    value={blockForm.endDate}
                    onChange={(e) => setBlockForm({ ...blockForm, endDate: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="input-group">
                <label className="input-label">Reason (optional)</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Scheduled resurfacing or private event"
                  value={blockForm.reason}
                  onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-primary w-full btn-sm">
                <Ban size={14} /> Block Selected Dates
              </button>
            </form>

            <div>
              <h4 className="text-xs font-bold uppercase text-muted mb-2">Active Blocked Periods</h4>
              {!blockModalSlot.blockedDates?.length ? (
                <p className="text-xs text-muted">No dates blocked for this facility.</p>
              ) : (
                <div className="flex flex-col gap-2" style={{ maxHeight: '180px', overflowY: 'auto' }}>
                  {blockModalSlot.blockedDates.map((bp) => (
                    <div
                      key={bp.id}
                      className="flex items-center justify-between p-2 rounded text-xs"
                      style={{ backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}
                    >
                      <div>
                        <span className="font-semibold">
                          {bp.startDate?.slice(0, 10)} → {bp.endDate?.slice(0, 10)}
                        </span>
                        {bp.reason && <span className="text-muted ml-2">({bp.reason})</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveBlockPeriod(blockModalSlot._id, bp.id)}
                        className="text-danger font-semibold"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="container">
        {/* Header */}
        <div className="dashboard-header flex justify-between items-end flex-wrap gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold mb-1">Owner Operations Console</h1>
            <p className="text-sm text-muted">
              Manage your parking facilities, availability schedules, customer bookings, and revenue.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <Link to="/add-parking" className="btn btn-accent btn-sm">
              <Plus size={15} /> Add Parking Space
            </Link>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="tabs-container mb-6" style={{ display: 'inline-flex', flexWrap: 'wrap' }}>
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => switchTab(t.id)}
                className={`tab-btn flex items-center gap-2 ${view === t.id ? 'active' : ''}`}
              >
                <Icon size={15} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* OVERVIEW */}
        {view === 'overview' && (
          <div className="animate-fade flex flex-col gap-6">
            {/* 5 Core KPIs */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="card p-4">
                <div className="text-xs font-semibold text-muted mb-1">Total Parking Spaces</div>
                <div className="text-2xl font-black tabular-nums">{metrics.totalSpaces}</div>
                <div className="text-xs text-muted mt-1">Owned facilities</div>
              </div>
              <div className="card p-4">
                <div className="text-xs font-semibold text-muted mb-1">Active Listings</div>
                <div className="text-2xl font-black text-accent tabular-nums">{metrics.activeListings}</div>
                <div className="text-xs text-muted mt-1">Visible to drivers</div>
              </div>
              <div className="card p-4">
                <div className="text-xs font-semibold text-muted mb-1">Current Reservations</div>
                <div className="text-2xl font-black text-info tabular-nums">{metrics.currentReservations}</div>
                <div className="text-xs text-muted mt-1">In progress now</div>
              </div>
              <div className="card p-4">
                <div className="text-xs font-semibold text-muted mb-1">Upcoming Reservations</div>
                <div className="text-2xl font-black text-primary tabular-nums">{metrics.upcomingReservations}</div>
                <div className="text-xs text-muted mt-1">{pendingBookings.length} awaiting approval</div>
              </div>
              <div className="card p-4">
                <div className="text-xs font-semibold text-muted mb-1 flex items-center justify-between">
                  <span>Monthly Revenue</span>
                  <TrendingUp size={14} className="text-accent" />
                </div>
                <div className="text-2xl font-black text-primary tabular-nums">₹{metrics.monthlyRevenue.toLocaleString()}</div>
                <div className="text-xs text-muted mt-1">Current calendar month</div>
              </div>
            </div>

            {/* Pending Approval Requests */}
            <div className="card p-0 overflow-hidden">
              <div className="p-4 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border-color)' }}>
                <div>
                  <h2 className="text-base font-bold">Pending Booking Requests</h2>
                  <p className="text-xs text-muted">Review and approve or reject incoming driver reservations</p>
                </div>
                <button type="button" onClick={() => switchTab('bookings')} className="btn btn-outline btn-sm">
                  View All Reservations
                </button>
              </div>

              {loading ? (
                <div className="p-4"><SkeletonList count={2} /></div>
              ) : pendingBookings.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted">
                  All caught up! No pending booking approvals right now.
                </div>
              ) : (
                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Driver</th>
                        <th>Parking Space</th>
                        <th>Window</th>
                        <th>Amount</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingBookings.map((b) => (
                        <tr key={b._id}>
                          <td>
                            <div className="font-semibold">{b.driver?.name || 'Driver'}</div>
                            <div className="text-xs text-muted">{b.vehicleNumber || b.driver?.phone || ''}</div>
                          </td>
                          <td>{b.slot?.name}</td>
                          <td className="text-xs">
                            {new Date(b.startTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })} ({b.hours || 1}h)
                          </td>
                          <td className="font-bold text-primary tabular-nums">₹{b.totalAmount}</td>
                          <td className="text-right">
                            <div className="inline-flex gap-2">
                              <button type="button" onClick={() => setSelectedBooking(b)} className="btn btn-outline btn-sm">
                                <Eye size={13} /> Details
                              </button>
                              <button type="button" onClick={() => handleBookingAction(b._id, 'CONFIRMED')} className="btn btn-accent btn-sm">
                                <Check size={13} /> Approve
                              </button>
                              <button type="button" onClick={() => handleBookingAction(b._id, 'REJECTED')} className="btn btn-danger-outline btn-sm">
                                <X size={13} /> Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SPACES MANAGEMENT */}
        {view === 'spaces' && (
          <div className="animate-fade">
            {loading ? (
              <SkeletonList count={3} />
            ) : slots.length === 0 ? (
              <div className="card text-center py-12">
                <Building2 size={38} className="text-muted mx-auto mb-3" />
                <h3 className="text-base font-bold mb-1">No Parking Locations Listed</h3>
                <p className="text-sm text-muted mb-5">Publish your first parking location to start receiving bookings.</p>
                <Link to="/add-parking" className="btn btn-primary btn-sm">
                  <Plus size={14} /> Add Parking Space
                </Link>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-5">
                {slots.map((s) => {
                  const isActive = s.isActive !== false;
                  const typeLabel = PARKING_TYPES.find((t) => t.value === s.parkingType)?.label || 'Covered';
                  return (
                    <div key={s._id} className="card p-5 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className={`badge ${isActive ? 'badge-success' : 'badge-neutral'}`}>
                                {isActive ? 'Active' : 'Paused'}
                              </span>
                              <span className="badge badge-neutral">{typeLabel}</span>
                            </div>
                            <h3 className="text-lg font-bold">{s.name}</h3>
                            <p className="text-xs text-muted flex items-center gap-1 mt-1">
                              <MapPin size={12} /> {s.address}
                            </p>
                          </div>
                          <div className="text-right">
                            <div className="text-xl font-black text-primary tabular-nums">₹{s.pricePerHour}/hr</div>
                            <div className="text-xs text-muted">Base Rate</div>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 p-3 rounded-lg my-3 text-xs" style={{ backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}>
                          <div>
                            <div className="text-muted">Capacity</div>
                            <div className="font-bold">{s.availableSpots}/{s.totalSpots} open</div>
                          </div>
                          <div>
                            <div className="text-muted">Hours</div>
                            <div className="font-bold">{s.availability?.startTime || '00:00'}–{s.availability?.endTime || '23:59'}</div>
                          </div>
                          <div>
                            <div className="text-muted">Blocked Dates</div>
                            <div className="font-bold">{s.blockedDates?.length || 0} period(s)</div>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-3" style={{ borderTop: '1px solid var(--border-color)' }}>
                        <button
                          type="button"
                          onClick={() => navigate(`/edit-parking/${s._id}`)}
                          className="btn btn-outline btn-sm"
                        >
                          <Edit3 size={13} /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setBlockModalSlot(s)}
                          className="btn btn-outline btn-sm"
                        >
                          <Ban size={13} /> Block Dates
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSlotActive(s)}
                          className="btn btn-outline btn-sm"
                        >
                          <Power size={13} /> {isActive ? 'Pause' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSlot(s)}
                          className="btn btn-danger-outline btn-sm"
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* RESERVATIONS */}
        {view === 'bookings' && (
          <div className="animate-fade">
            <div className="flex flex-wrap gap-2 mb-4">
              {['ALL', 'PENDING', 'UPCOMING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'REJECTED'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setBookingFilter(f)}
                  className={`btn btn-sm ${bookingFilter === f ? 'btn-primary' : 'btn-outline'}`}
                >
                  {f}
                </button>
              ))}
            </div>

            <div className="card p-0 overflow-hidden">
              {filteredBookings.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted">No reservations in this filter.</div>
              ) : (
                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Invoice</th>
                        <th>Customer</th>
                        <th>Parking Space</th>
                        <th>Schedule</th>
                        <th>Status</th>
                        <th>Amount</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBookings.map((b) => (
                        <tr key={b._id}>
                          <td className="font-mono text-xs">{b.invoiceNumber || b._id.slice(-6)}</td>
                          <td>
                            <div className="font-semibold">{b.driver?.name || 'Driver'}</div>
                            <div className="text-xs text-muted">{b.vehicleNumber || b.driver?.email || ''}</div>
                          </td>
                          <td>{b.slot?.name}</td>
                          <td className="text-xs">
                            <div>{new Date(b.startTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</div>
                            <div className="text-muted flex items-center gap-1"><Clock size={11} /> {b.hours || 1}h</div>
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                b.status === 'CONFIRMED'
                                  ? 'badge-success'
                                  : b.status === 'PENDING'
                                    ? 'badge-warning'
                                    : b.status === 'COMPLETED'
                                      ? 'badge-info'
                                      : 'badge-danger'
                              }`}
                            >
                              {b.status}
                            </span>
                          </td>
                          <td className="font-bold tabular-nums">₹{b.totalAmount}</td>
                          <td className="text-right">
                            <div className="inline-flex gap-2">
                              <button type="button" onClick={() => setSelectedBooking(b)} className="btn btn-outline btn-sm">
                                Details
                              </button>
                              {b.status === 'PENDING' && (
                                <button type="button" onClick={() => handleBookingAction(b._id, 'CONFIRMED')} className="btn btn-accent btn-sm">
                                  Approve
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ANALYTICS */}
        {view === 'analytics' && (
          <div className="animate-fade">
            <OwnerAnalytics slots={slots} bookings={bookings} />
          </div>
        )}

        {/* REVENUE & TRANSACTIONS */}
        {view === 'transactions' && (
          <div className="animate-fade">
            <div className="card p-0 overflow-hidden">
              <div className="p-4 flex flex-wrap items-center justify-between gap-3" style={{ borderBottom: '1px solid var(--border-color)' }}>
                <div>
                  <h2 className="text-base font-bold">Revenue & Transaction History</h2>
                  <p className="text-xs text-muted">Complete settlement ledger across your parking locations</p>
                </div>
                <button type="button" onClick={exportTransactionsCsv} className="btn btn-outline btn-sm">
                  <Download size={14} /> Export CSV
                </button>
              </div>
              {bookings.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted">No transactions recorded yet.</div>
              ) : (
                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Invoice #</th>
                        <th>Date</th>
                        <th>Customer</th>
                        <th>Space</th>
                        <th>Method</th>
                        <th>Status</th>
                        <th className="text-right">Amount</th>
                        <th className="text-right">Receipt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map((b) => (
                        <tr key={b._id}>
                          <td className="font-semibold text-xs tabular-nums">{b.invoiceNumber || b._id.slice(-6)}</td>
                          <td className="text-xs text-muted">{new Date(b.createdAt).toLocaleDateString()}</td>
                          <td>{b.driver?.name || 'Driver'}</td>
                          <td>{b.slot?.name}</td>
                          <td className="text-xs">{b.paymentMethod || 'CARD'}</td>
                          <td>
                            <span className={`badge ${['CONFIRMED', 'COMPLETED'].includes(b.status) ? 'badge-success' : b.status === 'PENDING' ? 'badge-warning' : 'badge-danger'}`}>
                              {b.status}
                            </span>
                          </td>
                          <td className="text-right font-bold tabular-nums">₹{b.totalAmount}</td>
                          <td className="text-right">
                            <button type="button" onClick={() => setInvoiceBooking(b)} className="btn btn-outline btn-sm">
                              Invoice
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* MESSAGES */}
        {view === 'messages' && (
          <div className="animate-fade">
            <h2 className="text-lg font-bold mb-4">Driver Inquiries</h2>
            <ChatList onSelectUser={setSelectedChatUser} />
          </div>
        )}
      </div>
    </div>
  );
};

export default OwnerDashboard;
