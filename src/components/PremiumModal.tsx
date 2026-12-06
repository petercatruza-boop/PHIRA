import { useState, type FormEvent } from 'react';
import { Check, Crown, Sparkles } from 'lucide-react';
import { Modal } from './Modal';

const FEATURES = [
  'Unlimited 1080p / 60 FPS exports',
  'Full style + effect library',
  'Logo, sticker and title animation packs',
  'No watermark on finished videos',
  'Priority rendering presets for Android',
];

interface PremiumModalProps {
  onClose: () => void;
}

export function PremiumModal({ onClose }: PremiumModalProps) {
  const [email, setEmail] = useState('');
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState('');

  const join = (event: FormEvent) => {
    event.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError('Enter a valid email address.');
      return;
    }
    try {
      localStorage.setItem('mvs:pro-waitlist', value);
    } catch {
      /* storage can be disabled */
    }
    setError('');
    setJoined(true);
  };

  return (
    <Modal
      title="Music Visualizer Pro"
      subtitle="Cinematic exports for creators. Join the early-access list."
      onClose={onClose}
      wide
    >
      <div className="premium-hero">
        <span className="premium-badge">
          <Crown size={14} /> PRO
        </span>
        <h3>Everything you need to publish music videos.</h3>
        <ul className="feature-list">
          {FEATURES.map((feature) => (
            <li key={feature}>
              <Check size={15} />
              {feature}
            </li>
          ))}
        </ul>
      </div>

      <div className="plan-grid">
        <div className="plan">
          <div className="plan-head">
            <b>Free</b>
            <span>Current</span>
          </div>
          <p className="plan-price">$0</p>
          <p className="plan-note">Full editor, 15s preview export, watermark-free canvas.</p>
          <div className="plan-current">
            <Check size={14} /> Active
          </div>
        </div>
        <div className="plan highlight">
          <div className="plan-head">
            <b>Pro</b>
            <span>Coming soon</span>
          </div>
          <p className="plan-price">
            $7<span>/mo</span>
          </p>
          <p className="plan-note">1080p 60 FPS MP4, effect packs, no watermark.</p>
          <div className="plan-current soon">
            <Sparkles size={14} /> In development
          </div>
        </div>
      </div>

      {joined ? (
        <div className="join-success" role="status">
          <Check size={16} />
          You are on the list. We will email <b>{email.trim()}</b> when Pro opens.
        </div>
      ) : (
        <form className="join-form" onSubmit={join}>
          <label>
            <span>Get early access</span>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError('');
              }}
              aria-label="Email address"
            />
          </label>
          <button type="submit" className="btn-primary">
            Join waitlist
          </button>
          {error ? <p className="form-error">{error}</p> : null}
        </form>
      )}

      <button type="button" className="link-btn" onClick={onClose}>
        Continue with the free studio
      </button>
    </Modal>
  );
}
