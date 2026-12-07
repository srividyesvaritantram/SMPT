import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiX } from 'react-icons/fi';
import GoldenButton from '../../components/common/GoldenButton.jsx';
import { KSHIPRA_COURSE } from '../Workshops/kshipraGanapatiCourseData.js';
import { isCourseAnnouncementExpired } from '../../utils/courseAnnouncement.js';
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
 * Prominent homepage announcement for the Kshipra Ganapati Level 1 course.
 *
 * • The whole card and its REGISTER NOW button open the registration page.
 * • Closing is remembered in localStorage.
 * • The announcement hides automatically on the local course start date and
 *   does not write a permanent dismissal when it expires.
 */
export default function KshipraWorkshopNotification() {
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(readDismissed);
  const [expired, setExpired] = useState(() => isCourseAnnouncementExpired());

  useEffect(() => {
    setDismissed(readDismissed());

    const checkDate = () => setExpired(isCourseAnnouncementExpired());
    checkDate();
    const timer = window.setInterval(checkDate, 60 * 1000);
    document.addEventListener('visibilitychange', checkDate);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', checkDate);
    };
  }, []);

  if (dismissed || expired) return null;

  const openRegistration = () => navigate(KSHIPRA_COURSE.registrationPath);

  const dismiss = (event) => {
    event.stopPropagation();
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // If storage is unavailable the notice simply returns on the next visit.
    }
  };

  return (
    <motion.aside
      className="kshipra-notice"
      role="complementary"
      aria-label="Kshipra Ganapati Level 1 workshop registration"
      initial={{ opacity: 0, y: -22, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.75, delay: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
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
        <span className="kshipra-notice__glow" aria-hidden="true" />

        <button
          type="button"
          className="kshipra-notice__close"
          onClick={dismiss}
          aria-label="Dismiss workshop announcement"
        >
          <FiX size={17} aria-hidden="true" />
        </button>

        <p className="kshipra-notice__title font-cinzel">
          <span className="kshipra-notice__spark" aria-hidden="true">✨</span>
          <span className="kshipra-notice__title-text">
            KSHIPRA GANAPATI <span className="kshipra-notice__dash">–</span>{' '}
            <span className="kshipra-notice__title-gold">LEVEL 1</span>
          </span>
          <span className="kshipra-notice__spark" aria-hidden="true">✨</span>
        </p>

        <span className="kshipra-notice__badge">REGISTRATIONS OPEN</span>

        <p className="kshipra-notice__subtitle font-serif">
          {KSHIPRA_COURSE.subtitle}
        </p>

        <div className="kshipra-notice__date">
          <span className="kshipra-notice__date-label">
            <span aria-hidden="true">📅</span> Classes Commence
          </span>
          <strong className="font-cinzel">{KSHIPRA_COURSE.startDate}</strong>
        </div>

        <ul className="kshipra-notice__facts">
          <li>
            <span aria-hidden="true">📚</span>
            <span><strong>48-Day</strong> Guided Learning Programme</span>
          </li>
          <li>
            <span aria-hidden="true">💰</span>
            <span>Course Fee: <strong>{KSHIPRA_COURSE.feeDisplay} only</strong></span>
          </li>
        </ul>

        <p className="kshipra-notice__urgency">
          Limited-time course announcement – Register before{' '}
          <strong>{KSHIPRA_COURSE.startDate}</strong>.
        </p>

        <GoldenButton
          label="REGISTER NOW"
          size="lg"
          noOrnaments
          onClick={(event) => {
            event.stopPropagation();
            openRegistration();
          }}
          style={{ width: '100%' }}
        />
      </div>
    </motion.aside>
  );
}
