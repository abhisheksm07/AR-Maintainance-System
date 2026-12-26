import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BadgeCheck,
  Boxes,
  Cpu,
  Eye,
  EyeOff,
  Glasses,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserPlus
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const DEMO_ACCOUNTS = [
  {
    key: 'technician',
    label: 'Technician',
    email: 'tech@indusxr.io',
    password: 'Tech@123',
    role: 'TECHNICIAN',
    badgeId: 'TECH-104',
    name: 'Senior Field Technician'
  },
  {
    key: 'admin',
    label: 'Administrator',
    email: 'admin@indusxr.io',
    password: 'Admin@123',
    role: 'ADMIN',
    badgeId: 'ADM-001',
    name: 'Plant Administrator'
  }
];

export default function LoginRegisterPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [isRegister, setIsRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: 'tech@indusxr.io',
    password: 'Tech@123',
    badgeId: 'TECH-205',
    role: 'TECHNICIAN'
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const switchMode = (registerMode) => {
    setIsRegister(registerMode);
    setError('');
  };

  const fillDemo = (account) => {
    setForm((prev) => ({
      ...prev,
      name: account.name,
      email: account.email,
      password: account.password,
      badgeId: account.badgeId,
      role: account.role
    }));
    setIsRegister(false);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isRegister) {
        await register(form);
      } else {
        await login(form.email, form.password);
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed. Check your credentials and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-visual" aria-label="IndusXR introduction">
        <div className="brand auth-brand">
          <span className="brand-mark">
            <Cpu size={21} strokeWidth={2.2} />
          </span>
          <span className="brand-copy">
            <span className="brand-title">
              Indus<em>XR</em>
            </span>
            <span className="brand-sub">Asset &amp; XR Operations</span>
          </span>
        </div>

        <div className="auth-visual-body">
          <span className="auth-kicker">Industrial maintenance, reimagined</span>
          <h1>
            Maintenance,
            <em>augmented.</em>
          </h1>
          <p>
            One workspace for every asset on the floor — interactive 3D digital twins, live fault
            telemetry, and safety-gated AR/VR procedures that guide technicians step by step.
          </p>

          <div className="auth-features">
            <div className="auth-feature">
              <span className="auth-feature-icon">
                <Boxes size={16} />
              </span>
              <div>
                Digital twin lab
                <small>Inspect every component in interactive 3D</small>
              </div>
            </div>
            <div className="auth-feature">
              <span className="auth-feature-icon">
                <Activity size={16} />
              </span>
              <div>
                Live fault telemetry
                <small>Rule-based alerts across temperature, vibration &amp; torque</small>
              </div>
            </div>
            <div className="auth-feature">
              <span className="auth-feature-icon">
                <Glasses size={16} />
              </span>
              <div>
                XR guided workflows
                <small>Web, mobile WebAR, Unity AR &amp; VR in one session trail</small>
              </div>
            </div>
          </div>
        </div>

        <div className="auth-visual-footer">
          <span>IndusXR Platform · v1.0</span>
          <span>Connected plant operations</span>
        </div>
      </section>

      <main className="auth-panel">
        <div className="auth-card">
          <div className="auth-card-head">
            <span className="eyebrow">{isRegister ? 'Operator onboarding' : 'Secure operator access'}</span>
            <h2>{isRegister ? 'Create your operator profile' : 'Welcome back to the floor.'}</h2>
            <p>
              {isRegister
                ? 'Register a technician or administrator badge to access asset workflows.'
                : 'Sign in with your operator badge to pick up where your shift left off.'}
            </p>
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={!isRegister}
              className={`auth-tab${!isRegister ? ' active' : ''}`}
              onClick={() => switchMode(false)}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRegister}
              className={`auth-tab${isRegister ? ' active' : ''}`}
              onClick={() => switchMode(true)}
            >
              Create account
            </button>
          </div>

          {error && (
            <div className="alert-error" role="alert">
              {error}
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && (
              <>
                <div className="field">
                  <label className="field-label" htmlFor="auth-name">
                    Full name
                  </label>
                  <div className="input-with-icon">
                    <User size={16} />
                    <input
                      id="auth-name"
                      className="input"
                      autoComplete="name"
                      required
                      placeholder="e.g. Maya Patel"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                  </div>
                </div>

                <div className="auth-form-row">
                  <div className="field">
                    <label className="field-label" htmlFor="auth-badge">
                      Badge ID
                    </label>
                    <div className="input-with-icon">
                      <BadgeCheck size={16} />
                      <input
                        id="auth-badge"
                        className="input"
                        required
                        value={form.badgeId}
                        onChange={(e) => setForm({ ...form, badgeId: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="auth-role">
                      Role
                    </label>
                    <select
                      id="auth-role"
                      className="select"
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value })}
                    >
                      <option value="TECHNICIAN">Technician</option>
                      <option value="ADMIN">Administrator</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            <div className="field">
              <label className="field-label" htmlFor="auth-email">
                Work email
              </label>
              <div className="input-with-icon">
                <Mail size={16} />
                <input
                  id="auth-email"
                  type="email"
                  className="input"
                  autoComplete="email"
                  required
                  placeholder="name@company.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="auth-password">
                Password
              </label>
              <div className="input-with-icon has-toggle">
                <Lock size={16} />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  className="input"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  required
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-lg auth-submit" disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner spinner-light" /> Authenticating…
                </>
              ) : isRegister ? (
                <>
                  <UserPlus size={16} /> Create operator account
                </>
              ) : (
                <>
                  Enter operations workspace <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="auth-demo">
            <div className="auth-demo-head">
              <span>Demo credentials</span>
              <span>Tap to autofill</span>
            </div>
            <div className="demo-accounts">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.key}
                  type="button"
                  className="demo-account"
                  onClick={() => fillDemo(account)}
                >
                  <strong>{account.label}</strong>
                  <code>{account.email}</code>
                  <code>{account.password}</code>
                </button>
              ))}
            </div>
          </div>

          <p className="auth-footnote">
            <ShieldCheck size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: '0.3rem' }} />
            Sessions are secured with JWT authentication and role-based access control.
          </p>
        </div>
      </main>
    </div>
  );
}
