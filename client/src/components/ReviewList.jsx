import React, { useState, useEffect } from 'react';
import { Star } from 'lucide-react';
import api from '../services/api';
import { SkeletonList } from './SkeletonCard';

export const StarRating = ({ rating, setRating, interactive = false, size = 18 }) => (
  <div className="flex items-center gap-1">
    {[1, 2, 3, 4, 5].map((star) => (
      <button
        key={star}
        type="button"
        onClick={() => interactive && setRating(star)}
        disabled={!interactive}
        style={{
          cursor: interactive ? 'pointer' : 'default',
          padding: interactive ? '2px' : 0,
        }}
        className={star <= rating ? 'text-warning' : 'text-muted'}
        aria-label={`${star} star${star > 1 ? 's' : ''}`}
      >
        <Star size={size} fill={star <= rating ? 'currentColor' : 'none'} />
      </button>
    ))}
  </div>
);

export const ReviewList = ({ slotId, refreshTrigger }) => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReviews = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/reviews/slot/${slotId}`);
        setReviews(Array.isArray(res.data) ? res.data : []);
      } catch {
        setReviews([]);
      }
      setLoading(false);
    };
    fetchReviews();
  }, [slotId, refreshTrigger]);

  if (loading) return <SkeletonList count={2} />;
  if (reviews.length === 0) {
    return (
      <div className="card text-center py-8">
        <p className="text-sm text-muted">No driver reviews yet. Be the first to share feedback.</p>
      </div>
    );
  }

  const avgRating = reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length;

  return (
    <div>
      <div className="flex items-center gap-4 mb-5 p-4 card">
        <div className="text-3xl font-black text-primary tabular-nums">{avgRating.toFixed(1)}</div>
        <div>
          <StarRating rating={Math.round(avgRating)} />
          <div className="text-xs text-muted mt-1">
            Based on {reviews.length} verified review{reviews.length === 1 ? '' : 's'}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {reviews.map((r, i) => {
          const authorName = r.user?.name || r.userName || 'Verified Driver';
          return (
            <div key={r.id || r._id || i} className="card p-4">
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-3">
                  <div className="avatar" style={{ width: '2rem', height: '2rem', fontSize: '0.75rem' }}>
                    {authorName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h4 className="font-bold text-sm">{authorName}</h4>
                    <div className="text-xs text-muted">
                      {new Date(r.createdAt || r.date).toLocaleDateString()}
                    </div>
                  </div>
                </div>
                <StarRating rating={r.rating} size={15} />
              </div>
              <p className="text-sm text-secondary mt-2">{r.comment}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ReviewList;
