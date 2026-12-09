import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { TrendingUp, Calendar, Layers, Award } from 'lucide-react';
import { calculateSmartPrice, getPricingLabel } from '../services/api';

const CHART_COLORS = ['#0F213E', '#10B981', '#2563EB', '#D97706', '#6366F1'];

const OwnerAnalytics = ({ slots = [], bookings = [] }) => {
  // 1. Daily Bookings (last 7 days computed from real bookings)
  const dailyBookingsData = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' });
      const dayBookings = bookings.filter((b) => {
        const created = new Date(b.startTime || b.createdAt).toISOString().slice(0, 10);
        return created === iso && b.status !== 'CANCELLED' && b.status !== 'REJECTED';
      });
      const revenue = dayBookings.reduce((sum, b) => sum + (b.totalAmount || 0), 0);
      days.push({ day: label, bookings: dayBookings.length, revenue });
    }
    return days;
  }, [bookings]);

  // 2. Monthly Revenue (last 6 months computed from real bookings)
  const monthlyRevenueData = useMemo(() => {
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      const monthBookings = bookings.filter((b) => {
        if (!['CONFIRMED', 'COMPLETED'].includes(b.status)) return false;
        const bDate = new Date(b.startTime || b.createdAt);
        const bYm = `${bDate.getFullYear()}-${String(bDate.getMonth() + 1).padStart(2, '0')}`;
        return bYm === ym;
      });
      const revenue = monthBookings.reduce((sum, b) => sum + (b.totalAmount || 0), 0);
      months.push({ month: label, revenue, bookings: monthBookings.length });
    }
    return months;
  }, [bookings]);

  // 3. Parking Space Utilization (%)
  const utilizationData = useMemo(() => {
    return slots.map((s) => {
      const total = Math.max(1, s.totalSpots || 1);
      const occupied = Math.max(0, total - (s.availableSpots ?? total));
      const pct = Math.round((occupied / total) * 100);
      return {
        name: s.name.length > 20 ? `${s.name.slice(0, 18)}…` : s.name,
        utilization: pct,
        occupied,
        total,
      };
    });
  }, [slots]);

  // 4. Most Frequently Booked Parking Spaces
  const topSpacesData = useMemo(() => {
    const counts = {};
    bookings.forEach((b) => {
      if (b.status === 'CANCELLED' || b.status === 'REJECTED') return;
      const id = b.slotId || b.slot?._id;
      const name = b.slot?.name || slots.find((s) => s._id === id)?.name || 'Space';
      if (!counts[id]) counts[id] = { name, count: 0, revenue: 0 };
      counts[id].count += 1;
      counts[id].revenue += b.totalAmount || 0;
    });

    // Include slots with historical bookingCount if no recent bookings
    slots.forEach((s) => {
      if (!counts[s._id]) {
        counts[s._id] = { name: s.name, count: s.bookingCount || 0, revenue: 0 };
      } else {
        counts[s._id].count = Math.max(counts[s._id].count, s.bookingCount || 0);
      }
    });

    return Object.values(counts)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
      .map((item) => ({
        ...item,
        name: item.name.length > 22 ? `${item.name.slice(0, 20)}…` : item.name,
      }));
  }, [slots, bookings]);

  // 5. Smart Pricing Schedule across the day
  const avgBase = useMemo(() => {
    if (!slots.length) return 60;
    return Math.round(slots.reduce((a, s) => a + (s.pricePerHour || 60), 0) / slots.length);
  }, [slots]);

  const smartPricingRows = [2, 9, 13, 18, 22].map((hr) => {
    const smart = calculateSmartPrice(avgBase, hr, bookings.length);
    const info = getPricingLabel(hr);
    const pct = Math.round(((smart - avgBase) / Math.max(1, avgBase)) * 100);
    return {
      time: `${String(hr).padStart(2, '0')}:00`,
      label: info.label,
      tone: info.tone,
      base: avgBase,
      smart,
      pct,
    };
  });

  const tooltipStyle = {
    backgroundColor: 'var(--surface-color)',
    borderColor: 'var(--border-color)',
    borderRadius: '8px',
    color: 'var(--text-main)',
    fontSize: '12px',
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Row 1: Daily Bookings & Monthly Revenue */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold flex items-center gap-2">
              <Calendar size={17} className="text-primary" /> Daily Bookings (Last 7 Days)
            </h3>
            <span className="text-xs text-muted">Confirmed & pending</span>
          </div>
          <div style={{ height: '260px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyBookingsData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} vertical={false} />
                <XAxis dataKey="day" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="bookings"
                  name="Bookings"
                  stroke="var(--accent)"
                  fill="var(--accent)"
                  fillOpacity={0.18}
                  strokeWidth={2.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold flex items-center gap-2">
              <TrendingUp size={17} className="text-accent" /> Monthly Revenue (6 Months)
            </h3>
            <span className="text-xs text-muted">Settled & confirmed</span>
          </div>
          <div style={{ height: '260px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyRevenueData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickFormatter={(v) => `₹${v}`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`₹${val}`, 'Revenue']} />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="var(--primary)"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Utilization & Most Frequently Booked */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold flex items-center gap-2">
              <Layers size={17} className="text-info" /> Parking Space Utilization (%)
            </h3>
            <span className="text-xs text-muted">Current bay occupancy</span>
          </div>
          {utilizationData.length === 0 ? (
            <p className="text-sm text-muted py-12 text-center">Add a parking space to monitor utilization.</p>
          ) : (
            <div style={{ height: '260px', width: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={utilizationData}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickFormatter={(v) => `${v}%`} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, 'Occupancy']} />
                  <Bar dataKey="utilization" radius={[6, 6, 0, 0]}>
                    {utilizationData.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold flex items-center gap-2">
              <Award size={17} className="text-warning" /> Most Frequently Booked Spaces
            </h3>
            <span className="text-xs text-muted">Total bookings</span>
          </div>
          {topSpacesData.length === 0 ? (
            <p className="text-sm text-muted py-12 text-center">No bookings recorded yet.</p>
          ) : (
            <div style={{ height: '260px', width: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topSpacesData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} />
                  <YAxis dataKey="name" type="category" width={120} tick={{ fill: 'var(--text-main)', fontSize: 11 }} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Bookings" fill="var(--accent)" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Smart Pricing Schedule */}
      <div className="card p-0 overflow-hidden">
        <div className="p-4 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border-color)' }}>
          <div>
            <h3 className="text-base font-bold">Dynamic Hourly Pricing Impact</h3>
            <p className="text-xs text-muted">Estimated hourly rates across demand windows based on your average base rate (₹{avgBase}/hr)</p>
          </div>
        </div>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Time Window</th>
                <th>Demand Tier</th>
                <th>Base Rate</th>
                <th>Dynamic Rate</th>
                <th>Adjustment</th>
              </tr>
            </thead>
            <tbody>
              {smartPricingRows.map((row) => (
                <tr key={row.time}>
                  <td className="font-semibold tabular-nums">{row.time}</td>
                  <td>
                    <span className={`badge badge-${row.tone === 'neutral' ? 'neutral' : row.tone}`}>
                      {row.label}
                    </span>
                  </td>
                  <td className="text-muted tabular-nums">₹{row.base}</td>
                  <td className="font-bold tabular-nums">₹{row.smart}</td>
                  <td className={row.pct > 0 ? 'text-success font-semibold' : row.pct < 0 ? 'text-info font-semibold' : 'text-muted'}>
                    {row.pct > 0 ? `+${row.pct}%` : `${row.pct}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default OwnerAnalytics;
