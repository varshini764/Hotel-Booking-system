import { useEffect, useState } from 'react';
import api from '../api/axios';

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState('');
  const [reviewDrafts, setReviewDrafts] = useState({});

  async function load() {
    const { data } = await api.get('/bookings/me');
    setBookings(data);
  }

  useEffect(() => {
    load();
  }, []);

  async function cancel(id) {
    setError('');
    try {
      await api.put(`/bookings/${id}/cancel`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Cancellation failed');
    }
  }

  function updateDraft(bookingId, field, value) {
    setReviewDrafts({ ...reviewDrafts, [bookingId]: { ...reviewDrafts[bookingId], [field]: value } });
  }

  async function submitReview(bookingId) {
    setError('');
    const draft = reviewDrafts[bookingId] || {};
    try {
      await api.post('/reviews', { bookingId, rating: Number(draft.rating || 5), comment: draft.comment || '' });
      setReviewDrafts({ ...reviewDrafts, [bookingId]: { ...draft, submitted: true } });
    } catch (err) {
      setError(err.response?.data?.message || 'Review failed');
    }
  }

  return (
    <div>
      <h2>My Bookings</h2>
      {error && <p className="error">{error}</p>}
      {bookings.length === 0 && <p className="muted">No bookings yet.</p>}
      {bookings.map((b) => (
        <div key={b._id} className="card">
          <div className="card-body">
            <h4>{b.hotel?.name} — Room {b.room?.roomNumber} ({b.room?.type})</h4>
            <p>
              {new Date(b.checkIn).toLocaleDateString()} → {new Date(b.checkOut).toLocaleDateString()} ({b.nights} nights)
            </p>
            <p>Total: ₹{b.totalPrice} (₹{b.pricePerNight}/night after dynamic pricing)</p>
            <p>
              Status: <span className={`badge status-${b.status}`}>{b.status}</span>
            </p>
            {b.status === 'confirmed' && (
              <button className="btn danger" onClick={() => cancel(b._id)}>
                Cancel booking
              </button>
            )}
            {b.status !== 'cancelled' && !reviewDrafts[b._id]?.submitted && (
              <div className="review-form">
                <select
                  value={reviewDrafts[b._id]?.rating || 5}
                  onChange={(e) => updateDraft(b._id, 'rating', e.target.value)}
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} stars</option>
                  ))}
                </select>
                <input
                  placeholder="Write a review..."
                  value={reviewDrafts[b._id]?.comment || ''}
                  onChange={(e) => updateDraft(b._id, 'comment', e.target.value)}
                />
                <button className="btn" onClick={() => submitReview(b._id)}>Submit review</button>
              </div>
            )}
            {reviewDrafts[b._id]?.submitted && <p className="success">Thanks for your review!</p>}
          </div>
        </div>
      ))}
    </div>
  );
}
