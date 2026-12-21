import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flaecheLesen, kannMorphen, morphStarten, morphTiming, tabsLesen, uebergangMelden } from './bottomNavMorph';
import './BottomNavigation.css';
import { DEFAULT_BUTTON_ICONS, getButtonIcons, getDarkModePreference, getEffectiveIcon } from '../utils/customLists';
import { isBase64Image } from '../utils/imageUtils';
import { useTexte } from '../contexts/SpracheContext';
import navigationTexte from '../i18n/texte/navigation';

function NavIcon({ children, className }) {
  return (
    <span className={`bottom-navigation__icon${className ? ` ${className}` : ''}`} aria-hidden="true">
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {children}
      </svg>
    </span>
  );
}

function KitchenIcon(props) {
  return (
    <NavIcon {...props}>
      <path d="M4 5H20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M6.5 5V19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M17.5 5V19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M6.5 12H17.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="8.75" y="7.75" width="6.5" height="9.5" rx="1.25" stroke="currentColor" strokeWidth="1.8" />
    </NavIcon>
  );
}

function BookIcon(props) {
  return (
    <NavIcon {...props}>
      <path d="M7 5.5H16.5C17.3284 5.5 18 6.17157 18 7V18.5H8.5C7.67157 18.5 7 17.8284 7 17V5.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M7 7.5H16.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8.5 18.5V7C8.5 6.17157 7.82843 5.5 7 5.5H6.5C5.67157 5.5 5 6.17157 5 7V17C5 17.8284 5.67157 18.5 6.5 18.5H8.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </NavIcon>
  );
}

function TableIcon(props) {
  return (
    <NavIcon {...props}>
      <path d="M12 4.5V8.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M9.5 6.25V8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M14.5 6.25V8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="5" y="9.5" width="14" height="9" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8.5 13H15.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </NavIcon>
  );
}

function AtelierIcon(props) {
  return (
    <NavIcon {...props}>
      <rect x="6" y="5" width="10" height="14" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <rect x="9" y="3" width="10" height="14" rx="2" stroke="currentColor" strokeWidth="1.8" opacity="0.8" />
      <path d="M10 11.75L11.75 13.5L15 9.75" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </NavIcon>
  );
}

function ProfileIcon(props) {
  return (
    <NavIcon {...props}>
      <circle cx="12" cy="8" r="3" stroke="currentColor" strokeWidth="1.8" />
      <path d="M5 18.5C6.05034 15.9462 8.53583 14.25 11.2975 14.25H12.7025C15.4642 14.25 17.9497 15.9462 19 18.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M17.25 6.25C18.2165 6.25 19 7.0335 19 8C19 8.9665 18.2165 9.75 17.25 9.75" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </NavIcon>
  );
}

const ICONS = {
  home: KitchenIcon,
  recipes: BookIcon,
  menus: TableIcon,
  atelier: AtelierIcon,
  chef: ProfileIcon,
};

const NAV_ICON_KEYS = {
  home: 'bottomNavHome',
  recipes: 'bottomNavRecipes',
  menus: 'bottomNavMenus',
  atelier: 'bottomNavAtelier',
  chef: 'bottomNavChef',
};

const NAV_ICON_KEYS_ACTIVE = {
  home: 'bottomNavHomeActive',
  recipes: 'bottomNavRecipesActive',
  menus: 'bottomNavMenusActive',
  atelier: 'bottomNavAtelierActive',
  chef: 'bottomNavChefActive',
};

// Tabs shown in the compact pill/carousel representation instead of the full bar.
export const PILL_TAB_KEYS = ['recipes', 'menus', 'atelier'];

// Auswahl der Icons und Labels, an denen der Übergang misst (Leiste, Pille, Übergangsebene)
const MORPH_ICON = ['.bottom-navigation__icon-wrapper', '.bottom-navigation__icon', '.bottom-navigation-morph__icon'];
const MORPH_LABEL = ['.bottom-navigation__label', '.bottom-navigation-pill__label', '.bottom-navigation-morph__label'];

function resolveTabIcon(tab, isActive, buttonIcons, isDarkMode) {
  const Icon = ICONS[tab.key];
  const iconKey = NAV_ICON_KEYS[tab.key];
  const activeIconKey = NAV_ICON_KEYS_ACTIVE[tab.key];
  const normalIconValue = iconKey ? getEffectiveIcon(buttonIcons, iconKey, isDarkMode) : '';
  const activeIconValue = isActive && activeIconKey
    ? getEffectiveIcon(buttonIcons, activeIconKey, isDarkMode)
    : '';
  return { Icon, iconValue: activeIconValue || normalIconValue };
}

