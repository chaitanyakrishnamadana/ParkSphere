import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Star, Heart, Lock, ArrowRight, Navigation, Clock } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PARKING_TYPES } from '../services/mockData';
import './SlotCard.css';

const SlotCard = ({ slot, distance }) => {
  const navigate = useNavigate();
  const { user, toggleFavoriteSlot } = useContext(AuthContext);
  const { showToast } = useToast();

  const isLocked = slot.locked && slot.lockExpiry && Date.now() < slot.lockExpiry;
  const isFull = slot.availableSpots === 0;
  const isFavorited = user?.favoriteSlots?.includes(slot._id);

  const typeLabel =
    PARKING_TYPES.find((t) => t.value === slot.parkingType)?.label || 'Covered Garage';

  const occupancyPct = Math.round(
    ((slot.totalSpots - slot.availableSpots) / Math.max(1, slot.totalSpots)) * 100
  );
  const fillBarColor = isFull
    ? 'var(--danger)'
    : slot.availableSpots <= 3
      ? 'var(--warning)'
      : 'var(--accent)';

  const handleFavorite = async (e) => {
    e.stopPropagation();
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      await toggleFavoriteSlot(slot._id);
      showToast(
        isFavorited ? 'Removed from saved spaces' : 'Saved to favourites',
        'info'
      );
    } catch {
      showToast('Could not update favourites', 'error');
    }
  };

  const price = slot.smartPrice || slot.pricePerHour;

  return (
    <div className="card card-hover slot-card">
      <div className="slot-card-top">
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="badge badge-neutral">{typeLabel}</span>
            {slot.smartPrice > slot.pricePerHour && (
              <span className="badge badge-warning">Peak Rate</span>
            )}
            {slot.smartPrice < slot.pricePerHour && (
              <span className="badge badge-info">Off-Peak</span>
            )}
          </div>
          <h3 className="text-lg font-bold text-main line-clamp-1">{slot.name}</h3>
          <p className="text-xs text-muted flex items-center gap-1 mt-1 line-clamp-1">
            <MapPin size={13} className="shrink-0" />
            <span>{slot.address}</span>
          </p>
        </div>

        {user?.role === 'DRIVER' && (
          <button
            type="button"
            onClick={handleFavorite}
            className={`slot-fav-btn ${isFavorited ? 'active' : ''}`}
            aria-label={isFavorited ? 'Remove from favourites' : 'Save to favourites'}
            title={isFavorited ? 'Saved' : 'Save parking space'}
          >
            <Heart size={15} fill={isFavorited ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>

      {/* Price & Rating row */}
      <div
        className="flex items-center justify-between py-3 my-2"
        style={{ borderTop: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}
      >
        <div>
          <span className="text-2xl font-black text-primary tabular-nums">₹{price}</span>
          <span className="text-xs text-muted font-medium"> / hour</span>
          {slot.smartPrice !== slot.pricePerHour && (
            <span className="text-xs text-muted ml-2" style={{ textDecoration: 'line-through', marginLeft: '0.4rem' }}>
              ₹{slot.pricePerHour}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs">
          {distance && (
            <span className="flex items-center gap-1 text-muted font-medium">
              <Navigation size={12} /> {distance}
            </span>
          )}
          <span className="flex items-center gap-1 font-bold text-main">
            <Star size={13} className="text-warning" fill="currentColor" />
            {(slot.rating || 0).toFixed(1)}
            <span className="text-muted font-normal">({slot.reviewCount || 0})</span>
          </span>
        </div>
      </div>

      {/* Availability progress */}
      <div className="mb-3">
        <div className="flex justify-between items-center text-xs mb-1">
          <span className="text-muted font-medium">
            {isFull ? 'No spots left' : `${slot.availableSpots} of ${slot.totalSpots} spots open`}
          </span>
          <span className="text-muted tabular-nums">{occupancyPct}% full</span>
        </div>
        <div className="slot-capacity-track">
          <div
            className="slot-capacity-fill"
            style={{ width: `${Math.max(8, 100 - occupancyPct)}%`, backgroundColor: fillBarColor }}
          />
        </div>
      </div>

      {/* Amenities preview */}
      <div className="flex flex-wrap gap-1 mb-4">
        {(slot.amenities || []).slice(0, 3).map((am) => (
          <span
            key={am}
            className="text-xs px-2 py-0.5 rounded"
            style={{
              backgroundColor: 'var(--surface-subtle)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-secondary)',
              fontSize: '0.7rem',
            }}
          >
            {am}
          </span>
        ))}
        {(slot.amenities || []).length > 3 && (
          <span className="text-xs text-muted" style={{ fontSize: '0.7rem', padding: '0 4px' }}>
            +{slot.amenities.length - 3} more
          </span>
        )}
      </div>

      <div className="mt-auto flex items-center justify-between gap-2">
        <span className="text-xs text-muted flex items-center gap-1">
          <Clock size={12} />
          {slot.availability?.startTime || '00:00'}–{slot.availability?.endTime || '23:59'}
        </span>

        <button
          type="button"
          onClick={() => navigate(`/slot/${slot._id}`)}
          disabled={isLocked}
          className={`btn btn-sm ${isLocked || isFull ? 'btn-outline' : 'btn-primary'}`}
        >
          {isLocked ? (
            <>
              <Lock size={13} /> Temporarily Held
            </>
          ) : isFull ? (
            'View Details'
          ) : (
            <>
              Reserve <ArrowRight size={14} />
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default SlotCard;
