import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { FiClock, FiCalendar, FiTag } from 'react-icons/fi';
import GoldenButton from './GoldenButton.jsx';
import './WorkshopCard.css';

/**
 * Workshop catalogue card.
 *
 * Uses the same `cp-card` design system as the Courses page so the workshop
 * catalogue has identical widths, image treatment, typography and actions.
 */
export default function WorkshopCard({ workshop }) {
  const navigate = useNavigate();
  const {
    title,
    subtitle,
    desc,
    img,
    path,
    comingSoon = false,
    badge,
    highlights = [],
    meta = [],
    primaryLabel,
    primaryPath,
    registerPath,
    secondaryLabel,
    secondaryPath,
    detailsPath,
  } = workshop;

  const goDetails = () => {
    if (!comingSoon) navigate(detailsPath || path);
  };

  const primaryDestination = registerPath || primaryPath || path;
  const primaryText = primaryLabel || (registerPath ? 'Register Now' : 'Know More');

  return (
    <motion.article
      className={`cp-card wpc-card${comingSoon ? ' wpc-card--coming-soon' : ''}${registerPath ? ' wpc-card--featured' : ''}`}
      whileHover={comingSoon ? undefined : { y: -8, boxShadow: '0 28px 64px rgba(123,30,58,0.13), 0 0 36px rgba(184,134,11,0.18)' }}
      transition={{ duration: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
      onClick={goDetails}
      onKeyDown={(event) => {
        if (!comingSoon && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          goDetails();
        }
      }}
      role={comingSoon ? undefined : 'link'}
      tabIndex={comingSoon ? undefined : 0}
      style={{ cursor: comingSoon ? 'default' : 'pointer' }}
    >
      <div className="cp-card__accent" />

      <div className={`cp-card__thumb wpc-card__thumb${img ? '' : ' wpc-card__thumb--empty'}`}>
        {img ? (
          <img src={img} alt={title} loading="lazy" className="cp-card__img" />
        ) : (
          <div className="wpc-card__img-placeholder" aria-hidden="true" />
        )}
        {badge && <span className="wpc-card__badge">{badge}</span>}
        {comingSoon && <span className="wpc-card__badge wpc-card__badge--soon">Coming Soon</span>}
      </div>

      <div className="cp-card__body wpc-card__body">
        <h3 className="cp-card__title font-cinzel">{title}</h3>
        {subtitle && <p className="wpc-card__subtitle">{subtitle}</p>}

        <div className="cp-card__rule">
          <span className="cp-card__rule-line" />
          <span className="cp-card__rule-dot" />
          <span className="cp-card__rule-line" />
        </div>

        <p className="cp-card__desc font-serif wpc-card__desc">{desc}</p>

        {highlights.length > 0 && (
          <div className="wpc-card__highlights">
            <p className="wpc-card__highlights-label font-cinzel">Course Highlights</p>
            <ul className="wpc-card__highlights-list">
              {highlights.map((item) => (
                <li key={item} className="font-serif">{item}</li>
              ))}
            </ul>
          </div>
        )}

        {meta.length > 0 && (
          <div className="wpc-card__meta">
            {meta.map((item) => {
              const Icon = item.icon === 'clock' ? FiClock : item.icon === 'calendar' ? FiCalendar : FiTag;
              return (
                <span key={`${item.label}-${item.value}`} className="wpc-card__chip">
                  <Icon size={11} aria-hidden="true" />
                  {item.label ? <strong>{item.label}</strong> : null}
                  {item.value}
                </span>
              );
            })}
          </div>
        )}

        <div className="cp-card__actions wpc-card__actions">
          <GoldenButton
            label={comingSoon ? 'Coming Soon' : primaryText}
            size="md"
            outlined={!registerPath}
            onClick={(event) => {
              event.stopPropagation();
              if (comingSoon) return;
              navigate(primaryDestination);
            }}
            style={comingSoon ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
          />
          {!comingSoon && registerPath && secondaryLabel && (
            <GoldenButton
              label={secondaryLabel}
              size="md"
              outlined
              noArrow
              onClick={(event) => {
                event.stopPropagation();
                navigate(secondaryPath || detailsPath || path);
              }}
            />
          )}
        </div>
      </div>
    </motion.article>
  );
}
