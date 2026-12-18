import { useState } from 'react';
import AdminPortal from './Adminportal';
import logoImg from './assets/Z9-logo.jpg';
import profileImg from './assets/Profile.jpeg';
import './App.css';

const CONSULTATION_SLOTS = [
  'Mon–Fri • 10:00 AM–12:00 PM IST',
  'Mon–Fri • 2:00 PM–4:00 PM IST',
  'Sat • 11:00 AM–1:00 PM IST',
];

const SERVICES = [
  'Vulnerability Assessment & Penetration Testing',
  'Cloud & Infrastructure Security Review',
  'Incident Response & Threat Advisory',
  'Compliance & Security Architecture',
];

export default function App() {
  const [showAdmin, setShowAdmin] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    topic: SERVICES[0],
    slot: CONSULTATION_SLOTS[0],
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [apiDown, setApiDown] = useState(false);

  if (showAdmin) {
    return <AdminPortal onBack={() => setShowAdmin(false)} />;
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setSuccessMsg('');
    setApiDown(false);

    try {
      const res = await fetch('/api/consultations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        throw new Error('Request failed');
      }
      setSuccessMsg(
        `Thank you, ${form.name}. Your request for ${form.slot} has been sent.`
      );
      setForm({
        name: '',
        email: '',
        phone: '',
        topic: SERVICES[0],
        slot: CONSULTATION_SLOTS[0],
        message: '',
      });
    } catch {
      setApiDown(true);
    } finally {
      setSubmitting(false);
    }
  }

  const whatsappText = encodeURIComponent(
    `Hello Z9 Labs, I would like to book a consultation (${form.topic}) for ${form.slot}.`
  );

  return (
    <div className="page">
      <header className="navbar">
        <div className="brand">
          <img src={logoImg} alt="Z9 Labs" className="brand-logo" />
          <span>Z9 Labs</span>
        </div>
        <nav className="nav-links">
          <a href="#profile">Consultant Profile</a>
          <a href="#services">Services</a>
          <a href="#book">Book Session</a>
          <button
            type="button"
            className="outline-btn"
            onClick={() => setShowAdmin(true)}
          >
            Admin Login
          </button>
        </nav>
      </header>

      <main className="container">
        <section id="profile" className="profile-card">
          <img
            src={profileImg}
            alt="Mr. Akhilesh Rao Kanduri"
            className="profile-avatar"
          />
          <div>
            <h1>Mr. Akhilesh Rao Kanduri</h1>
            <p>Principal Cyber Security Consultant • Z9 Labs</p>
          </div>
        </section>

        <section id="services" className="section">
          <h2>Consultation Services</h2>
          <ul>
            {SERVICES.map((service) => (
              <li key={service}>{service}</li>
            ))}
          </ul>
        </section>

        <section id="book" className="section">
          <h2>Request a Consultation</h2>

          {successMsg && (
            <div className="alert success" role="status">
              {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="booking-form">
            <input
              type="text"
              name="name"
              placeholder="Your full name"
              value={form.name}
              onChange={handleChange}
              required
            />
            <input
              type="email"
              name="email"
              placeholder="Work email"
              value={form.email}
              onChange={handleChange}
              required
            />
            <input
              type="tel"
              name="phone"
              placeholder="Phone number"
              value={form.phone}
              onChange={handleChange}
              required
            />
            <select name="topic" value={form.topic} onChange={handleChange}>
              {SERVICES.map((service) => (
                <option key={service} value={service}>
                  {service}
                </option>
              ))}
            </select>
            <select name="slot" value={form.slot} onChange={handleChange}>
              {CONSULTATION_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
            <textarea
              name="message"
              rows={4}
              placeholder="Briefly describe your security question or scope..."
              value={form.message}
              onChange={handleChange}
            />
            <button type="submit" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Confirm Consultation Request'}
            </button>
          </form>

          {apiDown && (
            <div className="alert warning">
              <p>
                Backend API is not running yet—use WhatsApp below to send your request
                directly.
              </p>
              <a
                href={`https://wa.me/919493590350?text=${whatsappText}`}
                target="_blank"
                rel="noreferrer"
              >
                Send via WhatsApp
              </a>
            </div>
          )}
        </section>
      </main>

      <footer className="footer">
        <span>© 2026 Z9 Labs • www.z9labs.net</span>
        <button
          type="button"
          className="outline-btn"
          onClick={() => setShowAdmin(true)}
        >
          Admin Login
        </button>
      </footer>
    </div>
  );
}