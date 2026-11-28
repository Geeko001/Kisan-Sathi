import { useLang } from '../i18n/Language';

/**
 * Animated Hindi/English switch. `role="switch"`, keyboard + labelled,
 * sliding thumb (transform), respects prefers-reduced-motion.
 */
export function LangToggle() {
  const { lang, toggle, t } = useLang();
  const isEn = lang === 'en';
  return (
    <button
      type="button"
      className={`lang-toggle${isEn ? ' is-en' : ''}`}
      role="switch"
      aria-checked={isEn}
      aria-label={t('app.lang')}
      onClick={toggle}
      title={t('app.lang')}
    >
      <span className="lang-opt lang-opt-hi" aria-hidden="true">
        हिंदी
      </span>
      <span className="lang-opt lang-opt-en" aria-hidden="true">
        Eng
      </span>
      <span className="lang-thumb" aria-hidden="true">
        {isEn ? 'Eng' : 'हिंदी'}
      </span>
    </button>
  );
}
