import React, { useEffect, useState, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Star,
  Clock,
  Heart,
  MessageSquare,
  ShieldCheck,
  Lock,
  ArrowRight,
  Building2,
} from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import { PARKING_TYPES } from '../services/mockData';
import MapComponent from '../components/MapComponent';
import AvailabilityCalendar from '../components/AvailabilityCalendar';
import ReviewList from '../components/ReviewList';
import ReviewForm from '../components/ReviewForm';
import ChatBox from '../components/ChatBox';
import { SkeletonCard } from '../components/SkeletonCard';

const SlotDetails = () => {
  const { id } = useParams();
  const { user, toggleFavoriteSlot } = useContext(AuthContext);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [slot, setSlot] = useState(null);
  const [slotBookings, setSlotBookings] = useState([]);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);

  const fetchSlot = async () => {
    try {
      const [slotRes, bookingsRes] = await Promise.all([
        api.get(`/slots/${id}`),
        api.get(`/bookings/slot/${id}`).catch(() => ({ data: [] })),
      ]);
      setSlot(slotRes.data);
      setSlotBookings(Array.isArray(bookingsRes.data) ? bookingsRes.data : []);
    } catch {
      showToast('Parking space not found', 'error');
      navigate('/dashboard');
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchSlot();
    const interval = setInterval(fetchSlot, 20000);
    return () => clearInterval(interval);
  }, [id]);

  if (loading) {
    return (
      <div className="pt-header pb-12 container max-w-4xl">
        <button type="button" className="btn btn-sm btn-outline mb-6" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={15} /> Back
        </button>
        <SkeletonCard />
      </div>
    );
  }

  if (!slot) return null;

  const isLocked = slot.locked && slot.lockExpiry && Date.now() < slot.lockExpiry;
  const isFull = slot.availableSpots === 0;
  const isFavorited = user?.favoriteSlots?.includes(slot._id);
  const ownerId = typeof slot.owner === 'string' ? slot.owner : slot.owner?._id;
  const ownerName = slot.ownerDetails?.name || slot.owner?.name || 'Facility Owner';
  const typeLabel = PARKING_TYPES.find((t) => t.value === slot.parkingType)?.label || 'Covered Garage';

  const handleFavorite = async () => {
    try {
      await toggleFavoriteSlot(slot._id);
      showToast(isFavorited ? 'Removed from saved spaces' : 'Saved to favourites', 'info');
    } catch {
      showToast('Could not update favourites', 'error');
    }
  };

  return (
    <div className="pt-header pb-12 min-h-screen">
      {chatOpen && ownerId && (
        <ChatBox
          receiverId={ownerId}
          receiverName={ownerName}
          onClose={() => setChatOpen(false)}
        />
      )}

      <div className="container max-w-6xl">
        <button
          type="button"
          onClick={() => navigate('/dashboard?view=browse')}
          className="btn btn-sm btn-outline mb-6"
        >
          <ArrowLeft size={15} /> Back to Search
        </button>

        <div className="grid lg:grid-cols-3 gap-6 items-start">
          {/* Left 2 Columns: Details, Calendar & Reviews */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            <div className="card p-6">
              <div className="flex flex-wrap justify-between items-start gap-4 mb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="badge badge-neutral">{typeLabel}</span>
                    <span className={`badge ${isFull ? 'badge-danger' : 'badge-success'}`}>
                      {isFull ? 'Full' : `${slot.availableSpots}/${slot.totalSpots} Spots Open`}
                    </span>
                    <span className="badge badge-warning">
                      <Star size={12} fill="currentColor" /> {(slot.rating || 0).toFixed(1)} ({slot.reviewCount || 0})
                    </span>
                  </div>
                  <h1 className="text-2xl font-bold mb-1">{slot.name}</h1>
                  <p className="text-sm text-muted flex items-center gap-1">
                    <MapPin size={15} /> {slot.address}
                  </p>
                </div>

                <div className="text-right">
                  <div className="text-xs text-muted">Current Hourly Rate</div>
                  <div className="text-3xl font-black text-primary tabular-nums">
                    ₹{slot.smartPrice || slot.pricePerHour}
                    <span className="text-sm font-normal text-muted">/hr</span>
                  </div>
                  {slot.smartPrice !== slot.pricePerHour && (
                    <div className="text-xs text-muted">Base rate ₹{slot.pricePerHour}/hr</div>
                  )}
                </div>
              </div>

              <p className="text-sm text-secondary mb-5" style={{ lineHeight: 1.65 }}>
                {slot.description || 'Verified ParkSphere facility with digital entry and automated billing.'}
              </p>

              <div className="grid sm:grid-cols-2 gap-4 mb-5 p-4 rounded-lg" style={{ backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}>
                <div className="flex items-center gap-3">
                  <Clock size={18} className="text-primary" />
                  <div>
                    <div className="text-xs text-muted">Operating Hours</div>
                    <div className="text-sm font-semibold">
                      {slot.availability?.startTime || '00:00'} – {slot.availability?.endTime || '23:59'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Building2 size={18} className="text-accent" />
                  <div>
                    <div className="text-xs text-muted">Managed By</div>
                    <div className="text-sm font-semibold">{ownerName}</div>
                  </div>
                </div>
              </div>

              <div className="mb-5">
                <h3 className="text-sm font-bold mb-2">Facility Amenities</h3>
                <div className="flex flex-wrap gap-2">
                  {slot.amenities?.length ? (
                    slot.amenities.map((am) => (
                      <span key={am} className="badge badge-neutral">
                        <ShieldCheck size={12} className="text-accent" /> {am}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-muted">Standard parking access</span>
                  )}
                </div>
              </div>

              {isLocked && (
                <div className="p-3 rounded-lg mb-4 flex items-center gap-2 text-sm font-medium" style={{ backgroundColor: 'var(--warning-bg)', color: 'var(--warning)' }}>
                  <Lock size={16} /> Another driver is currently completing checkout. Please check again shortly.
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                {user?.role === 'DRIVER' && (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate(`/book/${slot._id}`, { state: { selectedDate } })}
                      disabled={isLocked || isFull || slot.isActive === false}
                      className="btn btn-primary btn-lg flex-1"
                    >
                      {isLocked ? 'Temporarily Held' : isFull ? 'No Spots Available' : (
                        <>Reserve for {selectedDate} <ArrowRight size={16} /></>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleFavorite}
                      className={`btn btn-outline btn-lg ${isFavorited ? 'text-danger' : ''}`}
                    >
                      <Heart size={16} fill={isFavorited ? 'currentColor' : 'none'} />
                      {isFavorited ? 'Saved' : 'Save'}
                    </button>

                    {ownerId && (
                      <button
                        type="button"
                        onClick={() => setChatOpen(true)}
                        className="btn btn-outline btn-lg"
                      >
                        <MessageSquare size={16} /> Message Owner
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Availability Calendar */}
            <AvailabilityCalendar
              slot={slot}
              bookings={slotBookings}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
            />

            {/* Reviews */}
            <div className="grid md:grid-cols-2 gap-6 items-start">
              <div>
                <h2 className="text-lg font-bold mb-4">Driver Reviews</h2>
                <ReviewList slotId={id} refreshTrigger={slot.reviewCount} />
              </div>
              {user?.role === 'DRIVER' && (
                <div>
                  <h2 className="text-lg font-bold mb-4">Leave a Review</h2>
                  <ReviewForm slotId={id} onReviewAdded={fetchSlot} />
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Interactive Map */}
          <div className="sticky flex flex-col gap-4">
            <div className="card p-4">
              <h3 className="text-sm font-bold mb-3">Facility Location</h3>
              <MapComponent slots={[slot]} selectedSlot={slot} height="340px" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SlotDetails;
