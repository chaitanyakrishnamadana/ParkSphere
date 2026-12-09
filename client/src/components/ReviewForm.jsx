import React, { useState } from 'react';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import { StarRating } from './ReviewList';

const ReviewForm = ({ slotId, onReviewAdded }) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post(`/reviews/slot/${slotId}`, { slotId, rating, comment });
      showToast('Review submitted. Thank you!', 'success');
      setComment('');
      setRating(5);
      if (onReviewAdded) onReviewAdded();
    } catch (err) {
      showToast(err?.response?.data?.msg || 'Failed to submit review', 'error');
    }
    setLoading(false);
  };

  return (
    <div className="card">
      <form onSubmit={handleSubmit}>
        <div className="mb-4">
          <label className="input-label">Your Rating</label>
          <div
            className="flex justify-center p-3 rounded-lg"
            style={{ backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}
          >
            <StarRating rating={rating} setRating={setRating} interactive size={24} />
          </div>
        </div>

        <div className="input-group">
          <label className="input-label">Review</label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="input-field"
            rows="4"
            placeholder="Share accessibility, security, or charging feedback..."
            required
          />
        </div>

        <button type="submit" disabled={loading} className="btn btn-primary w-full">
          {loading ? 'Submitting...' : 'Submit Review'}
        </button>
      </form>
    </div>
  );
};

export default ReviewForm;
