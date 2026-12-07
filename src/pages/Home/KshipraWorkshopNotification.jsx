import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiCalendar, FiClock, FiTag, FiX } from 'react-icons/fi';
import GoldenButton from '../../components/common/GoldenButton.jsx';
import { KSHIPRA_COURSE } from '../Workshops/kshipraGanapatiCourseData.js';
import './KshipraWorkshopNotification.css';

const DISMISS_KEY = 'smtp_kshipra_notice_dismissed_v1';

function readDismissed() {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Compact homepage notice for the Kshipra Ganapati Level 1 workshop.
 *
 * The whole card and its "Register Now" button open the dedicated
 * registration page. Dismissing the card is remembered in localStorage.
 */
export default function KshipraWorkshopNotification() {
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(readDismissed);

  useEffect(() => {
    setDismissed(readDismissed());
  }, []);

  if (dismissed) return null;

  const openRegistration = () => navigate(KSHIPRA_COURSE.registrationPath);

  const dismiss = (event) => {
    event.stopPropagation();
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // If storage is unavailable the notice simply returns on next visit.
    }
  };

  return (
    <motion.aside
      className="kshipra-notice"
      role="complementary"
      aria-label="Kshipra Ganapati Level 1 workshop registration"
      initial={{ opacity: 0, y: -18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.7, delay: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
    >
      <div
        className="kshipra-notice__card"
        role="link"
        tabIndex={0}
        onClick={openRegistration}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openRegistration();
          }
        }}
      >
        <span className="kshipra-notice__accent" aria-hidden="true" />

        <button
          type="button"
          className="kshipra-notice__close"
          onClick={dismiss}
          aria-label="Dismiss workshop notification"
        >
          <FiX size={14} aria-hidden="true" />
        </button>

        <span className="kshipra-notice__badge">
          <span aria-hidden="true">✦</span> Registrations Open
        </span>

        <h2 className="kshipra-notice__title font-cinzel">
          Kshipra Ganapati
          <span className="kshipra-notice__title-gold">Level 1</span>
        </h2>

        <p className="kshipra-notice__subtitle font-serif">
          {KSHIPRA_COURSE.subtitle}
        </p>

        <div className="kshipra-notice__meta">
          <span><FiClock size={11} aria-hidden="true" /> {KSHIPRA_COURSE.duration}</span>
          <span><FiTag size={11} aria-hidden="true" /> {KSHIPRA_COURSE.feeDisplay}</span>
          <span><FiCalendar size={11} aria-hidden="true" /> 23 Dec 2026</span>
        </div>

        <GoldenButton
          label="Register Now"
          size="sm"
          noOrnaments
          onClick={(event) => {
            event.stopPropagation();
            openRegistration();
          }}
        />
      </div>
    </motion.aside>
  );
}
