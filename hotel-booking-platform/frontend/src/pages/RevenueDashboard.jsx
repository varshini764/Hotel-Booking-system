import { useEffect, useState } from 'react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function RevenueDashboard() {
  const { user } = useAuth();
  const [dataSet, setDataSet] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/dashboard/${user.hotel}/revenue`)
      .then((res) => setDataSet(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load'));
  }, [user.hotel]);

  if (error) return <p className="error">{error}</p>;
  if (!dataSet) return <p>Loading...</p>;

  return (
    <div>
      <h2>Hotel Revenue Dashboard</h2>
      <div className="row">
        <div className="stat"><span>Total Revenue</span><strong>₹{dataSet.totals.totalRevenue?.toFixed(0) || 0}</strong></div>
        <div className="stat"><span>Total Bookings</span><strong>{dataSet.totals.totalBookings || 0}</strong></div>
        <div className="stat"><span>Avg Booking Value</span><strong>₹{dataSet.totals.avgBookingValue?.toFixed(0) || 0}</strong></div>
      </div>

      <h3>Revenue by Day</h3>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={dataSet.revenueByDay}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="_id" />
          <YAxis />
          <Tooltip />
          <Legend />
          <Line type="monotone" dataKey="revenue" stroke="#2563eb" name="Revenue (₹)" />
        </LineChart>
      </ResponsiveContainer>

      <h3>Revenue by Room Type</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={dataSet.revenueByRoomType}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="_id" />
          <YAxis />
          <Tooltip />
          <Legend />
          <Bar dataKey="revenue" fill="#16a34a" name="Revenue (₹)" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
