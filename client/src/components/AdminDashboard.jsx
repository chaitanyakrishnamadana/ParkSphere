import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Building2,
  CalendarClock,
  IndianRupee,
  LayoutGrid,
  Search,
  Trash2,
  Power,
  ShieldCheck,
  Eye,
  FileText,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { PARKING_TYPES } from '../services/mockData';
import InvoiceModal from './InvoiceModal';
import { SkeletonList } from './SkeletonCard';

const COLORS = ['#0F213E', '#10B981', '#2563EB', '#D97706', '#EF4444'];

const AdminDashboard = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [users, setUsers] = useState([]);
  const [slots, setSlots] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('overview'); // overview | users | spaces | bookings

  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [spaceSearch, setSpaceSearch] = useState('');
  const [bookingFilter, setBookingFilter] = useState('ALL');
  const [invoiceBooking, setInvoiceBooking] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [usersRes, slotsRes, overviewRes, bookingsRes] = await Promise.all([
        api.get('/users'),
        api.get('/slots'),
        api.get('/admin/overview'),
        api.get('/admin/bookings'),
      ]);
      setUsers(Array.isArray(usersRes.data) ? usersRes.data : []);
      setSlots(Array.isArray(slotsRes.data) ? slotsRes.data : []);
      setOverview(overviewRes.data || {});
      setBookings(Array.isArray(bookingsRes.data) ? bookingsRes.data : []);
    } catch {
      showToast('Failed to load admin console data', 'error');
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const totalUsers = overview?.totalUsers ?? users.length;
  const totalOwners = overview?.totalOwners ?? users.filter((u) => u.role === 'OWNER').length;
  const totalDrivers = overview?.totalDrivers ?? users.filter((u) => u.role === 'DRIVER').length;
  const totalSpaces = overview?.totalSpaces ?? slots.length;
  const activeSpaces = overview?.activeSpaces ?? slots.filter((s) => s.isActive !== false).length;
  const totalBookings = overview?.totalBookings ?? bookings.length;
  const totalRevenue =
    overview?.totalRevenue ??
    bookings
      .filter((b) => ['CONFIRMED', 'COMPLETED'].includes(b.status))
      .reduce((sum, b) => sum + (b.totalAmount || 0), 0);

  const userById = useMemo(() => {
    const map = {};
    users.forEach((u) => {
      map[u._id] = u;
    });
    return map;
  }, [users]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
      const q = userSearch.trim().toLowerCase();
      const matchQ =
        !q || u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q);
      return matchRole && matchQ;
    });
  }, [users, roleFilter, userSearch]);

  const filteredSlots = useMemo(() => {
    const q = spaceSearch.trim().toLowerCase();
    if (!q) return slots;
    return slots.filter(
      (s) =>
        s.name?.toLowerCase().includes(q) ||
        s.address?.toLowerCase().includes(q)
    );
  }, [slots, spaceSearch]);

  const filteredBookings = useMemo(() => {
    if (bookingFilter === 'ALL') return bookings;
    return bookings.filter((b) => b.status === bookingFilter);
  }, [bookings, bookingFilter]);

  const roleChartData = [
    { name: 'Drivers', value: totalDrivers },
    { name: 'Owners', value: totalOwners },
    { name: 'Admins', value: Math.max(0, totalUsers - totalDrivers - totalOwners) },
  ];

  const bookingStatusData = useMemo(() => {
    const counts = { CONFIRMED: 0, PENDING: 0, COMPLETED: 0, CANCELLED: 0, REJECTED: 0 };
    bookings.forEach((b) => {
      counts[b.status] = (counts[b.status] || 0) + 1;
    });
    return Object.entries(counts).map(([status, count]) => ({ status, count }));
  }, [bookings]);

  const handleToggleUserStatus = async (u) => {
    try {
      await api.put(`/users/${u._id}/status`);
      showToast(
        u.active === false ? `${u.name} reactivated` : `${u.name} suspended`,
        'info'
      );
      fetchData();
    } catch (err) {
      showToast(err?.response?.data?.msg || 'Failed to update user status', 'error');
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Permanently delete user "${u.name}"?`)) return;
    try {
      await api.delete(`/admin/users/${u._id}`);
      showToast('User removed', 'info');
      fetchData();
    } catch {
      showToast('Failed to delete user', 'error');
    }
  };

  const handleToggleSlotActive = async (slot) => {
    try {
      await api.put(`/slots/${slot._id}`, { isActive: !(slot.isActive !== false) });
      showToast(
        slot.isActive !== false ? `${slot.name} paused` : `${slot.name} activated`,
        'info'
      );
      fetchData();
    } catch {
      showToast('Failed to update parking space status', 'error');
    }
  };

  const handleDeleteSlot = async (slot) => {
    if (!window.confirm(`Remove parking space "${slot.name}"?`)) return;
    try {
      await api.delete(`/admin/slots/${slot._id}`);
      showToast('Parking space removed', 'info');
      fetchData();
    } catch {
      showToast('Failed to remove parking space', 'error');
    }
  };

  const TABS = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'users', label: `Users & Owners (${totalUsers})`, icon: Users },
    { id: 'spaces', label: `Parking Spaces (${totalSpaces})`, icon: Building2 },
    { id: 'bookings', label: `Bookings (${totalBookings})`, icon: CalendarClock },
  ];

  const tooltipStyle = {
    backgroundColor: 'var(--surface-color)',
    borderColor: 'var(--border-color)',
    borderRadius: '8px',
    color: 'var(--text-main)',
    fontSize: '12px',
  };

  return (
    <div className="dashboard-page pt-header pb-12">
      {invoiceBooking && (
        <InvoiceModal booking={invoiceBooking} onClose={() => setInvoiceBooking(null)} />
      )}

      <div className="container">
        <div className="dashboard-header flex justify-between items-end flex-wrap gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-2xl font-bold">Platform Administration</h1>
              <span className="badge badge-neutral">
                <ShieldCheck size={12} className="text-accent" /> Admin
              </span>
            </div>
            <p className="text-sm text-muted">
              Centralized oversight of drivers, parking owners, facility listings, and transactions.
            </p>
          </div>
        </div>

        <div className="tabs-container mb-6" style={{ display: 'inline-flex', flexWrap: 'wrap' }}>
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setView(t.id)}
                className={`tab-btn flex items-center gap-2 ${view === t.id ? 'active' : ''}`}
              >
                <Icon size={15} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <SkeletonList count={4} />
        ) : (
          <>
            {/* OVERVIEW */}
            {view === 'overview' && (
              <div className="animate-fade flex flex-col gap-6">
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="card p-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-muted mb-2">
                      <span>Total Users</span>
                      <Users size={16} className="text-primary" />
                    </div>
                    <div className="text-2xl font-black tabular-nums">{totalUsers}</div>
                    <div className="text-xs text-muted mt-1">{totalDrivers} drivers registered</div>
                  </div>

                  <div className="card p-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-muted mb-2">
                      <span>Total Parking Owners</span>
                      <ShieldCheck size={16} className="text-info" />
                    </div>
                    <div className="text-2xl font-black text-info tabular-nums">{totalOwners}</div>
                    <div className="text-xs text-muted mt-1">Verified space operators</div>
                  </div>

                  <div className="card p-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-muted mb-2">
                      <span>Total Parking Spaces</span>
                      <Building2 size={16} className="text-accent" />
                    </div>
                    <div className="text-2xl font-black text-accent tabular-nums">{totalSpaces}</div>
                    <div className="text-xs text-muted mt-1">{activeSpaces} active listings</div>
                  </div>

                  <div className="card p-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-muted mb-2">
                      <span>Platform Revenue</span>
                      <IndianRupee size={16} className="text-primary" />
                    </div>
                    <div className="text-2xl font-black text-primary tabular-nums">₹{totalRevenue.toLocaleString()}</div>
                    <div className="text-xs text-muted mt-1">Across {totalBookings} bookings</div>
                  </div>
                </div>

                {/* Charts */}
                <div className="grid lg:grid-cols-2 gap-6">
                  <div className="card p-5">
                    <h3 className="text-base font-bold mb-4">Bookings by Status</h3>
                    <div style={{ height: '250px', width: '100%' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={bookingStatusData}>
                          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} vertical={false} />
                          <XAxis dataKey="status" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} />
                          <YAxis allowDecimals={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} />
                          <Tooltip contentStyle={tooltipStyle} />
                          <Bar dataKey="count" name="Bookings" radius={[6, 6, 0, 0]}>
                            {bookingStatusData.map((_, idx) => (
                              <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="card p-5">
                    <h3 className="text-base font-bold mb-4">Account Role Breakdown</h3>
                    <div style={{ height: '250px', width: '100%' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={roleChartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={88}
                            paddingAngle={4}
                            dataKey="value"
                          >
                            {roleChartData.map((_, idx) => (
                              <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={tooltipStyle} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex justify-center gap-5 text-xs">
                      {roleChartData.map((r, idx) => (
                        <span key={r.name} className="flex items-center gap-2 font-medium">
                          <span style={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: COLORS[idx] }} />
                          {r.name}: {r.value}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* USERS & OWNERS */}
            {view === 'users' && (
              <div className="animate-fade flex flex-col gap-4">
                <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="relative flex-1" style={{ minWidth: '220px' }}>
                    <Search size={15} className="text-muted" style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)' }} />
                    <input
                      type="text"
                      className="input-field"
                      style={{ paddingLeft: '2.2rem' }}
                      placeholder="Search users by name or email..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                    />
                  </div>
                  <div className="flex gap-2">
                    {['ALL', 'DRIVER', 'OWNER', 'ADMIN'].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRoleFilter(r)}
                        className={`btn btn-sm ${roleFilter === r ? 'btn-primary' : 'btn-outline'}`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="card p-0 overflow-hidden">
                  <div className="data-table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>User</th>
                          <th>Role</th>
                          <th>Status</th>
                          <th>Joined</th>
                          <th className="text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredUsers.map((u) => {
                          const isActive = u.active !== false;
                          return (
                            <tr key={u._id}>
                              <td>
                                <div className="flex items-center gap-3">
                                  <div className="avatar" style={{ width: '2rem', height: '2rem', fontSize: '0.75rem' }}>
                                    {u.name?.charAt(0)?.toUpperCase() || 'U'}
                                  </div>
                                  <div>
                                    <div className="font-semibold text-sm">{u.name}</div>
                                    <div className="text-xs text-muted">{u.email}</div>
                                  </div>
                                </div>
                              </td>
                              <td>
                                <span
                                  className={`badge ${
                                    u.role === 'ADMIN'
                                      ? 'badge-danger'
                                      : u.role === 'OWNER'
                                        ? 'badge-info'
                                        : 'badge-success'
                                  }`}
                                >
                                  {u.role}
                                </span>
                              </td>
                              <td>
                                <span className={`badge ${isActive ? 'badge-success' : 'badge-warning'}`}>
                                  {isActive ? 'Active' : 'Suspended'}
                                </span>
                              </td>
                              <td className="text-xs text-muted">
                                {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
                              </td>
                              <td className="text-right">
                                {u.role !== 'ADMIN' && (
                                  <div className="inline-flex gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleUserStatus(u)}
                                      className="btn btn-outline btn-sm"
                                      title={isActive ? 'Suspend account' : 'Reactivate account'}
                                    >
                                      {isActive ? <UserX size={13} /> : <UserCheck size={13} />}
                                      {isActive ? 'Suspend' : 'Activate'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteUser(u)}
                                      className="btn btn-danger-outline btn-sm"
                                    >
                                      <Trash2 size={13} /> Delete
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* PARKING SPACES */}
            {view === 'spaces' && (
              <div className="animate-fade flex flex-col gap-4">
                <div className="card p-4">
                  <div className="relative" style={{ maxWidth: '24rem' }}>
                    <Search size={15} className="text-muted" style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)' }} />
                    <input
                      type="text"
                      className="input-field"
                      style={{ paddingLeft: '2.2rem' }}
                      placeholder="Search parking facilities or address..."
                      value={spaceSearch}
                      onChange={(e) => setSpaceSearch(e.target.value)}
                    />
                  </div>
                </div>

                <div className="card p-0 overflow-hidden">
                  <div className="data-table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Parking Space</th>
                          <th>Owner</th>
                          <th>Type</th>
                          <th>Rate & Capacity</th>
                          <th>Status</th>
                          <th className="text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredSlots.map((s) => {
                          const isActive = s.isActive !== false;
                          const ownerId = typeof s.owner === 'string' ? s.owner : s.owner?._id;
                          const ownerName = s.ownerDetails?.name || userById[ownerId]?.name || ownerId;
                          const typeLabel = PARKING_TYPES.find((t) => t.value === s.parkingType)?.label || 'Covered';

                          return (
                            <tr key={s._id}>
                              <td>
                                <div className="font-semibold text-sm">{s.name}</div>
                                <div className="text-xs text-muted line-clamp-1">{s.address}</div>
                              </td>
                              <td className="text-xs">{ownerName}</td>
                              <td><span className="badge badge-neutral">{typeLabel}</span></td>
                              <td>
                                <div className="font-bold text-primary text-sm tabular-nums">₹{s.pricePerHour}/hr</div>
                                <div className="text-xs text-muted">{s.availableSpots}/{s.totalSpots} spots</div>
                              </td>
                              <td>
                                <span className={`badge ${isActive ? 'badge-success' : 'badge-neutral'}`}>
                                  {isActive ? 'Active' : 'Paused'}
                                </span>
                              </td>
                              <td className="text-right">
                                <div className="inline-flex gap-2">
                                  <button type="button" onClick={() => navigate(`/slot/${s._id}`)} className="btn btn-outline btn-sm">
                                    <Eye size={13} /> View
                                  </button>
                                  <button type="button" onClick={() => handleToggleSlotActive(s)} className="btn btn-outline btn-sm">
                                    <Power size={13} /> {isActive ? 'Pause' : 'Enable'}
                                  </button>
                                  <button type="button" onClick={() => handleDeleteSlot(s)} className="btn btn-danger-outline btn-sm">
                                    <Trash2 size={13} /> Remove
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ALL BOOKINGS */}
            {view === 'bookings' && (
              <div className="animate-fade flex flex-col gap-4">
                <div className="flex flex-wrap gap-2">
                  {['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'REJECTED'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setBookingFilter(st)}
                      className={`btn btn-sm ${bookingFilter === st ? 'btn-primary' : 'btn-outline'}`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <div className="card p-0 overflow-hidden">
                  <div className="data-table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Invoice #</th>
                          <th>Driver</th>
                          <th>Parking Space</th>
                          <th>Date</th>
                          <th>Status</th>
                          <th className="text-right">Amount</th>
                          <th className="text-right">Invoice</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredBookings.map((b) => (
                          <tr key={b._id}>
                            <td className="font-mono text-xs">{b.invoiceNumber || b._id.slice(-6)}</td>
                            <td>
                              <div className="font-semibold">{b.driver?.name || 'Driver'}</div>
                              <div className="text-xs text-muted">{b.driver?.email || ''}</div>
                            </td>
                            <td>{b.slot?.name || '—'}</td>
                            <td className="text-xs text-muted">
                              {new Date(b.startTime).toLocaleDateString()} ({b.hours || 1}h)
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
                            <td className="text-right font-bold tabular-nums">₹{b.totalAmount}</td>
                            <td className="text-right">
                              <button type="button" onClick={() => setInvoiceBooking(b)} className="btn btn-outline btn-sm">
                                <FileText size={13} /> View
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
