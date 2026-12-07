import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FiArrowLeft,
  FiArrowRight,
  FiCalendar,
  FiCheck,
  FiChevronDown,
  FiClock,
  FiFileText,
  FiHelpCircle,
  FiImage,
  FiLink2,
  FiClipboard,
  FiMail,
  FiMapPin,
  FiPhone,
  FiRefreshCw,
  FiShield,
  FiTag,
  FiTrash2,
  FiUploadCloud,
  FiUser,
  FiUserCheck,
  FiGift,
  FiBookOpen,
  FiMessageCircle,
} from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import Navbar from '../../components/navbar/Navbar.jsx';
import GoldenButton from '../../components/common/GoldenButton.jsx';
import ScrollReveal from '../../components/common/ScrollReveal.jsx';
import { FooterSection } from '../Home/HomeSections.jsx';
import { SMTP_WHATSAPP_NUMBER } from '../../config/siteConfig.js';
import {
  submitRegistration,
  uploadAddressProof,
  validateAddressProofFile,
  isAddressProofStorageConfigured,
  formatFileSize,
  normalisePhone,
  ADDRESS_PROOF_ACCEPT,
  ADDRESS_PROOF_MAX_BYTES,
} from '../../services/registrationService.js';
import {
  KSHIPRA_COURSE,
  COURSE_HIGHLIGHTS,
  WHY_LEARN_KSHIPRA,
  COURSE_MODULES,
  COURSE_FORMAT_POINTS,
  LEARNING_APPROACH,
  COURSE_BENEFITS,
  COURSE_INCLUDES,
  TERMS_AND_CONDITIONS,
  COURSE_FAQS,
} from './kshipraGanapatiCourseData.js';
import kshipraImg from '../../assets/kshipra_ganapati.opt.jpg';
import logoImg from '../../assets/logo.opt.webp';
import './KshipraGanapatiRegistration.css';

const EMPTY_FORM = {
  fullName: '',
  phone: '',
  email: '',
  city: '',
  terms: false,
};

const BENEFIT_ICONS = {
  notes: FiBookOpen,
  guru: FiUserCheck,
  discussion: FiMessageCircle,
  prasadam: FiGift,
  photo: FiImage,
  guidelines: FiClipboard,
  doubt: FiHelpCircle,
  kankanam: FiLink2,
};

function scrollToId(id) {
  const element = document.getElementById(id);
  if (!element) return;
  const navbar = document.querySelector('nav.navbar');
  const offset = (navbar?.getBoundingClientRect().height || 72) + 18;
  const top = element.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
}

function buildWhatsAppMessage(form) {
  return [
    'Hello Sri Mahavidyeswari Tantra Peetham Team 🙏',
    '',
    'I would like to register for the Kshipra Ganapati Level 1 Course.',
    '',
    'My Registration Details:',
    '',
    `Name: ${form.fullName.trim()}`,
    `WhatsApp Number: ${form.phone.trim()}`,
    `Email: ${form.email.trim() || 'Not provided'}`,
    `City: ${form.city.trim()}`,
    `Course: ${KSHIPRA_COURSE.displayTitle}`,
    `Course: ${KSHIPRA_COURSE.subtitle}`,
    `Course Duration: ${KSHIPRA_COURSE.duration}`,
    `Starting Date: ${KSHIPRA_COURSE.startDate}`,
    `Course Fee: ${KSHIPRA_COURSE.feeDisplay}`,
    'Address Proof: Submitted securely for verification.',
    '',
    'I am interested in joining this spiritual learning programme.',
    '',
    'Kindly share the payment details and further registration instructions.',
    '',
    'Thank you.',
  ].join('\n');
}

function validateForm(form) {
  const errors = {};
  const name = form.fullName.trim();
  const city = form.city.trim();
  const phoneDigits = normalisePhone(form.phone);
  const email = form.email.trim();

  if (name.length < 2) {
    errors.fullName = 'Please enter your full name.';
  } else if (!/^[a-zA-Z\u00C0-\u024F\u0900-\u097F .'\-]{2,80}$/.test(name)) {
    errors.fullName = 'Please enter a valid full name.';
  }

  if (!phoneDigits) {
    errors.phone = 'Please enter your WhatsApp mobile number.';
  } else if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    errors.phone = 'Enter a valid mobile number with 10 to 15 digits.';
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.email = 'Enter a valid email address, or leave this field blank.';
  }

  if (city.length < 2) {
    errors.city = 'Please enter your city or location.';
  }

  if (!form.terms) {
    errors.terms = 'Please confirm that you have read the course details and terms.';
  }

  return errors;
}

function SectionHead({ eyebrow, title, subtitle, tone = 'dark', align = 'center' }) {
  return (
    <div className={`kgr-head kgr-head--${tone} kgr-head--${align}`}>
      <span className="kgr-head__eyebrow">{eyebrow}</span>
      <h2 className="kgr-head__title font-cinzel">{title}</h2>
      {subtitle && <p className="kgr-head__sub font-serif">{subtitle}</p>}
      <div className="kgr-head__rule" aria-hidden="true">
        <span />
        <i>✦</i>
        <span />
      </div>
    </div>
  );
}