function NavBadge({ count }) {
  if (!count || count < 1) return null;
  return (
    <span className="bottom-navigation__badge">
      {count > 99 ? '99+' : count}
    </span>
  );
}

function TabIcon({ tab, isActive, buttonIcons, isDarkMode, iconClassName, badgeCount }) {
  const { Icon, iconValue } = resolveTabIcon(tab, isActive, buttonIcons, isDarkMode);

  if (isBase64Image(iconValue)) {
    return (
      <span className={`bottom-navigation__icon${iconClassName ? ` ${iconClassName}` : ''}`} aria-hidden="true">
        <img src={iconValue} alt="" className="bottom-navigation__icon-image" draggable="false" />
        <NavBadge count={badgeCount} />
      </span>
    );
  }
  if (iconValue) {
    return (
      <span className={`bottom-navigation__icon bottom-navigation__icon-text${iconClassName ? ` ${iconClassName}` : ''}`} aria-hidden="true">
        {iconValue}
        <NavBadge count={badgeCount} />
      </span>
    );
  }
  return Icon ? (
    <span className="bottom-navigation__icon-wrapper">
      <Icon className={iconClassName} />
      <NavBadge count={badgeCount} />
    </span>
  ) : null;
}

// Bricht den laufenden bzw. am Ende gehaltenen Übergang ab. Nur aufrufen, wenn die Ebene im selben Frame unsichtbar
// wird oder sofort neue Animationen bekommt: Ohne Animationen zeigt eine sichtbare Ebene einen Frame lang ihre
// unanimierte Grundform (das Blitzen am Ende des Übergangs auf dem iPhone).
function morphAbbrechen(runRef) {
  if (!runRef.current) return;
  runRef.current.animations.forEach((animation) => animation.cancel());
  runRef.current = null;
  document.documentElement.removeAttribute('data-bottom-nav-morph');
}

