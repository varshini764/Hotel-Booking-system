import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import API from '../api/axios';

export default function HotelDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [hotel, setHotel] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [pricing, setPricing] = useState({});
  const [availability, setAvailability] = useState({});
  const [error, setError] = useState('');
  const [successBooking, setSuccessBooking] = useState(null);

  useEffect(() => {
    fetchHotel();
  }, [id]);

  const fetchHotel = async () => {
    try {
      const res = await API.get(`/hotels/${id}`);
      setHotel(res.data.hotel || res.data);
      setRooms(res.data.rooms || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load hotel details');
    }
  };

  const handleCheckAvailability = async (e) => {
    e.preventDefault();
    if (!checkIn || !checkOut) {
      setError('Please select both check-in and check-out dates.');
      return;
    }
    try {
      setError('');
      const res = await API.get(`/hotels/${id}/availability`, {
        params: { checkIn, checkOut }
      });
      setPricing(res.data.pricing || {});
      setAvailability(res.data.availability || {});
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to check availability');
    }
  };

  const handleBookRoom = async (roomId) => {
    // Proactive check: Redirect to login if token is missing
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    if (!checkIn || !checkOut) {
      setError('Please select check-in and check-out dates before booking.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    try {
      setError('');
      const res = await API.post('/bookings', {
        roomId,       // Fixed: changed from 'room' to 'roomId'
        checkIn,
        checkOut
      });
      setSuccessBooking(res.data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      // If token expired or unauthorized, route to login
      if (err.response?.status === 401) {
        navigate('/login');
      } else {
        setError(err.response?.data?.message || 'Failed to complete booking');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  if (error && !hotel) return <div className="container"><p className="error">{error}</p></div>;
  if (!hotel) return <div className="container"><p className="muted">Loading hotel...</p></div>;

  const getBookingTotal = () => {
    if (!successBooking) return 0;
    return (
      successBooking.totalPrice ||
      successBooking.booking?.totalPrice ||
      successBooking.price ||
      successBooking.totalAmount ||
      'N/A'
    );
  };

  const getBookingId = () => {
    if (!successBooking) return '';
    return (
      successBooking._id ||
      successBooking.booking?._id ||
      successBooking.id ||
      'N/A'
    );
  };

  const getRoomPrice = (room) => {
    return (
      room.price ??
      room.pricePerNight ??
      room.basePrice ??
      room.cost ??
      0
    );
  };

  return (
    <div className="container">
     {/* Background Hero Banner Header */}
      <div 
        className="hotel-detail-header"
        style={hotel.images && hotel.images.length > 0 ? {
          background: `linear-gradient(rgba(15, 23, 42, 0.4), rgba(15, 23, 42, 0.8)), url('${hotel.images[0]}') center/cover no-repeat`
        } : {}}
      >
        <div className="hotel-detail-overlay">
          <h2>{hotel.name}</h2>
          <p className="muted" style={{ color: '#cbd5e1', margin: 0 }}>
            {hotel.location?.city || hotel.city}, {hotel.location?.country || hotel.country || 'India'} {hotel.location?.address || hotel.address ? `— ${hotel.location?.address || hotel.address}` : ''}
          </p>
          <div style={{ marginTop: '8px' }}>
            <span className="badge">⭐ {hotel.rating ? hotel.rating.toFixed(1) : 'New'} ({hotel.numReviews || 0} reviews)</span>
          </div>
        </div>
      </div>

      {/* Success Confirmation Banner */}
      {successBooking && (
        <div style={{ 
          background: '#ecfdf5', 
          border: '1px solid #10b981', 
          padding: '20px', 
          borderRadius: '8px', 
          marginBottom: '24px',
          color: '#065f46'
        }}>
          <h3 style={{ margin: '0 0 8px 0', color: '#047857' }}>🎉 Thanks for booking!</h3>
          <p style={{ margin: '0 0 12px 0' }}>Your room has been successfully booked. Here are your details:</p>
          <ul style={{ margin: 0, paddingLeft: '20px', lineHeight: '1.6' }}>
            <li><strong>Booking ID:</strong> {getBookingId()}</li>
            <li><strong>Check-in:</strong> {checkIn ? new Date(checkIn).toDateString() : ''}</li>
            <li><strong>Check-out:</strong> {checkOut ? new Date(checkOut).toDateString() : ''}</li>
            <li><strong>Total Price:</strong> ₹{getBookingTotal()}</li>
          </ul>
          <div style={{ marginTop: '16px' }}>
            <a href="/my-bookings" className="btn" style={{ textDecoration: 'none', display: 'inline-block' }}>
              View My Bookings
            </a>
          </div>
        </div>
      )}

      <p style={{ fontSize: '1.05rem', lineHeight: '1.6', marginBottom: '30px' }}>
        {hotel.description}
      </p>

      {error && <p className="error">{error}</p>}

      {/* Date Picker Form */}
      <div className="card" style={{ marginBottom: '30px', padding: '20px' }}>
        <h3>Check Availability & Pricing</h3>
        <form onSubmit={handleCheckAvailability} style={{ display: 'flex', gap: '15px', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: '15px' }}>
          <label style={{ flex: '1', minWidth: '200px' }}>
            Check-in
            <input 
              type="date" 
              value={checkIn} 
              onChange={(e) => setCheckIn(e.target.value)} 
              required
            />
          </label>
          <label style={{ flex: '1', minWidth: '200px' }}>
            Check-out
            <input 
              type="date" 
              value={checkOut} 
              onChange={(e) => setCheckOut(e.target.value)} 
              required
            />
          </label>
          <button type="submit" className="btn" style={{ height: '42px' }}>Check pricing</button>
        </form>
      </div>

      {/* Rooms List */}
      <h3>Available Rooms</h3>
      <div className="grid" style={{ marginTop: '20px' }}>
        {rooms.length > 0 ? (
          rooms.map((room) => {
            const basePrice = getRoomPrice(room);
            const roomPrice = pricing[room._id] || basePrice;
            return (
              <div key={room._id} className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <h4>Room {room.roomNumber} — {room.type}</h4>
                  <p className="muted">Capacity: {room.capacity} guests</p>
                  <p><strong>Base price:</strong> ₹{basePrice} / night</p>
                  {checkIn && checkOut && pricing[room._id] && (
                    <p style={{ background: '#f8fafc', padding: '10px', borderRadius: '6px', fontSize: '0.9rem' }}>
                      Dynamic price for your dates:<br />
                      <strong>₹{roomPrice}</strong>
                    </p>
                  )}
                </div>
                <div style={{ marginTop: '20px' }}>
                  <button 
                    onClick={() => handleBookRoom(room._id)} 
                    className="btn"
                    style={{ width: '100%' }}
                  >
                    Book this room
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <p className="muted">No rooms available for this hotel.</p>
        )}
      </div>
    </div>
  );
}