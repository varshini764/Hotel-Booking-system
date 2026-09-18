import { useState, useEffect } from 'react';
import API from '../api/axios';
import HotelCard from '../components/HotelCard';

export default function Search() {
  const [hotels, setHotels] = useState([]);
  const [city, setCity] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [error, setError] = useState('');

  const fetchHotels = async () => {
    try {
      setError('');
      const params = {};
      if (city) params.city = city;
      if (minPrice) params.minPrice = minPrice;
      if (maxPrice) params.maxPrice = maxPrice;
      if (checkIn) params.checkIn = checkIn;
      if (checkOut) params.checkOut = checkOut;

      const res = await API.get('/hotels', { params });
      
      // Ensure we always set an array even if the backend wraps it in an object
      const data = Array.isArray(res.data) ? res.data : (res.data.hotels || []);
      setHotels(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch hotels');
      setHotels([]); // Fallback to empty array on error
    }
  };

  useEffect(() => {
    fetchHotels();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchHotels();
  };

  return (
    <div className="container">
      {/* Hero section wrapper for background image and search bar */}
      <div className="hero-section">
        <h2>Find your stay</h2>
        
        <form className="search-bar" onSubmit={handleSearch}>
          <label>
            City
            <input 
              type="text" 
              placeholder="e.g. Bengaluru" 
              value={city} 
              onChange={(e) => setCity(e.target.value)} 
            />
          </label>
          
          <label>
            Min price
            <input 
              type="number" 
              placeholder="Min price" 
              value={minPrice} 
              onChange={(e) => setMinPrice(e.target.value)} 
            />
          </label>
          
          <label>
            Max price
            <input 
              type="number" 
              placeholder="Max price" 
              value={maxPrice} 
              onChange={(e) => setMaxPrice(e.target.value)} 
            />
          </label>

          <label>
            Check-in
            <input 
              type="date" 
              value={checkIn} 
              onChange={(e) => setCheckIn(e.target.value)} 
            />
          </label>

          <label>
            Check-out
            <input 
              type="date" 
              value={checkOut} 
              onChange={(e) => setCheckOut(e.target.value)} 
            />
          </label>

          <button type="submit" className="btn">Search</button>
        </form>
      </div>

      {error && <p className="error">{error}</p>}

      {/* Hotel Cards Grid with Array Safety Check */}
      <div className="grid">
        {Array.isArray(hotels) && hotels.length > 0 ? (
          hotels.map((hotel) => (
            <HotelCard key={hotel._id} hotel={hotel} />
          ))
        ) : (
          !error && <p className="muted">No hotels found matching your criteria.</p>
        )}
      </div>
    </div>
  );
}