function AccordionRow({ id, number, title, summary, open, onToggle, children }) {
  return (
    <article className={`kgr-acc${open ? ' is-open' : ''}`}>
      <h3 className="kgr-acc__heading">
        <button
          type="button"
          className="kgr-acc__trigger"
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          id={`${id}-trigger`}
          onClick={onToggle}
        >
          {number && <span className="kgr-acc__number font-cinzel">{number}</span>}
          <span className="kgr-acc__title-wrap">
            <span className="kgr-acc__title font-cinzel">{title}</span>
            {summary && <span className="kgr-acc__summary">{summary}</span>}
          </span>
          <span className="kgr-acc__icon" aria-hidden="true">
            <FiChevronDown />
          </span>
        </button>
      </h3>
      <div
        className="kgr-acc__panel"
        id={`${id}-panel`}
        role="region"
        aria-labelledby={`${id}-trigger`}
      >
        <div className="kgr-acc__panel-inner">{children}</div>
      </div>
    </article>
  );
}

export default function KshipraGanapatiRegistration() {
  const navigate = useNavigate();
  const [openModule, setOpenModule] = useState(COURSE_MODULES[0].id);
  const [openFaq, setOpenFaq] = useState(null);
  const [termsOpen, setTermsOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [proofFile, setProofFile] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submission, setSubmission] = useState(null);
  const submittingRef = useRef(false);
  const formRef = useRef(null);
  const proofInputRef = useRef(null);

  const storageConfigured = isAddressProofStorageConfigured();

  useEffect(() => {
    document.title = 'Kshipra Ganapati – Level 1 Registration | Sri Mahavidyesvari Tantra Peetham';
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, []);

  const updateField = (field) => (event) => {
    const value = field === 'terms' ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSubmission(null);
  };

  const scrollToProofField = () => {
    const field = formRef.current?.querySelector('[data-proof-field]');
    if (!field) return;
    const navbar = document.querySelector('nav.navbar');
    const offset = (navbar?.getBoundingClientRect().height || 72) + 24;
    window.scrollTo({
      top: Math.max(0, field.getBoundingClientRect().top + window.scrollY - offset),
      behavior: 'smooth',
    });
  };

  const applyProofFile = (file) => {
    setUploadError('');
    setSubmission(null);

    if (!file) {
      setProofFile(null);
      return;
    }

    const validationError = validateAddressProofFile(file);
    if (validationError) {
      setProofFile(null);
      setErrors((current) => ({ ...current, addressProof: validationError }));
      if (proofInputRef.current) proofInputRef.current.value = '';
      return;
    }

    setProofFile(file);
    setErrors((current) => ({ ...current, addressProof: undefined }));
  };

  const handleProofChange = (event) => {
    applyProofFile(event.target.files?.[0] || null);
  };

  const handleProofDrop = (event) => {
    event.preventDefault();
    applyProofFile(event.dataTransfer?.files?.[0] || null);
  };

  const removeProof = () => {
    setProofFile(null);
    setUploadError('');
    setErrors((current) => ({ ...current, addressProof: undefined }));
    if (proofInputRef.current) proofInputRef.current.value = '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRef.current) return;

    const nextErrors = validateForm(form);
    if (!proofFile) {
      nextErrors.addressProof =
        'Please upload an address proof document (PDF, JPG, JPEG or PNG, up to 5 MB).';
    } else {
      const proofValidation = validateAddressProofFile(proofFile);
      if (proofValidation) nextErrors.addressProof = proofValidation;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstField = Object.keys(nextErrors)[0];
      if (firstField === 'addressProof') {
        scrollToProofField();
      } else {
        const field = formRef.current?.querySelector(`[name="${firstField}"]`);
        field?.focus({ preventScroll: true });
        if (field) {
          const navbar = document.querySelector('nav.navbar');
          const offset = (navbar?.getBoundingClientRect().height || 72) + 24;
          window.scrollTo({
            top: Math.max(0, field.getBoundingClientRect().top + window.scrollY - offset),
            behavior: 'smooth',
          });
        }
      }
      return;
    }

    if (!storageConfigured) {
      setUploadError(
        'Secure address-proof storage is not configured. Registration cannot be completed until the Peetham enables the secure document service.'
      );
      scrollToProofField();
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setUploadError('');
    setSubmission(null);

    // Open the WhatsApp tab synchronously so the browser treats it as part of
    // the submit gesture. It is closed again if the secure upload fails.
    let waWindow = null;
    try {
      waWindow = window.open('about:blank', '_blank');
      if (waWindow) {
        waWindow.opener = null;
        try {
          waWindow.document.title = 'Opening WhatsApp…';
          if (waWindow.document.body) {
            waWindow.document.body.innerHTML =
              '<p style="font-family:sans-serif;padding:24px;color:#4a0f22">Preparing your WhatsApp registration message…</p>';
          }
        } catch {
          // The blank tab is still usable; only the placeholder text is skipped.
        }
      }
    } catch {
      waWindow = null;
    }

    try {
      const proof = await uploadAddressProof(proofFile);
      const { record, duplicate } = await submitRegistration(
        {
          fullName: form.fullName,
          phone: form.phone,
          email: form.email,
          city: form.city,
          courseId: KSHIPRA_COURSE.id,
          courseName: KSHIPRA_COURSE.displayTitle,
          courseSubtitle: KSHIPRA_COURSE.subtitle,
          courseDuration: KSHIPRA_COURSE.duration,
          courseFee: KSHIPRA_COURSE.fee,
          courseFeeDisplay: KSHIPRA_COURSE.feeDisplay,
          courseStartDate: KSHIPRA_COURSE.startDate,
        },
        proof
      );

      const message = buildWhatsAppMessage(form);
      const url = `https://wa.me/${SMTP_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
      let opened = false;

      if (waWindow) {
        try {
          waWindow.location.replace(url);
          opened = true;
        } catch {
          waWindow = null;
        }
      }

      if (!opened) {
        try {
          waWindow = window.open(url, '_blank');
          if (waWindow) {
            waWindow.opener = null;
            opened = true;
          }
        } catch {
          opened = false;
        }
      }

      setSubmission({
        record,
        duplicate,
        url,
        opened,
        proofName: record.addressProof?.originalName || proofFile.name,
      });
    } catch (error) {
      if (waWindow) {
        try {
          waWindow.close();
        } catch {
          // The tab may already be closed by the browser.
        }
      }

      if (error?.code === 'ADDRESS_PROOF') {
        setErrors((current) => ({ ...current, addressProof: error.message }));
        scrollToProofField();
      } else {
        setUploadError(
          error?.message ||
            'Your registration could not be completed. Please try again or contact the Peetham on WhatsApp.'
        );
      }
    } finally {
      setSubmitting(false);
      submittingRef.current = false;
    }
  };

  return (
    <div className="kgr-page">
      <Navbar />

      {/* ── HERO ───────────────────────────────────────────────── */}
      <header className="kgr-hero">
        <div className="kgr-hero__pattern" aria-hidden="true" />
        <div className="kgr-hero__glow" aria-hidden="true" />
        <div className="kgr-hero__inner">
          <motion.div
            className="kgr-hero__content"
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <button type="button" className="kgr-back" onClick={() => navigate('/workshops')}>
              <FiArrowLeft size={15} aria-hidden="true" />
              Back to Workshops
            </button>

            <span className="kgr-hero__eyebrow">Kshipra Ganapati · Level 1</span>

            <h1 className="kgr-hero__title font-cinzel">
              KSHIPRA GANAPATI
              <span className="kgr-hero__title-gold">LEVEL 1</span>
            </h1>

            <p className="kgr-hero__subtitle font-cinzel">
              Japa Sadhana Vidhi &amp; Stotra Parayana
            </p>

            <p className="kgr-hero__journey font-serif">A Guided 48-Day Spiritual Learning Journey</p>

            <p className="kgr-hero__desc font-serif">
              Learn the traditional methods of Kshipra Ganapati worship, mantra japa, dhyana and
              stotra parayana through structured classes and guided practice.
            </p>

            <div className="kgr-hero__meta">
              <span><FiClock aria-hidden="true" /> 48 Days</span>
              <span><FiTag aria-hidden="true" /> {KSHIPRA_COURSE.feeDisplay}</span>
              <span><FiCalendar aria-hidden="true" /> 23 December 2026</span>
            </div>

            <div className="kgr-hero__actions">
              <GoldenButton
                label="Register Now"
                size="lg"
                icon={FiArrowRight}
                noOrnaments
                onClick={() => scrollToId('register')}
              />
              <GoldenButton
                label="View Curriculum"
                size="lg"
                outlined
                noOrnaments
                onClick={() => scrollToId('curriculum')}
              />
            </div>
          </motion.div>

          <motion.figure
            className="kgr-hero__figure"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, delay: 0.12 }}
          >
            <div className="kgr-hero__halo" aria-hidden="true" />
            <div className="kgr-hero__image-frame">
              <img src={kshipraImg} alt="Kshipra Ganapati" loading="eager" draggable="false" />
            </div>
            <figcaption className="font-serif">Kshipra Ganapati · the swift remover of obstacles</figcaption>
            <span className="kgr-hero__seal">Registrations<br />Open</span>
          </motion.figure>
        </div>
      </header>

      <main>
        {/* ── SECTION A · COURSE INTRODUCTION ───────────────────── */}
        <section id="overview" className="kgr-section kgr-section--cream">
          <div className="kgr-shell">
            <div className="kgr-intro">
              <ScrollReveal className="kgr-intro__copy">
                <SectionHead
                  eyebrow="Course Introduction"
                  title="Kshipra Ganapati – Level 1"
                  subtitle={KSHIPRA_COURSE.subtitle}
                  align="left"
                />
                <p className="kgr-lead font-serif">
                  Learn the traditional methods of Kshipra Ganapati worship, mantra japa, dhyana and
                  stotra parayana through structured classes and guided practice.
                </p>
                <p className="kgr-body font-serif">
                  <strong>Kshipra</strong> means swift or prompt. Kshipra Ganapati is traditionally
                  worshipped for the removal of obstacles and for seeking divine blessings in one&apos;s
                  endeavours.
                </p>
                <p className="kgr-body font-serif">
                  This course introduces students to the devotional, philosophical and practical
                  foundations of Kshipra Ganapati Upasana.
                </p>
                <div className="kgr-objective">
                  <span aria-hidden="true">✦</span>
                  <p className="font-serif">
                    The objective is not simply to learn a mantra, but to understand the practice,
                    its meaning, discipline and traditional foundations.
                  </p>
                </div>
              </ScrollReveal>

              <ScrollReveal delay={0.08} className="kgr-intro__aside">
                <div className="kgr-why-card">
                  <div className="kgr-why-card__head">
                    <img src={logoImg} alt="" aria-hidden="true" />
                    <div>
                      <span className="kgr-why-card__eyebrow">Why learn this Upasana?</span>
                      <h3 className="font-cinzel">Seven Reasons to Begin</h3>
                    </div>
                  </div>
                  <ul>
                    {WHY_LEARN_KSHIPRA.map((item) => (
                      <li key={item} className="font-serif">
                        <span className="kgr-tick"><FiCheck size={11} aria-hidden="true" /></span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </ScrollReveal>
            </div>

            <ScrollReveal delay={0.14} className="kgr-highlights-wrap">
              <div className="kgr-highlights">
                <div className="kgr-highlights__head">
                  <span className="kgr-highlights__label font-cinzel">Course Highlights</span>
                  <p className="font-serif">
                    A structured foundation in traditional worship, mantra practice and daily discipline.
                  </p>
                </div>
                <div className="kgr-highlights__grid">
                  {COURSE_HIGHLIGHTS.map((item) => (
                    <div key={item} className="kgr-highlight font-serif">
                      <span aria-hidden="true">✦</span>
                      {item}
                    </div>
                  ))}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ── WHAT'S INCLUDED / COURSE BENEFITS ────────────────── */}
        <section id="benefits" className="kgr-section kgr-section--benefits">
          <div className="kgr-shell">
            <ScrollReveal>
              <SectionHead
                eyebrow="Course Benefits"
                title="What&apos;s Included in This Course?"
                subtitle="Eight thoughtfully arranged inclusions that support your learning, practice and guidance throughout the programme."
              />
            </ScrollReveal>

            <div className="kgr-benefits">
              {COURSE_BENEFITS.map((benefit, index) => {
                const Icon = BENEFIT_ICONS[benefit.icon] || FiGift;
                return (
                  <ScrollReveal
                    key={benefit.id}
                    delay={index * 0.045}
                    className="kgr-benefit-wrap"
                  >
                    <article className="kgr-benefit">
                      <span className="kgr-benefit__no font-cinzel" aria-hidden="true">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="kgr-benefit__icon" aria-hidden="true">
                        <Icon size={23} />
                      </span>
                      <h3 className="kgr-benefit__title font-cinzel">{benefit.title}</h3>
                      <p className="kgr-benefit__desc font-serif">{benefit.description}</p>
                    </article>
                  </ScrollReveal>
                );
              })}
            </div>

            <ScrollReveal>
              <p className="kgr-benefits__note font-serif">
                <span aria-hidden="true">✦</span> The course kit also includes a Japa Mala for
                regular mantra recitation and daily practice.
              </p>
            </ScrollReveal>
          </div>
        </section>

        {/* ── CURRICULUM ───────────────────────────────────────── */}
        <section id="curriculum" className="kgr-section kgr-section--parchment">
          <div className="kgr-shell">
            <ScrollReveal>
              <SectionHead
                eyebrow="Course Curriculum"
                title="What Will You Learn?"
                subtitle="Eleven guided modules, from the first orientation to the completion of Level 1."
              />
            </ScrollReveal>

            <div className="kgr-accordion">
              {COURSE_MODULES.map((module) => (
                <AccordionRow
                  key={module.id}
                  id={module.id}
                  number={module.no}
                  title={module.title}
                  summary={module.summary}
                  open={openModule === module.id}
                  onToggle={() => setOpenModule((current) => (current === module.id ? null : module.id))}
                >
                  <ul className="kgr-topic-list">
                    {module.topics.map((topic) => (
                      <li key={topic} className="font-serif">
                        <span aria-hidden="true">✦</span>
                        {topic}
                      </li>
                    ))}
                  </ul>
                </AccordionRow>
              ))}
            </div>

            <ScrollReveal>
              <p className="kgr-note font-serif">
                <strong>Note:</strong> Level 1 covers Japa Vidhi and Stotra Parayana. Advanced
                practices are not included as Level 1 instructions unless specifically taught.
              </p>
            </ScrollReveal>
          </div>
        </section>

        {/* ── DURATION & FORMAT ────────────────────────────────── */}
        <section id="format" className="kgr-section kgr-section--maroon">
          <div className="kgr-shell">
            <ScrollReveal>
              <SectionHead
                eyebrow="Course Duration &amp; Learning Format"
                title="48 Days of Guided Learning"
                subtitle="A short structured classroom phase followed by dedicated practice, clarification and personal guidance."
                tone="light"
              />
            </ScrollReveal>

            <div className="kgr-format">
              <ScrollReveal className="kgr-format__card-wrap">
                <div className="kgr-format__card">
                  <div className="kgr-format__icon" aria-hidden="true">📚</div>
                  <span className="kgr-format__eyebrow font-cinzel">Course Duration</span>
                  <h3 className="kgr-format__big font-cinzel">48 Days</h3>
                  <ul>
                    {COURSE_FORMAT_POINTS.map((point) => (
                      <li key={point} className="font-serif">
                        <FiCheck size={13} aria-hidden="true" />
                        {point}
                      </li>
                    ))}
                  </ul>
                  <p className="kgr-format__foot font-serif">
                    Participants can contact the teaching team for guidance and clarification
                    regarding their practice.
                  </p>
                </div>
              </ScrollReveal>

              <ScrollReveal delay={0.1} className="kgr-approach-wrap">
                <div className="kgr-approach">
                  <span className="kgr-approach__eyebrow font-cinzel">Our Learning Approach</span>
                  <div className="kgr-approach__steps" aria-label="Learn, understand, practise, clarify, continue">
                    {LEARNING_APPROACH.map((step, index) => (
                      <div key={step} className="kgr-approach__step">
                        <span className="kgr-approach__no">{String(index + 1).padStart(2, '0')}</span>
                        <span className="kgr-approach__word font-cinzel">{step}</span>
                        {index < LEARNING_APPROACH.length - 1 && (
                          <FiArrowRight className="kgr-approach__arrow" aria-hidden="true" />
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="kgr-approach__text font-serif">
                    Learn with devotion, practise with discipline and gain traditional knowledge.
                  </p>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* ── FEES & REGISTRATION DETAILS ──────────────────────── */}
        <section id="fees" className="kgr-section kgr-section--cream">
          <div className="kgr-shell">
            <ScrollReveal>
              <SectionHead
                eyebrow="Course Fees &amp; Registration"
                title="Your Place on the 48-Day Journey"
                subtitle="The complete course fee, what is included and the next step to register."
              />
            </ScrollReveal>

            <div className="kgr-pricing">
              <ScrollReveal className="kgr-pricing__card-wrap">
                <div className="kgr-price-card">
                  <span className="kgr-price-card__corner kgr-price-card__corner--tl" aria-hidden="true">✦</span>
                  <span className="kgr-price-card__corner kgr-price-card__corner--br" aria-hidden="true">✦</span>

                  <span className="kgr-price-card__badge">Level 1 · Registrations Open</span>
                  <h3 className="kgr-price-card__title font-cinzel">KSHIPRA GANAPATI – LEVEL 1</h3>
                  <p className="kgr-price-card__subtitle font-serif">Japa Vidhi &amp; Stotra Parayana</p>

                  <div className="kgr-price-card__amount">
                    <span className="kgr-price-card__amount-label">Total Course Fee</span>
                    <div>
                      <strong className="font-cinzel">{KSHIPRA_COURSE.feeDisplay}</strong>
                      <span>only</span>
                    </div>
                  </div>

                  <dl className="kgr-price-card__facts">
                    <div>
                      <dt>Course Duration</dt>
                      <dd>48 Days</dd>
                    </div>
                    <div>
                      <dt>Starting Date</dt>
                      <dd>23 December 2026</dd>
                    </div>
                  </dl>

                  <div className="kgr-price-card__includes">
                    <p className="font-cinzel">What&apos;s Included</p>
                    <ul>
                      {COURSE_INCLUDES.map((item) => (
                        <li key={item} className="font-serif">
                          <FiCheck size={12} aria-hidden="true" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <GoldenButton
                    label="Register Through WhatsApp"
                    size="lg"
                    icon={FaWhatsapp}
                    noOrnaments
                    onClick={() => scrollToId('register')}
                    style={{ width: '100%' }}
                  />
                  <p className="kgr-price-card__subject font-serif">
                    Registration and payment are subject to confirmation by SMTP.
                  </p>
                </div>
              </ScrollReveal>

              <ScrollReveal delay={0.1} className="kgr-update-wrap">
                <aside className="kgr-update">
                  <span className="kgr-update__flag">Important Course Update</span>
                  <h3 className="kgr-update__title font-cinzel">Classes commence on 23 December 2026</h3>
                  <p className="font-serif">
                    After successful payment confirmation, participants will be added to the
                    official course WhatsApp group.
                  </p>
                  <p className="font-serif">
                    All class-related updates, learning instructions and further announcements will
                    be shared through the official group.
                  </p>
                  <div className="kgr-update__divider" aria-hidden="true">
                    <span />
                    <i>✦</i>
                    <span />
                  </div>
                  <div className="kgr-update__step">
                    <span className="kgr-update__step-no font-cinzel">01</span>
                    <div>
                      <strong className="font-cinzel">Submit your enquiry</strong>
                      <p className="font-serif">Prepare your registration details and send them to the Peetham on WhatsApp.</p>
                    </div>
                  </div>
                  <div className="kgr-update__step">
                    <span className="kgr-update__step-no font-cinzel">02</span>
                    <div>
                      <strong className="font-cinzel">Receive payment guidance</strong>
                      <p className="font-serif">The team will share verified payment details and further instructions.</p>
                    </div>
                  </div>
                  <div className="kgr-update__step">
                    <span className="kgr-update__step-no font-cinzel">03</span>
                    <div>
                      <strong className="font-cinzel">Join the official group</strong>
                      <p className="font-serif">After payment verification, you will be added to the course WhatsApp group.</p>
                    </div>
                  </div>
                </aside>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* ── TERMS ────────────────────────────────────────────── */}
        <section id="terms" className="kgr-section kgr-section--parchment kgr-section--compact">
          <div className="kgr-shell kgr-shell--narrow">
            <ScrollReveal>
              <SectionHead
                eyebrow="Before You Register"
                title="Terms and Conditions"
                subtitle="Please read these before submitting your registration enquiry."
              />
            </ScrollReveal>
            <ScrollReveal delay={0.06}>
              <div className={`kgr-terms${termsOpen ? ' is-open' : ''}`}>
                <button
                  type="button"
                  className="kgr-terms__trigger"
                  aria-expanded={termsOpen}
                  aria-controls="terms-panel"
                  onClick={() => setTermsOpen((current) => !current)}
                >
                  <span className="font-cinzel">Course Terms and Conditions</span>
                  <span className="kgr-terms__icon" aria-hidden="true"><FiChevronDown /></span>
                </button>
                <div className="kgr-terms__panel" id="terms-panel">
                  <div className="kgr-terms__inner">
                    <ol>
                      {TERMS_AND_CONDITIONS.map((term) => (
                        <li key={term} className="font-serif">{term}</li>
                      ))}
                    </ol>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ── FAQ ──────────────────────────────────────────────── */}
        <section id="faq" className="kgr-section kgr-section--cream">
          <div className="kgr-shell kgr-shell--narrow">
            <ScrollReveal>
              <SectionHead
                eyebrow="Frequently Asked Questions"
                title="Your Questions, Answered"
                subtitle="Clear information for anyone new to mantra and spiritual learning."
              />
            </ScrollReveal>

            <div className="kgr-accordion kgr-accordion--faq">
              {COURSE_FAQS.map((faq, index) => (
                <AccordionRow
                  key={faq.id}
                  id={faq.id}
                  number={String(index + 1).padStart(2, '0')}
                  title={faq.question}
                  open={openFaq === faq.id}
                  onToggle={() => setOpenFaq((current) => (current === faq.id ? null : faq.id))}
                >
                  <p className="kgr-faq-answer font-serif">{faq.answer}</p>
                </AccordionRow>
              ))}
            </div>
          </div>
        </section>

        {/* ── REGISTRATION FORM ────────────────────────────────── */}
        <section id="register" className="kgr-section kgr-section--register">
          <div className="kgr-register__pattern" aria-hidden="true" />
          <div className="kgr-shell">
            <ScrollReveal>
              <SectionHead
                eyebrow="Registration"
                title="Request Your Registration"
                subtitle="Complete the form below. Your details will be prepared in a WhatsApp message for you to review and send."
                tone="light"
              />
            </ScrollReveal>

            <div className="kgr-register">
              <ScrollReveal className="kgr-register__intro">
                <div className="kgr-register__summary">
                  <img src={kshipraImg} alt="" aria-hidden="true" />
                  <div>
                    <span className="kgr-register__summary-eyebrow font-cinzel">You are registering for</span>
                    <h3 className="font-cinzel">Kshipra Ganapati – Level 1</h3>
                    <p className="font-serif">Japa Sadhana Vidhi &amp; Stotra Parayana</p>
                  </div>
                </div>

                <dl className="kgr-register__facts">
                  <div><dt>Duration</dt><dd>48 Days</dd></div>
                  <div><dt>Starting Date</dt><dd>23 December 2026</dd></div>
                  <div><dt>Course Fee</dt><dd>{KSHIPRA_COURSE.feeDisplay} only</dd></div>
                </dl>

                <div className="kgr-register__steps">
                  <p className="font-cinzel">How registration works</p>
                  <ol>
                    <li className="font-serif"><span>1</span> Fill in your details, upload your address proof and accept the terms.</li>
                    <li className="font-serif"><span>2</span> Your address proof is stored securely and verified privately.</li>
                    <li className="font-serif"><span>3</span> WhatsApp opens with your registration message prepared.</li>
                    <li className="font-serif"><span>4</span> Press <strong>Send</strong> in WhatsApp to reach the Peetham.</li>
                    <li className="font-serif"><span>5</span> The team will guide you on payment and course access.</li>
                  </ol>
                </div>

                <p className="kgr-register__privacy font-serif">
                  Your registration details are used only to prepare this enquiry and to keep an
                  internal record of the request. Your address proof is uploaded to private
                  storage, visible only to authorised administrators, and never shown publicly.
                </p>
              </ScrollReveal>

              <ScrollReveal delay={0.08} className="kgr-register__form-wrap">
                <form className="kgr-form" ref={formRef} onSubmit={handleSubmit} noValidate>
                  <div className="kgr-form__head">
                    <span className="kgr-form__eyebrow font-cinzel">Registration Details</span>
                    <h3 className="font-cinzel">Tell us about you</h3>
                    <p className="font-serif">Fields marked <span aria-hidden="true">*</span> are required.</p>
                  </div>

                  {submission && (
                    <div className="kgr-success" role="status" aria-live="polite">
                      <span className="kgr-success__icon" aria-hidden="true">✓</span>
                      <div>
                        <strong className="font-cinzel">
                          {submission.duplicate ? 'Your enquiry was already prepared' : 'Registration enquiry prepared'}
                        </strong>
                        <p className="font-serif">
                          Reference: <b>{submission.record.reference}</b>
                        </p>
                        <p className="font-serif">
                          Address proof: <b>{submission.proofName}</b> — submitted securely for
                          verification. It is not included in the WhatsApp message.
                        </p>
                        <p className="font-serif">
                          {submission.opened
                            ? 'WhatsApp has opened in a new tab with your details. Please press Send in WhatsApp to deliver your enquiry.'
                            : 'Your browser blocked the WhatsApp window. Use the button below to open WhatsApp with your prepared message.'}
                        </p>
                        <div className="kgr-success__actions">
                          <a href={submission.url} target="_blank" rel="noopener noreferrer" className="kgr-success__link">
                            <FaWhatsapp aria-hidden="true" /> Open WhatsApp again
                          </a>
                          <button type="button" className="kgr-success__edit" onClick={() => setSubmission(null)}>
                            Edit details
                          </button>
                        </div>
                        <p className="kgr-success__note font-serif">
                          Please do not make any payment until the official SMTP team shares verified
                          payment details with you.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="kgr-form__grid">
                    <div className={`kgr-field${errors.fullName ? ' has-error' : ''}`}>
                      <label htmlFor="kgr-name"><FiUser aria-hidden="true" /> Full Name <span aria-hidden="true">*</span></label>
                      <input
                        id="kgr-name"
                        name="fullName"
                        type="text"
                        autoComplete="name"
                        placeholder="Your full name"
                        value={form.fullName}
                        onChange={updateField('fullName')}
                        aria-invalid={Boolean(errors.fullName)}
                        aria-describedby={errors.fullName ? 'kgr-name-error' : undefined}
                      />
                      {errors.fullName && <p className="kgr-field__error" id="kgr-name-error">{errors.fullName}</p>}
                    </div>

                    <div className={`kgr-field${errors.phone ? ' has-error' : ''}`}>
                      <label htmlFor="kgr-phone"><FiPhone aria-hidden="true" /> WhatsApp Mobile Number <span aria-hidden="true">*</span></label>
                      <input
                        id="kgr-phone"
                        name="phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder="e.g. +91 98765 43210"
                        value={form.phone}
                        onChange={updateField('phone')}
                        aria-invalid={Boolean(errors.phone)}
                        aria-describedby={errors.phone ? 'kgr-phone-error' : undefined}
                      />
                      {errors.phone && <p className="kgr-field__error" id="kgr-phone-error">{errors.phone}</p>}
                    </div>

                    <div className={`kgr-field${errors.email ? ' has-error' : ''}`}>
                      <label htmlFor="kgr-email"><FiMail aria-hidden="true" /> Email Address <span className="kgr-field__optional">(optional)</span></label>
                      <input
                        id="kgr-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={form.email}
                        onChange={updateField('email')}
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={errors.email ? 'kgr-email-error' : undefined}
                      />
                      {errors.email && <p className="kgr-field__error" id="kgr-email-error">{errors.email}</p>}
                    </div>

                    <div className={`kgr-field${errors.city ? ' has-error' : ''}`}>
                      <label htmlFor="kgr-city"><FiMapPin aria-hidden="true" /> City / Location <span aria-hidden="true">*</span></label>
                      <input
                        id="kgr-city"
                        name="city"
                        type="text"
                        autoComplete="address-level2"
                        placeholder="Your city or location"
                        value={form.city}
                        onChange={updateField('city')}
                        aria-invalid={Boolean(errors.city)}
                        aria-describedby={errors.city ? 'kgr-city-error' : undefined}
                      />
                      {errors.city && <p className="kgr-field__error" id="kgr-city-error">{errors.city}</p>}
                    </div>
                  </div>

                  <div className="kgr-form__auto">
                    <div>
                      <span>Course Name</span>
                      <strong>Kshipra Ganapati – Level 1</strong>
                    </div>
                    <div>
                      <span>Course Fee</span>
                      <strong>{KSHIPRA_COURSE.feeDisplay} only</strong>
                    </div>
                    <div>
                      <span>Course Start Date</span>
                      <strong>23 December 2026</strong>
                    </div>
                  </div>

                  <div
                    className={`kgr-proof${errors.addressProof ? ' has-error' : ''}`}
                    data-proof-field
                  >
                    <div className="kgr-proof__head">
                      <span className="kgr-proof__icon" aria-hidden="true">
                        <FiUploadCloud size={22} />
                      </span>
                      <div>
                        <p className="kgr-proof__label" id="kgr-proof-label">
                          Address Proof – Upload Document <span aria-hidden="true">*</span>
                        </p>
                        <p className="kgr-proof__help">
                          Please upload a valid address proof document for registration
                          verification.
                        </p>
                      </div>
                    </div>

                    <div className="kgr-proof__formats">
                      <span><FiFileText size={12} aria-hidden="true" /> PDF, JPG, JPEG, PNG</span>
                      <span><FiShield size={12} aria-hidden="true" /> Max {formatFileSize(ADDRESS_PROOF_MAX_BYTES)}</span>
                      <span><FiShield size={12} aria-hidden="true" /> Private storage</span>
                    </div>

                    {proofFile ? (
                      <div className="kgr-proof__file">
                        <span className="kgr-proof__file-icon" aria-hidden="true">
                          <FiFileText size={22} />
                        </span>
                        <div className="kgr-proof__file-info">
                          <strong>{proofFile.name}</strong>
                          <span>{formatFileSize(proofFile.size)} · Ready for secure upload</span>
                        </div>
                        <div className="kgr-proof__file-actions">
                          <button
                            type="button"
                            onClick={() => proofInputRef.current?.click()}
                          >
                            <FiRefreshCw size={12} aria-hidden="true" /> Replace
                          </button>
                          <button
                            type="button"
                            className="is-danger"
                            onClick={removeProof}
                          >
                            <FiTrash2 size={12} aria-hidden="true" /> Remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label
                        className="kgr-proof__drop"
                        htmlFor="kgr-address-proof"
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={handleProofDrop}
                      >
                        <FiUploadCloud size={27} aria-hidden="true" />
                        <strong>Choose a file or drag it here</strong>
                        <span>PDF, JPG, JPEG or PNG · maximum {formatFileSize(ADDRESS_PROOF_MAX_BYTES)}</span>
                      </label>
                    )}

                    <input
                      ref={proofInputRef}
                      id="kgr-address-proof"
                      name="addressProof"
                      type="file"
                      accept={ADDRESS_PROOF_ACCEPT}
                      onChange={handleProofChange}
                      className="kgr-proof__input"
                      aria-labelledby="kgr-proof-label"
                      aria-describedby={
                        errors.addressProof ? 'kgr-address-proof-error' : undefined
                      }
                    />

                    {errors.addressProof && (
                      <p className="kgr-field__error" id="kgr-address-proof-error">
                        {errors.addressProof}
                      </p>
                    )}

                    {uploadError && (
                      <p className="kgr-field__error" role="alert">{uploadError}</p>
                    )}

                    {!storageConfigured && (
                      <p className="kgr-proof__config" role="alert">
                        <FiShield size={13} aria-hidden="true" />
                        Secure document storage is not configured for this website. Registration
                        cannot be submitted until the secure upload service is connected.
                      </p>
                    )}

                    <p className="kgr-proof__privacy">
                      <FiShield size={12} aria-hidden="true" />
                      Uploaded to private storage and visible only to authorised administrators.
                      The document is never included in the WhatsApp message.
                    </p>
                  </div>

                  <label className={`kgr-check${errors.terms ? ' has-error' : ''}`} htmlFor="kgr-terms">
                    <input
                      id="kgr-terms"
                      name="terms"
                      type="checkbox"
                      checked={form.terms}
                      onChange={updateField('terms')}
                      aria-invalid={Boolean(errors.terms)}
                      aria-describedby={errors.terms ? 'kgr-terms-error' : undefined}
                    />
                    <span className="kgr-check__box" aria-hidden="true"><FiCheck size={13} /></span>
                    <span className="kgr-check__text font-serif">
                      I have read and understood the course details and terms and conditions.
                    </span>
                  </label>
                  {errors.terms && <p className="kgr-field__error kgr-field__error--terms" id="kgr-terms-error">{errors.terms}</p>}

                  <button type="submit" className="kgr-submit" disabled={submitting}>
                    <FaWhatsapp size={18} aria-hidden="true" />
                    {submitting ? 'Uploading securely…' : 'Submit Registration Through WhatsApp'}
                  </button>

                  <p className="kgr-form__disclaimer font-serif">
                    This form does not send a WhatsApp message by itself. Your address proof is
                    uploaded securely first, then WhatsApp opens with your registration details
                    pre-filled; you must press <strong>Send</strong> in WhatsApp to deliver your
                    enquiry. Registration and payment are subject to confirmation by SMTP.
                  </p>
                </form>
              </ScrollReveal>
            </div>
          </div>
        </section>
      </main>

      <FooterSection />
    </div>
  );
}
