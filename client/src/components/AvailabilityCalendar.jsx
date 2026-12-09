import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Calendar, Clock, Ban, CheckCircle2 } from 'lucide-react';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 16 }, (_, i) => i + 6); // 06:00 to 21:00

const AvailabilityCalendar = ({ slot, bookings = [], selectedDate, onSelectDate }) => {
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const [viewMonth, setViewMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const activeDateStr = selectedDate || today.toISOString().slice(0, 10);

  const monthDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDayIdx = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < firstDayIdx; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) {
      const dateObj = new Date(year, month, d);
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso, dateObj });
    }
    return cells;
  }, [viewMonth]);

  const isDateBlocked = (iso) => {
    if (!slot?.blockedDates?.length) return false;
    return slot.blockedDates.some(
      (bp) => iso >= bp.startDate?.slice(0, 10) && iso <= bp.endDate?.slice(0, 10)
    );
  };

  const getBookingsCountForDate = (iso) => {
    return bookings.filter((b) => {
      if (['CANCELLED', 'REJECTED'].includes(b.status)) return false;
      const bStart = new Date(b.startTime).toISOString().slice(0, 10);
      const bEnd = new Date(b.endTime).toISOString().slice(0, 10);
      return iso >= bStart && iso <= bEnd;
    }).length;
  };

  const selectedDateBlocked = isDateBlocked(activeDateStr);

  // Compute hourly spot occupancy for the selected day
  const hourlyStatus = useMemo(() => {
    const total = slot?.totalSpots || 1;
    const openHour = parseInt((slot?.availability?.startTime || '00:00').split(':')[0], 10);
    const closeHour = parseInt((slot?.availability?.endTime || '23:59').split(':')[0], 10);

    return HOURS.map((h) => {
      const withinOperating = h >= openHour && h <= closeHour;
      if (!withinOperating || selectedDateBlocked) {
        return { hour: h, status: 'closed', free: 0 };
      }
      const slotStart = new Date(`${activeDateStr}T${String(h).padStart(2, '0')}:00:00`).getTime();
      const slotEnd = slotStart + 3600000;

      const overlapping = bookings.filter((b) => {
        if (['CANCELLED', 'REJECTED'].includes(b.status)) return false;
        const bs = new Date(b.startTime).getTime();
        const be = new Date(b.endTime).getTime();
        return bs < slotEnd && be > slotStart;
      }).length;

      const free = Math.max(0, total - overlapping);
      return {
        hour: h,
        status: free === 0 ? 'full' : free <= Math.ceil(total * 0.25) ? 'limited' : 'open',
        free,
      };
    });
  }, [activeDateStr, bookings, slot, selectedDateBlocked]);

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Calendar size={18} className="text-primary" />
          <h3 className="text-base font-bold">Availability Calendar</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))}
            className="btn btn-outline btn-sm"
            aria-label="Previous month"
          >
            <ChevronLeft size={15} />
          </button>
          <span className="text-sm font-semibold" style={{ minWidth: '120px', textAlign: 'center' }}>
            {viewMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
          </span>
          <button
            type="button"
            onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))}
            className="btn btn-outline btn-sm"
            aria-label="Next month"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      {/* Calendar grid */}
      <div className="grid gap-1 mb-4" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
        {DAYS.map((d) => (
          <div key={d} className="text-center text-xs font-semibold text-muted py-1">
            {d}
          </div>
        ))}
        {monthDays.map((cell, idx) => {
          if (!cell) return <div key={`empty-${idx}`} />;
          const isPast = cell.dateObj < today;
          const blocked = isDateBlocked(cell.iso);
          const isSelected = cell.iso === activeDateStr;
          const count = getBookingsCountForDate(cell.iso);

          return (
            <button
              key={cell.iso}
              type="button"
              disabled={isPast}
              onClick={() => onSelectDate && onSelectDate(cell.iso)}
              style={{
                padding: '0.45rem 0.25rem',
                borderRadius: 'var(--radius-md)',
                border: isSelected
                  ? '1.5px solid var(--primary)'
                  : '1px solid var(--border-color)',
                backgroundColor: isSelected
                  ? 'var(--primary)'
                  : blocked
                    ? 'var(--danger-bg)'
                    : 'var(--surface-subtle)',
                color: isSelected
                  ? '#ffffff'
                  : blocked
                    ? 'var(--danger)'
                    : isPast
                      ? 'var(--text-muted)'
                      : 'var(--text-main)',
                opacity: isPast ? 0.45 : 1,
                fontSize: '0.8rem',
                fontWeight: isSelected ? 700 : 500,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '2px',
              }}
            >
              <span>{cell.day}</span>
              <span
                style={{
                  width: '5px',
                  height: '5px',
                  borderRadius: '50%',
                  backgroundColor: blocked
                    ? 'var(--danger)'
                    : count > 0
                      ? isSelected
                        ? '#ffffff'
                        : 'var(--accent)'
                      : 'transparent',
                }}
              />
            </button>
          );
        })}
      </div>

      {/* Selected day hourly breakdown */}
      <div className="pt-3" style={{ borderTop: '1px solid var(--border-color)' }}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-secondary flex items-center gap-1">
            <Clock size={13} /> Hourly Windows ({activeDateStr})
          </span>
          {selectedDateBlocked ? (
            <span className="badge badge-danger">
              <Ban size={11} /> Blocked by Owner
            </span>
          ) : (
            <span className="badge badge-success">
              <CheckCircle2 size={11} /> Open for Booking
            </span>
          )}
        </div>

        <div className="grid grid-cols-4 gap-2">
          {hourlyStatus.map((slotHour) => {
            const bg =
              slotHour.status === 'closed' || slotHour.status === 'full'
                ? 'var(--danger-bg)'
                : slotHour.status === 'limited'
                  ? 'var(--warning-bg)'
                  : 'var(--success-bg)';
            const fg =
              slotHour.status === 'closed' || slotHour.status === 'full'
                ? 'var(--danger)'
                : slotHour.status === 'limited'
                  ? 'var(--warning)'
                  : 'var(--success)';

            return (
              <div
                key={slotHour.hour}
                style={{
                  backgroundColor: bg,
                  color: fg,
                  padding: '0.35rem 0.4rem',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  textAlign: 'center',
                }}
                title={
                  slotHour.status === 'closed'
                    ? 'Unavailable'
                    : `${slotHour.free} spots available`
                }
              >
                <div>{String(slotHour.hour).padStart(2, '0')}:00</div>
                <div style={{ fontSize: '0.65rem', opacity: 0.85 }}>
                  {slotHour.status === 'closed'
                    ? 'Closed'
                    : slotHour.status === 'full'
                      ? 'Full'
                      : `${slotHour.free} open`}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default AvailabilityCalendar;