function BottomNavigation({ tabs, activeKey, isVisible, onSelect, badgeCounts }) {
  const t = useTexte(navigationTexte);
  const [buttonIcons, setButtonIcons] = useState({ ...DEFAULT_BUTTON_ICONS });
  const [isDarkMode, setIsDarkMode] = useState(getDarkModePreference);
  // Übergang Leiste <-> Pille: { ziel: 'pill' | 'bar', laeuft } – solange er läuft, zeigt nur die Übergangsebene
  // etwas; danach übernimmt das Ziel ohne Überblendung. null = kein Übergang (oder ohne Animation gewechselt).
  const [morph, setMorph] = useState(null);
  const navRef = useRef(null);
  const pillRef = useRef(null);
  const railRef = useRef(null);
  const morphRef = useRef(null);
  const morphRunRef = useRef(null);
  const wasPillModeRef = useRef(false);
  const prevPillModeRef = useRef(null);

  const isPillMode = PILL_TAB_KEYS.includes(activeKey);

  useEffect(() => {
    let cancelled = false;
    getButtonIcons()
      .then((icons) => {
        if (!cancelled) setButtonIcons(icons);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handler = (e) => setIsDarkMode(e.detail.isDark);
    window.addEventListener('darkModeChange', handler);
    return () => window.removeEventListener('darkModeChange', handler);
  }, []);

  // Layout effect: centering must happen before the first paint, otherwise the
  // freshly mounted pill is briefly shown at scroll position 0 and then jumps.
  // Runs before the morph effect below, so the morph measures the pill at its
  // final scroll position.
  useLayoutEffect(() => {
    const rail = railRef.current;

    const centerOn = (key, behavior) => {
      if (!rail) return;
      const index = tabs.findIndex((tab) => tab.key === key);
      if (index < 0) return;
      const target = rail.children[index];
      if (!target) return;
      const left = target.offsetLeft - (rail.clientWidth - target.offsetWidth) / 2;
      if (typeof rail.scrollTo === 'function') {
        rail.scrollTo({ left: Math.max(0, left), behavior });
      }
    };

    if (!isPillMode) {
      wasPillModeRef.current = false;
      return;
    }

    const justOpened = !wasPillModeRef.current;
    wasPillModeRef.current = true;

    // Opening (or mounting straight into pill mode): the active tab is centered
    // at once, as in the design. The morph carries the tabs there from their
    // places in the bar. Tab changes inside the open pill scroll smoothly.
    centerOn(activeKey, justOpened ? 'auto' : 'smooth');
  }, [activeKey, tabs, isPillMode]);

  // Übergang Leiste <-> Pille (Entwurf „Bottom Bar Animation“): misst Anfang (die bisher sichtbare Form oder die
  // laufende Übergangsebene) und Ende (das Zielelement) und lässt die Ebene dazwischen laufen. Ohne Web Animations,
  // mit „Bewegung reduzieren“, ausgeblendet oder auf dem Desktop (Elemente ohne Größe) wechselt sie direkt.
  useLayoutEffect(() => {
    const prev = prevPillModeRef.current;
    prevPillModeRef.current = isPillMode;
    if (prev === null || prev === isPillMode) return;

    const layer = morphRef.current;
    const nav = navRef.current;
    const pill = pillRef.current;
    const laufend = morphRunRef.current;
    const stopLaufend = () => morphAbbrechen(morphRunRef);

    const ziel = isPillMode ? 'pill' : 'bar';
    const quelle = isPillMode ? nav : pill;
    const zielEl = isPillMode ? pill : nav;
    const layerRect = layer && layer.getBoundingClientRect();
    if (!isVisible || !kannMorphen(layer) || !nav || !pill || !layerRect || !layerRect.width
      || !zielEl.getBoundingClientRect().width) {
      stopLaufend();
      setMorph(null);
      return;
    }

    const keys = tabs.map((tab) => tab.key);
    const auswahl = { icon: MORPH_ICON, label: MORPH_LABEL };
    const leseForm = (element, istLeiste) => ({
      flaeche: flaecheLesen(element, layerRect, { randAussen: istLeiste }),
      tabs: tabsLesen(element, keys, auswahl, layerRect),
    });
    // Unterbrochen: Anfang ist, was die Ebene gerade zeigt
    const von = laufend
      ? {
        flaeche: flaecheLesen(layer.querySelector('.bottom-navigation-morph__surface'), layerRect),
        tabs: tabsLesen(layer, keys, auswahl, layerRect),
      }
      : leseForm(quelle, quelle === nav);
    stopLaufend();
    const nach = leseForm(zielEl, zielEl === nav);

    const animations = morphStarten(layer, { von, nach, timing: morphTiming() });
    const run = { animations };
    morphRunRef.current = run;
    // Seiten mit teurem Laden (Startseite) warten darauf (Tech-Check P33)
    uebergangMelden(animations);
    // Die runden Knöpfe der Pillen-Seiten wachsen mit (BottomNavigation.css)
    if (isPillMode) document.documentElement.setAttribute('data-bottom-nav-morph', 'pill');
    setMorph({ ziel, laeuft: true });

    // Am Ende nur umschalten, nicht abbrechen: finished löst der Browser mitten im Zeichnen eines Frames ein, der
    // Render mit ausgeblendeter Ebene kommt erst danach. Ein Abbruch hier ließe genau einen Frame lang die sichtbare
    // Ebene ohne Animation stehen. So hält fill: 'both' den Endstand, bis die Ebene weg ist (Layout-Effekt unten).
    Promise.all(animations.map((animation) => animation.finished))
      .then(() => {
        if (morphRunRef.current !== run) return;
        setMorph({ ziel, laeuft: false, run });
      })
      .catch(() => {});
  }, [isPillMode, isVisible, tabs]);

  // Übergang beendet: Mit diesem Render ist die Ebene unsichtbar und das Ziel sichtbar; erst jetzt, noch vor dem
  // Malen, die gehaltenen Animationen abbrechen. Nur die eigene Runde: Hat ein Tipp schon eine neue gestartet,
  // läuft diese weiter.
  useLayoutEffect(() => {
    if (morph && !morph.laeuft && morphRunRef.current === morph.run) morphAbbrechen(morphRunRef);
  }, [morph]);

  // Ausgeblendet (Scrollen): ein laufender Übergang endet sofort; beim Wiedereinblenden gilt die normale Blende.
  // Die Ebene ist schon mit dem Render unsichtbar (isVisible in ihrer Klasse), der Abbruch hier also nicht zu sehen.
  useEffect(() => {
    if (isVisible) return;
    morphAbbrechen(morphRunRef);
    setMorph(null);
  }, [isVisible]);

  useEffect(() => () => morphAbbrechen(morphRunRef), []);

  // Während des Übergangs sind beide echten Elemente unsichtbar, das Ziel nimmt aber schon Tipps an. Danach
  // erscheint es ohne Blende ('morphed'), sonst stünde es kurz doppelt bzw. halb durchsichtig da.
  const zustand = (istPille) => {
    if (!isVisible) return 'hidden';
    const istZiel = Boolean(morph) && (morph.ziel === 'pill') === istPille;
    if (morph && morph.laeuft) return istZiel ? 'morph-target' : 'crossfaded';
    if (isPillMode !== istPille) return 'crossfaded';
    return istZiel ? 'morphed' : '';
  };
  const navZustand = zustand(false);
  const pillZustand = zustand(true);
  const navStateClass = navZustand ? ` bottom-navigation--${navZustand}` : '';
  const pillStateClass = pillZustand ? ` bottom-navigation-pill--${pillZustand}` : '';

  return (
    <>
      <nav
        ref={navRef}
        className={`bottom-navigation${navStateClass}`}
        role="navigation"
        aria-label={t('hauptnavigation')}
        data-visible={isVisible ? 'true' : 'false'}
        data-scrollbalken-leiste="unten"
      >
        {tabs.map((tab) => {
          const isActive = tab.key === activeKey;
          const badgeCount = badgeCounts?.[tab.key] || 0;
          return (
            <button
              key={tab.key}
              type="button"
              data-nav-key={tab.key}
              className={`bottom-navigation__tab${isActive ? ' bottom-navigation__tab--active' : ''}`}
              onClick={() => onSelect(tab)}
              aria-label={badgeCount > 0 ? `${tab.label} (${badgeCount})` : tab.label}
              aria-current={isActive ? 'page' : undefined}
            >
              <TabIcon tab={tab} isActive={isActive} buttonIcons={buttonIcons} isDarkMode={isDarkMode} badgeCount={badgeCount} />
              <span className="bottom-navigation__label">{tab.label}</span>
            </button>
          );
        })}
      </nav>
      <div
        ref={pillRef}
        className={`bottom-navigation-pill${pillStateClass}`}
        data-visible={isPillMode && isVisible ? 'true' : 'false'}
        data-scrollbalken-leiste="unten"
      >
        <div
          className="bottom-navigation-pill__rail"
          ref={railRef}
          role="navigation"
          aria-label={t('hauptnavigationKompakt')}
        >
          {tabs.map((tab) => {
            const isActive = tab.key === activeKey;
            const badgeCount = badgeCounts?.[tab.key] || 0;
            return (
              <button
                key={tab.key}
                type="button"
                data-nav-key={tab.key}
                className={`bottom-navigation-pill__item${isActive ? ' bottom-navigation-pill__item--active' : ''}`}
                onClick={() => onSelect(tab)}
                aria-label={badgeCount > 0 ? `${tab.label} (${badgeCount})` : tab.label}
                aria-current={isActive ? 'page' : undefined}
              >
                <TabIcon
                  tab={tab}
                  isActive={isActive}
                  buttonIcons={buttonIcons}
                  isDarkMode={isDarkMode}
                  iconClassName="bottom-navigation-pill__icon"
                  badgeCount={badgeCount}
                />
                <span className="bottom-navigation-pill__label">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      {/* Übergangsebene: nur Anzeige, Lage und Farben setzt bottomNavMorph.js */}
      <div
        ref={morphRef}
        className={`bottom-navigation-morph${isVisible && morph && morph.laeuft ? ' bottom-navigation-morph--active' : ''}`}
        aria-hidden="true"
      >
        <div className="bottom-navigation-morph__surface" />
        <div className="bottom-navigation-morph__clip">
          {tabs.map((tab) => {
            const isActive = tab.key === activeKey;
            return (
              <React.Fragment key={tab.key}>
                <span className="bottom-navigation-morph__icon" data-nav-key={tab.key}>
                  <TabIcon
                    tab={tab}
                    isActive={isActive}
                    buttonIcons={buttonIcons}
                    isDarkMode={isDarkMode}
                    iconClassName="bottom-navigation-pill__icon"
                    badgeCount={badgeCounts?.[tab.key] || 0}
                  />
                </span>
                <span className="bottom-navigation-morph__label" data-nav-key={tab.key}>{tab.label}</span>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </>
  );
}

export default BottomNavigation;
