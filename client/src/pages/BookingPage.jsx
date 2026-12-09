import React, { useState, useEffect, useContext, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Clock, MapPin, Car, ShieldCheck, AlertCircle, ArrowRight } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const BookingPage = () => {
  const { slotId } = useParams();
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [slot, setSlot] = useState(null);
  const [date, setDate] = useState(
    location.state?.selectedDate || new Date().toISOString().slice(0, 10)
  );
  const [startHour, setStartHour] = useState(() => {
    const nextHour = (new Date().getHours() + 1) % 24;
    return `${String(nextHour).padStart(2, '0')}:00`;
  });
  const [duration, setDuration] = useState(2);
  const [vehicleNumber, setVehicleNumber] = useState(user?.vehicleNumber || '');
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [loading, setLoading] = useState(true);

  const proceedingToPaymentRef = useRef(false);

  useEffect(() => {
    const fetchSlotAndLock = async () => {
      try {
        const lockRes = await api.post(`/slots/${slotId}/lock`);
        setSlot(lockRes.data);
      } catch (err) {
        showToast(err?.response?.data?.msg || 'Parking space is currently unavailable', 'error');
        navigate(`/slot/${slotId}`);
      }
      setLoading(false);
    };
    fetchSlotAndLock();

    return () => {
      if (!proceedingToPaymentRef.current) {
        api.post(`/slots/${slotId}/unlock`).catch(() => {});
      }
    };
  }, [slotId]);

  useEffect(() => {
    if (loading || !slot) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(timer);
          showToast('Reservation hold expired. Returning to facility page.', 'warning');
          navigate(`/slot/${slotId}`);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [loading, slot, slotId, navigate]);

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="spinner" />
      </div>
    );
  }
  if (!slot) return null;

  const price = slot.smartPrice || slot.pricePerHour || 50;
  const subtotal = price * duration;
  const gst = Math.round(subtotal * 0.18);
  const grandTotal = subtotal + gst;

  const isSelectedDateBlocked = (slot.blockedDates || []).some(
    (bp) => date >= bp.startDate?.slice(0, 10) && date <= bp.endDate?.slice(0, 10)
  );

  const handleProceed = (e) => {
    e.preventDefault();
    if (isSelectedDateBlocked) {
      showToast('This facility is blocked by the owner on the selected date.', 'error');
      return;
    }

    const startDateObj = new Date(`${date}T${startHour}:00`);
    const endDateObj = new Date(startDateObj.getTime() + duration * 3600000);

    proceedingToPaymentRef.current = true;
    navigate('/payment', {
      state: {
        slot,
        bookingDraft: {
          slotId: slot._id,
          startTime: startDateObj.toISOString(),
          endTime: endDateObj.toISOString(),
          hours: duration,
          totalAmount: subtotal,
          grandTotal,
          vehicleNumber: vehicleNumber.trim(),
        },
      },
    });
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="pt-header pb-12 min-h-screen">
      <div className="container max-w-2xl">
        <button
          type="button"
          onClick={() => navigate(`/slot/${slotId}`)}
          className="btn btn-outline btn-sm mb-5"
        >
          <ArrowLeft size={15} /> Cancel & Release Hold
        </button>

        <div className="card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4" style={{ borderBottom: '1px solid var(--border-color)' }}>
            <div>
              <h1 className="text-xl font-bold">Configure Reservation</h1>
              <p className="text-xs text-muted">Choose your arrival window, duration, and vehicle.</p>
            </div>
            <span className="badge badge-warning tabular-nums">
              <Clock size={12} /> Hold expires in {mins}:{secs}
            </span>
          </div>

          <div
            className="p-4 rounded-lg mb-5"
            style={{ backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}
          >
            <div className="flex justify-between items-start gap-4">
              <div>
                <h3 className="font-bold text-base">{slot.name}</h3>
                <p className="text-xs text-muted flex items-center gap-1 mt-1">
                  <MapPin size={13} /> {slot.address}
                </p>
              </div>
              <div className="text-right">
                <div className="font-bold text-primary tabular-nums">₹{price}/hr</div>
                <div className="text-xs text-accent font-semibold">{slot.availableSpots} spots open</div>
              </div>
            </div>
          </div>

          <form onSubmit={handleProceed}>
            <div className="grid sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="input-label">Arrival Date</label>
                <input
                  type="date"
                  className="input-field"
                  min={new Date().toISOString().slice(0, 10)}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="input-label">Check-in Time</label>
                <input
                  type="time"
                  className="input-field"
                  value={startHour}
                  onChange={(e) => setStartHour(e.target.value)}
                  required
                />
              </div>
            </div>

            {isSelectedDateBlocked && (
              <div className="p-3 rounded-lg mb-4 flex items-center gap-2 text-xs font-semibold" style={{ backgroundColor: 'var(--danger-bg)', color: 'var(--danger)' }}>
                <AlertCircle size={15} /> This date is blocked by the facility owner. Please choose another date.
              </div>
            )}

            <div className="mb-4">
              <label className="input-label">Parking Duration (Hours)</label>
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4, 6, 8, 12, 24].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setDuration(h)}
                    className={`btn btn-sm ${duration === h ? 'btn-primary' : 'btn-outline'}`}
                  >
                    {h} hr{h > 1 ? 's' : ''}
                  </button>
                ))}
              </div>
            </div>

            <div className="input-group">
              <label className="input-label flex items-center gap-1">
                <Car size={14} /> Vehicle License Plate
              </label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g. KA-01-MJ-4821"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                required
              />
            </div>

            <div
              className="p-4 rounded-lg mb-5 text-sm"
              style={{ backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}
            >
              <div className="flex justify-between mb-2">
                <span className="text-muted">Parking Fare ({duration}h × ₹{price})</span>
                <span className="font-semibold tabular-nums">₹{subtotal}</span>
              </div>
              <div className="flex justify-between mb-2">
                <span className="text-muted">GST (18%)</span>
                <span className="font-semibold tabular-nums">₹{gst}</span>
              </div>
              <hr className="divider" />
              <div className="flex justify-between font-bold text-base">
                <span>Total Payable</span>
                <span className="text-primary tabular-nums">₹{grandTotal}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSelectedDateBlocked}
              className="btn btn-primary btn-lg w-full"
            >
              Continue to Payment <ArrowRight size={16} />
            </button>
            <p className="text-center text-xs text-muted mt-3 flex items-center justify-center gap-1">
              <ShieldCheck size={13} className="text-accent" /> Free cancellation before check-in time
            </p>
          </form>
        </div>
      </div>
    </div>
  );
};

export default BookingPage;
