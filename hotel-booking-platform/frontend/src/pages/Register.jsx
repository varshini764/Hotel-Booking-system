import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'customer' });
  const [error, setError] = useState('');
  const { register } = useAuth();
  const navigate = useNavigate();

  function update(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await register(form.name, form.email, form.password, form.role);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    }
  }

  return (
    <div className="form-page">
      <h2>Register</h2>
      {error && <p className="error">{error}</p>}
      <form onSubmit={handleSubmit}>
        <input placeholder="Full name" value={form.name} onChange={update('name')} required />
        <input placeholder="Email" value={form.email} onChange={update('email')} required />
        <input
          placeholder="Password"
          type="password"
          value={form.password}
          onChange={update('password')}
          required
        />
        <label className="muted">Account type</label>
        <select value={form.role} onChange={update('role')}>
          <option value="customer">Customer</option>
          <option value="staff">Hotel Staff</option>
        </select>
        <button className="btn" type="submit">Create account</button>
      </form>
      <p>
        Already have an account? <Link to="/login">Login</Link>
      </p>
    </div>
  );
}
