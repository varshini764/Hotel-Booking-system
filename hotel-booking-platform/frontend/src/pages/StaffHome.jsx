import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function StaffHome() {
  const { user } = useAuth();
  const [hotel, setHotel] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState('');
  const [hotelForm, setHotelForm] = useState({ name: '', city: '', country: '', address: '', description: '' });
  const [roomForm, setRoomForm] = useState({ roomNumber: '', type: 'double', basePrice: '', capacity: 2 });

  const hotelId = user?.hotel;

  async function loadHotelData(id) {
    const { data } = await api.get(`/hotels/${id}`);
    setHotel(data.hotel);
    setRooms(data.rooms);
    const b = await api.get(`/bookings/hotel/${id}`);
    setBookings(b.data);
  }

  useEffect(() => {
    if (hotelId) loadHotelData(hotelId).catch((e) => setError(e.response?.data?.message || 'Failed to load'));
  }, [hotelId]);

  async function createHotel(e) {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.post('/hotels', {
        name: hotelForm.name,
        description: hotelForm.description,
        location: { city: hotelForm.city, country: hotelForm.country, address: hotelForm.address },
      });
      // Update local user object so hotel id is remembered without re-login
      const updatedUser = { ...user, hotel: data._id };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      window.location.reload();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create hotel');
    }
  }

  async function addRoom(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post(`/hotels/${hotelId}/rooms`, roomForm);
      setRoomForm({ roomNumber: '', type: 'double', basePrice: '', capacity: 2 });
      await loadHotelData(hotelId);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add room');
    }
  }

  async function changePrice(roomId, newPrice) {
    setError('');
    try {
      await api.put(`/rooms/${roomId}/price`, { basePrice: Number(newPrice) });
      await loadHotelData(hotelId);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to change price');
    }
  }

  async function toggleBlock(room) {
    setError('');
    try {
      await api.put(`/rooms/${room._id}/block`, { isBlocked: !room.isBlocked, blockReason: 'Maintenance' });
      await loadHotelData(hotelId);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update room');
    }
  }

  async function cancelBooking(id) {
    setError('');
    try {
      await api.put(`/bookings/${id}/cancel`);
      await loadHotelData(hotelId);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel booking');
    }
  }

  if (!hotelId) {
    return (
      <div className="form-page">
        <h2>Create your hotel</h2>
        {error && <p className="error">{error}</p>}
        <form onSubmit={createHotel}>
          <input placeholder="Hotel name" value={hotelForm.name} onChange={(e) => setHotelForm({ ...hotelForm, name: e.target.value })} required />
          <input placeholder="City" value={hotelForm.city} onChange={(e) => setHotelForm({ ...hotelForm, city: e.target.value })} required />
          <input placeholder="Country" value={hotelForm.country} onChange={(e) => setHotelForm({ ...hotelForm, country: e.target.value })} required />
          <input placeholder="Address" value={hotelForm.address} onChange={(e) => setHotelForm({ ...hotelForm, address: e.target.value })} />
          <input placeholder="Description" value={hotelForm.description} onChange={(e) => setHotelForm({ ...hotelForm, description: e.target.value })} />
          <button className="btn" type="submit">Create hotel</button>
        </form>
      </div>
    );
  }

  if (!hotel) return <p className="container" style={{ padding: '24px' }}>Loading hotel dashboard...</p>;

  return (
    <div className="container">
      <h2>Staff Dashboard — {hotel.name}</h2>
      {error && <p className="error">{error}</p>}

      <div className="dash-links">
        <Link className="btn" to="/staff/revenue">Revenue Dashboard</Link>
        <Link className="btn" to="/staff/occupancy">Occupancy Dashboard</Link>
        <Link className="btn" to="/staff/trends">Booking Trends</Link>
        <Link className="btn" to="/staff/cancellations">Cancellation Analysis</Link>
      </div>

      <h3>Add Room</h3>
      <form className="search-bar" onSubmit={addRoom}>
        <label>
          Room Number
          <input placeholder="e.g. 101" value={roomForm.roomNumber} onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })} required />
        </label>
        <label>
          Type
          <select value={roomForm.type} onChange={(e) => setRoomForm({ ...roomForm, type: e.target.value })}>
            <option value="single">Single</option>
            <option value="double">Double</option>
            <option value="deluxe">Deluxe</option>
            <option value="suite">Suite</option>
          </select>
        </label>
        <label>
          Base Price (₹)
          <input type="number" placeholder="2500" value={roomForm.basePrice} onChange={(e) => setRoomForm({ ...roomForm, basePrice: e.target.value })} required />
        </label>
        <label>
          Capacity
          <input type="number" placeholder="2" value={roomForm.capacity} onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })} />
        </label>
        <button className="btn" type="submit" style={{ alignSelf: 'flex-end' }}>Add room</button>
      </form>

      <h3>Rooms</h3>
      <table className="table">
        <thead>
          <tr><th>Room</th><th>Type</th><th>Base Price</th><th>Status</th><th>Actions</th></tr>
        </thead>
        <tbody>
          {rooms.length === 0 ? (
            <tr><td colSpan="5" style={{ textAlign: 'center', color: '#64748b' }}>No rooms added yet.</td></tr>
          ) : (
            rooms.map((room) => (
              <tr key={room._id}>
                <td>{room.roomNumber}</td>
                <td>{room.type}</td>
                <td>
                  <input
                    type="number"
                    defaultValue={room.basePrice}
                    style={{ width: '90px', padding: '6px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                    onBlur={(e) => e.target.value !== String(room.basePrice) && changePrice(room._id, e.target.value)}
                  />
                </td>
                <td>{room.isBlocked ? `Blocked (${room.blockReason})` : 'Active'}</td>
                <td>
                  <button className="btn small" onClick={() => toggleBlock(room)}>
                    {room.isBlocked ? 'Unblock' : 'Block'}
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <h3>Manage Bookings</h3>
      <table className="table">
        <thead>
          <tr><th>Customer</th><th>Room</th><th>Dates</th><th>Total</th><th>Status</th><th>Actions</th></tr>
        </thead>
        <tbody>
          {bookings.length === 0 ? (
            <tr><td colSpan="6" style={{ textAlign: 'center', color: '#64748b' }}>No bookings found for this hotel.</td></tr>
          ) : (
            bookings.map((b) => (
              <tr key={b._id}>
                <td>{b.customer?.name || b.customer?.email || 'Guest'}</td>
                <td>{b.room?.roomNumber || 'N/A'}</td>
                <td>{b.checkIn ? new Date(b.checkIn).toLocaleDateString() : 'N/A'} → {b.checkOut ? new Date(b.checkOut).toLocaleDateString() : 'N/A'}</td>
                <td>₹{b.totalPrice ?? 0}</td>
                <td>
                  <span className={b.status === 'confirmed' ? 'status-confirmed' : 'status-cancelled'}>
                    {b.status || 'confirmed'}
                  </span>
                </td>
                <td>
                  {b.status === 'confirmed' && (
                    <button className="btn small danger" onClick={() => cancelBooking(b._id)}>Cancel</button>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}