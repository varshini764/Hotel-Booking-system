import { useEffect, useState } from 'react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function CancellationAnalysis() {
  const { user } = useAuth();
  const [dataSet, setDataSet] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/dashboard/${user.hotel}/cancellations`)
      .then((res) => setDataSet(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load'));
  }, [user.hotel]);

  if (error) return <p className="error">{error}</p>;
  if (!dataSet) return <p>Loading...</p>;

  const leadTimeLabels = ['Past due', 'Same day', '1-3 days', '3-7 days', '1-2 wks', '2wks+'];
  const leadTimeData = dataSet.leadTimeAtCancellation
    .filter((b) => b._id !== 'other')
    .map((b, i) => ({ name: leadTimeLabels[i] || String(b._id), count: b.count }));

  return (
    <div>
      <h2>Cancellation Analysis</h2>
      <div className="row">
        <div className="stat"><span>Total Bookings</span><strong>{dataSet.totalBookings}</strong></div>
        <div className="stat"><span>Total Cancellations</span><strong>{dataSet.totalCancellations}</strong></div>
        <div className="stat"><span>Cancellation Rate</span><strong>{dataSet.cancellationRate}%</strong></div>
        <div className="stat"><span>Lost Revenue</span><strong>₹{dataSet.lostRevenue?.toFixed(0) || 0}</strong></div>
      </div>

      <h3>Cancellations per Day</h3>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={dataSet.cancellationsByDay}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="_id" />
          <YAxis />
          <Tooltip />
          <Line type="monotone" dataKey="cancellations" stroke="#dc2626" name="Cancellations" />
        </LineChart>
      </ResponsiveContainer>

      <h3>How Far Before Check-in Cancellations Happen</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={leadTimeData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="name" />
          <YAxis />
          <Tooltip />
          <Bar dataKey="count" fill="#ef4444" name="Cancellations" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
