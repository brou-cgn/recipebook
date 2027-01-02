import React, { createRef, act, useState } from 'react';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import Header from './Header';
import HinweisAnzeige from './HinweisAnzeige';
import SeitenEinfuehrung from './einfuehrung/SeitenEinfuehrung';
import { schritteFuer } from './einfuehrung/seiten';
import { schliesseHinweis } from '../utils/hinweis';
import { SpracheProvider } from '../contexts/SpracheContext';

// Mock the custom lists utility
// Slogan und Übersetzungen über Variablen statt jest.fn: resetMocks setzt vor jedem Test zurück.
let mockSlogan = 'Test Slogan';
let mockSloganUebersetzungen = null;
jest.mock('../utils/customLists', () => ({
  DEFAULT_SLOGAN: 'Unsere besten Momente',
  getSettings: () => Promise.resolve({ headerSlogan: mockSlogan, sloganUebersetzungen: mockSloganUebersetzungen, faviconText: 'brouBook' }),
  getSettingsImages: () => Promise.resolve({ faviconImage: null, appLogoImage: null, appLogoImageUrl: null }),
}));

// Mock faqFirestore with a controllable subscribeToFaqs
jest.mock('../utils/faqFirestore', () => ({
  subscribeToFaqs: jest.fn((cb) => {
    cb([]);
    return () => {};
  })
}));

const { subscribeToFaqs: mockSubscribeToFaqs } = jest.requireMock('../utils/faqFirestore');

const mockCurrentUser = {
  id: '1',
  vorname: 'Test',
  nachname: 'User',
  email: 'test@example.com'
};

describe('Header - Hamburger Menu Visibility', () => {
  test('hamburger menu should be visible in recipes view', () => {
    render(
      <Header
        currentView="recipes"
        currentUser={mockCurrentUser}
        onViewChange={() => {}}
        onLogout={() => {}}
      />
    );
    
    // The hamburger menu button should be present
    const hamburgerBtn = screen.getByLabelText('Menü öffnen');
    expect(hamburgerBtn).toBeInTheDocument();
  });

  test('hamburger menu should be visible in menus view', () => {
    render(
      <Header
        currentView="menus"
        currentUser={mockCurrentUser}
        onViewChange={() => {}}
        onLogout={() => {}}
      />
    );
    
    // The hamburger menu button should be present even in menus view
    const hamburgerBtn = screen.getByLabelText('Menü öffnen');
    expect(hamburgerBtn).toBeInTheDocument();
  });

  test('search should only be visible in recipes view', () => {
    const { rerender } = render(
      <Header
        currentView="recipes"
        currentUser={mockCurrentUser}
        onViewChange={() => {}}
        onLogout={() => {}}
      />
    );
    
    // Search should be visible in recipes view
    expect(screen.getByLabelText('Suche')).toBeInTheDocument();
    
    // Re-render with menus view
    rerender(
      <Header
        currentView="menus"
        currentUser={mockCurrentUser}
        onViewChange={() => {}}
        onLogout={() => {}}
      />
    );
    
    // Search should NOT be visible in menus view
    expect(screen.queryByLabelText('Suche')).not.toBeInTheDocument();
  });

  test('hamburger menu should not be visible when user is not logged in', () => {
    render(
      <Header
        currentView="recipes"
        currentUser={null}
        onViewChange={() => {}}
        onLogout={() => {}}
      />
    );
    
    // The hamburger menu button should not be present without a user
    expect(screen.queryByLabelText('Menü öffnen')).not.toBeInTheDocument();
  });

  test('version should be displayed in hamburger menu', () => {
    // Set up the environment variable for version
    const originalVersion = process.env.REACT_APP_VERSION;
    process.env.REACT_APP_VERSION = '0.1.1';

    render(
      <Header
        currentView="recipes"
        currentUser={mockCurrentUser}
        onViewChange={() => {}}
        onLogout={() => {}}
      />
    );
    
    // Open the hamburger menu
    const hamburgerBtn = screen.getByLabelText('Menü öffnen');
    fireEvent.click(hamburgerBtn);
    
    // Check if version is displayed
    expect(screen.getByText(/v0\.1\.1/)).toBeInTheDocument();

    // Restore original environment variable
    process.env.REACT_APP_VERSION = originalVersion;
  });

  test('navigation items are ordered as Kochbuch, Festtafel, Events, Kochatelier, Chefkoch & mehr', () => {
    render(
      <Header
        currentView="recipes"
        currentUser={mockCurrentUser}
        onViewChange={() => {}}
        onLogout={() => {}}
        interactiveLists={[{ id: 'list-1' }]}
      />
    );

    fireEvent.click(screen.getByLabelText('Menü öffnen'));

    const navigationSection = screen.getByText('Navigation').closest('.menu-section');
    expect(navigationSection).not.toBeNull();

    const menuItems = within(navigationSection)
      .getAllByRole('button')
      .map((button) => button.textContent?.trim());

    const kochbuchIndex = menuItems.indexOf('Kochbuch');
    const festtafelIndex = menuItems.indexOf('Festtafel');
    const eventsIndex = menuItems.indexOf('Events');
    const kochatelierIndex = menuItems.indexOf('Kochatelier');
    const chefkochIndex = menuItems.indexOf('Chefkoch & mehr');

    expect(kochbuchIndex).not.toBe(-1);
    expect(festtafelIndex).not.toBe(-1);
    expect(eventsIndex).not.toBe(-1);
    expect(kochatelierIndex).not.toBe(-1);
    expect(chefkochIndex).not.toBe(-1);
    expect(kochbuchIndex).toBeLessThan(festtafelIndex);
    expect(festtafelIndex).toBeLessThan(eventsIndex);
    expect(eventsIndex).toBeLessThan(kochatelierIndex);
    expect(kochatelierIndex).toBeLessThan(chefkochIndex);
  });

  test('shows "Küche" as first navigation item when startseite is enabled', () => {
    render(
      <Header
        currentView="startseite"
        currentUser={mockCurrentUser}
        onViewChange={() => {}}
        onLogout={() => {}}
        interactiveLists={[{ id: 'list-1' }]}
        startseiteEnabled
      />
    );

    fireEvent.click(screen.getByLabelText('Menü öffnen'));

    const navigationSection = screen.getByText('Navigation').closest('.menu-section');
    expect(navigationSection).not.toBeNull();

    const menuItems = within(navigationSection)
      .getAllByRole('button')
      .map((button) => button.textContent?.trim());

    expect(menuItems[0]).toBe('Küche');
    expect(menuItems[1]).toBe('Kochbuch');
  });

  test('clicking "Küche" triggers onViewChange with startseite', () => {
    const onViewChange = jest.fn();

    render(
      <Header
        currentView="recipes"
        currentUser={mockCurrentUser}
        onViewChange={onViewChange}
        onLogout={() => {}}
        startseiteEnabled
      />
    );

    fireEvent.click(screen.getByLabelText('Menü öffnen'));
    fireEvent.click(screen.getByRole('button', { name: 'Küche' }));

    expect(onViewChange).toHaveBeenCalledWith('startseite');
  });

  test.each(['recipes', 'menus', 'kueche'])(
    'clicking the header logo area navigates to startseite from %s view',
    (currentView) => {
      const onViewChange = jest.fn();

      render(
        <Header
          currentView={currentView}
          currentUser={mockCurrentUser}
          onViewChange={onViewChange}
          onLogout={() => {}}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: 'Zur Startseite' }));

      expect(onViewChange).toHaveBeenCalledWith('startseite');
    }
  );

  test('pressing Enter in the search input blurs it (dismisses keyboard)', () => {
    render(
      <Header
        currentView="recipes"
        currentUser={mockCurrentUser}
        onViewChange={() => {}}
        onLogout={() => {}}
        onSearchChange={() => {}}
      />
    );

    // Open search
    const searchBtn = screen.getByLabelText('Suche');
    fireEvent.click(searchBtn);

    const searchInput = screen.getByPlaceholderText('Rezepte durchsuchen...');
    searchInput.focus();
    expect(document.activeElement).toBe(searchInput);

    fireEvent.keyDown(searchInput, { key: 'Enter', code: 'Enter' });

    expect(document.activeElement).not.toBe(searchInput);
  });
});

describe('Header - FAQ Kochschule Modal', () => {
  test.each([
    ['admin', true],
    ['moderator', false],
    ['read', false],
    [undefined, false],
  ])('Einträge „nur für Administratoren“ sieht die Rolle %s: %s', (role, sichtbar) => {
    mockSubscribeToFaqs.mockImplementationOnce((cb) => {
      cb([
        { id: 'faq-1', level: 1, title: 'Für alle', description: 'Antwort 1' },
        { id: 'faq-2', level: 1, title: 'Nur für die Verwaltung', description: 'Antwort 2', adminOnly: true },
      ]);
      return () => {};
    });
    render(<Header currentView="recipes" currentUser={{ ...mockCurrentUser, role }} onViewChange={() => {}} onLogout={() => {}} />);
    fireEvent.click(screen.getByLabelText('Menü öffnen'));
    fireEvent.click(screen.getByText('Kochschule'));

    expect(screen.getByText('Für alle')).toBeInTheDocument();
    expect(Boolean(screen.queryByText('Nur für die Verwaltung'))).toBe(sichtbar);
  });

  test('level-0 FAQ description is shown in the Kochschule modal', () => {
    mockSubscribeToFaqs.mockImplementationOnce((cb) => {
      cb([
        { id: 'faq-0', level: 0, title: 'Abschnitt Kochbuch', description: 'Beschreibung der Ebene 0' },
        { id: 'faq-1', level: 1, title: 'Frage 1', description: 'Antwort 1' }
      ]);
      return () => {};
    });

    render(
      <Header
        currentView="recipes"
        currentUser={mockCurrentUser}
        onViewChange={() => {}}
        onLogout={() => {}}
      />
    );

    // Open the hamburger menu
    fireEvent.click(screen.getByLabelText('Menü öffnen'));

    // Open the Kochschule modal
    fireEvent.click(screen.getByText('Kochschule'));

    // The level-0 description should be visible
    expect(screen.getByText('Beschreibung der Ebene 0')).toBeInTheDocument();
  });

  test('level-0 FAQ without description renders without error', () => {
    mockSubscribeToFaqs.mockImplementationOnce((cb) => {
      cb([{ id: 'faq-0', level: 0, title: 'Abschnitt ohne Beschreibung' }]);
      return () => {};
    });

    render(
      <Header
        currentView="recipes"
        currentUser={mockCurrentUser}
        onViewChange={() => {}}
        onLogout={() => {}}
      />
    );

    fireEvent.click(screen.getByLabelText('Menü öffnen'));
    fireEvent.click(screen.getByText('Kochschule'));

    expect(screen.getByText('Abschnitt ohne Beschreibung')).toBeInTheDocument();
  });
});

// Mehrsprachigkeit PR 6w: Bis 30.12.2026 blieb die Kochschule in jeder Sprache deutsch.
describe('Header - Kochschule in anderer Sprache', () => {
  const eintraege = [
    {
      id: 'faq-0', level: 0, title: 'Ran an die Töpfe!', description: 'Jetzt wird es ernst.',
      textUebersetzung: {
        quelle: { name: 'Ran an die Töpfe!', description: 'Jetzt wird es ernst.' },
        en: { name: 'Let’s get cooking!', description: 'Now it’s getting serious.' },
      },
    },
    {
      id: 'faq-1', level: 1, title: 'Rezept bewerten', description: 'Tippe auf **„Bewerten“**.\n',
      textUebersetzung: {
        quelle: { name: 'Rezept bewerten', description: 'Tippe auf **„Bewerten“**.' },
        en: { name: 'Rate a recipe', description: 'Tap **“Rate”**.' },
      },
    },
    { id: 'faq-2', level: 1, title: 'Noch ohne Übersetzung', description: 'Antwort 2' },
  ];
  const oeffne = (sprache, inhalteUebersetzen) => {
    mockSubscribeToFaqs.mockImplementationOnce((cb) => {
      cb(eintraege);
      return () => {};
    });
    render(
      <SpracheProvider profilSprache={sprache} speicher={null} inhalteUebersetzen={inhalteUebersetzen}>
        <Header currentView="recipes" currentUser={mockCurrentUser} onViewChange={() => {}} onLogout={() => {}} />
      </SpracheProvider>
    );
    fireEvent.click(screen.getByLabelText(sprache === 'en' ? 'Open menu' : 'Menü öffnen'));
    fireEvent.click(screen.getByText(sprache === 'en' ? 'Cooking school' : 'Kochschule'));
    return screen.getByRole('dialog');
  };

  test('Englisch: Überschriften und Texte übersetzt, Fettes bleibt fett, ohne Übersetzung das Original', () => {
    const fenster = oeffne('en', true);
    expect(fenster).toHaveTextContent('Let’s get cooking!');
    expect(fenster).toHaveTextContent('Now it’s getting serious.');
    expect(fenster).toHaveTextContent('Noch ohne Übersetzung');
    expect(fenster).not.toHaveTextContent('Töpfe');
    fireEvent.click(within(fenster).getByRole('button', { name: /Rate a recipe/ }));
    expect(within(fenster).getByText('“Rate”').tagName).toBe('STRONG');
    expect(fenster).not.toHaveTextContent('Tippe');
  });

  test.each([['de', true], ['en', false]])('Sprache %s, Übersetzungen %s: das Original', (sprache, inhalteUebersetzen) => {
    const fenster = oeffne(sprache, inhalteUebersetzen);
    expect(fenster).toHaveTextContent('Ran an die Töpfe!');
    expect(fenster).toHaveTextContent('Rezept bewerten');
  });
});

describe('Header - openSearch imperative handle', () => {
  test('openSearch() via ref opens the search input', () => {
    const ref = createRef();
    render(
      <Header
        ref={ref}
        currentView="recipes"
        currentUser={mockCurrentUser}
        onViewChange={() => {}}
        onLogout={() => {}}
        onSearchChange={() => {}}
      />
    );

    // Search input should not be visible initially
    expect(screen.queryByPlaceholderText('Rezepte durchsuchen...')).not.toBeInTheDocument();

    // Call openSearch via ref
    act(() => {
      ref.current.openSearch();
    });

    // Search input should now be visible
    expect(screen.getByPlaceholderText('Rezepte durchsuchen...')).toBeInTheDocument();
  });
});

describe('Header - Erscheinungsbild (themeToggle) permission', () => {
  test('Erscheinungsbild section is not shown in the hamburger menu', () => {
    render(
      <Header
        currentView="recipes"
        currentUser={mockCurrentUser}
        onViewChange={() => {}}
        onLogout={() => {}}
      />
    );

    fireEvent.click(screen.getByLabelText('Menü öffnen'));
    expect(screen.queryByText('Erscheinungsbild')).not.toBeInTheDocument();
  });
});

describe('Header - Einstellungen permission', () => {
  test('Einstellungen menu item is shown for admins even without settingsAccess', () => {
    render(
      <Header
        currentView="recipes"
        currentUser={{ ...mockCurrentUser, role: 'admin', settingsAccess: false }}
        onViewChange={() => {}}
        onLogout={() => {}}
        onSettingsClick={() => {}}
      />
    );

    fireEvent.click(screen.getByLabelText('Menü öffnen'));
    expect(screen.getByText('Einstellungen')).toBeInTheDocument();
  });

  test('Einstellungen menu item is shown for users with settingsAccess', () => {
    render(
      <Header
        currentView="recipes"
        currentUser={{ ...mockCurrentUser, settingsAccess: true }}
        onViewChange={() => {}}
        onLogout={() => {}}
        onSettingsClick={() => {}}
      />
    );

    fireEvent.click(screen.getByLabelText('Menü öffnen'));
    expect(screen.getByText('Einstellungen')).toBeInTheDocument();
  });

  test('Einstellungen menu item is hidden without settingsAccess', () => {
    render(
      <Header
        currentView="recipes"
        currentUser={{ ...mockCurrentUser, settingsAccess: false }}
        onViewChange={() => {}}
        onLogout={() => {}}
        onSettingsClick={() => {}}
      />
    );

    fireEvent.click(screen.getByLabelText('Menü öffnen'));
    expect(screen.queryByText('Einstellungen')).not.toBeInTheDocument();
  });
});

describe('Header - Chefkoch user name click', () => {
  test('user name button has aria-label when onChefkochClick is provided', () => {
    render(
      <Header
        currentView="recipes"
        currentUser={mockCurrentUser}
        onViewChange={() => {}}
        onLogout={() => {}}
        onChefkochClick={() => {}}
      />
    );

    fireEvent.click(screen.getByLabelText('Menü öffnen'));
    expect(screen.getByLabelText('Chefkoch-Seite öffnen')).toBeInTheDocument();
  });

  test('clicking user name calls onChefkochClick and closes the menu', () => {
    const onChefkochClick = jest.fn();
    render(
      <Header
        currentView="recipes"
        currentUser={mockCurrentUser}
        onViewChange={() => {}}
        onLogout={() => {}}
        onChefkochClick={onChefkochClick}
      />
    );

    fireEvent.click(screen.getByLabelText('Menü öffnen'));
    fireEvent.click(screen.getByLabelText('Chefkoch-Seite öffnen'));

    expect(onChefkochClick).toHaveBeenCalledTimes(1);
    // Menu should be closed after clicking
    expect(screen.queryByText('Abmelden')).not.toBeInTheDocument();
  });

  test('user name is not interactive when onChefkochClick is not provided', () => {
    render(
      <Header
        currentView="recipes"
        currentUser={mockCurrentUser}
        onViewChange={() => {}}
        onLogout={() => {}}
      />
    );

    fireEvent.click(screen.getByLabelText('Menü öffnen'));
    const userNameBtn = screen.getByRole('button', { name: `${mockCurrentUser.vorname} ${mockCurrentUser.nachname}` });
    expect(userNameBtn).toBeDisabled();
  });
});

jest.mock('../utils/shortcutToken', () => ({
  createShortcutToken: jest.fn(),
}));
const { createShortcutToken: mockCreateShortcutToken } = jest.requireMock('../utils/shortcutToken');

describe('Header - Kurzbefehl installieren', () => {
  const mitglied = { ...mockCurrentUser, role: 'edit' };
  const originalPlatform = window.navigator.platform;
  const originalMaxTouchPoints = window.navigator.maxTouchPoints;

  beforeEach(() => {
    Object.defineProperty(window.navigator, 'platform', { value: 'MacIntel', configurable: true });
    Object.defineProperty(window.navigator, 'maxTouchPoints', { value: 0, configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(window.navigator, 'platform', { value: originalPlatform, configurable: true });
    Object.defineProperty(window.navigator, 'maxTouchPoints', { value: originalMaxTouchPoints, configurable: true });
  });

  const originalLocation = window.location;
  let assignSpy;
  let writeText;
  beforeEach(() => {
    assignSpy = jest.fn();
    delete window.location;
    window.location = { ...originalLocation, assign: assignSpy };
    writeText = jest.fn().mockResolvedValue();
    Object.defineProperty(window.navigator, 'clipboard', { value: { writeText }, configurable: true });
    mockCreateShortcutToken.mockResolvedValue('rbk.uid1.geheim');
  });
  afterEach(() => {
    window.location = originalLocation;
    act(() => schliesseHinweis());
  });

  const klickeInstallieren = (props = {}) => {
    render(
      <>
        <Header
          currentView="recipes"
          currentUser={mitglied}
          onViewChange={() => {}}
          onLogout={() => {}}
          {...props}
        />
        <HinweisAnzeige />
      </>
    );
    fireEvent.click(screen.getByLabelText('Menü öffnen'));
    fireEvent.click(screen.getByText('Kurzbefehl installieren'));
  };

  test('erzeugt einen neuen Schlüssel, kopiert ihn und öffnet den Kurzbefehl', async () => {
    const onProfileUpdated = jest.fn();
    klickeInstallieren({ onProfileUpdated });

    await waitFor(() => expect(assignSpy).toHaveBeenCalledTimes(1));
    expect(mockCreateShortcutToken).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith('rbk.uid1.geheim');
    expect(assignSpy).toHaveBeenCalledWith(
      'https://www.icloud.com/shortcuts/9b53d9e1e35949acbe987d0ddf184956',
    );
    expect(onProfileUpdated).toHaveBeenCalledWith(expect.objectContaining({ shortcutTokenEnabled: true }));
    expect(screen.getByRole('status')).toHaveTextContent('in der Zwischenablage');
    // das Menü schließt sich dabei
    expect(screen.queryByText('Kurzbefehl installieren')).not.toBeInTheDocument();
  });

  test('fragt vorher nach, wenn schon ein Schlüssel aktiv ist', async () => {
    klickeInstallieren({ currentUser: { ...mitglied, shortcutTokenEnabled: true } });

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(mockCreateShortcutToken).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Neuen Schlüssel erzeugen', { selector: 'button' }));
    await waitFor(() => expect(assignSpy).toHaveBeenCalledTimes(1));
    expect(mockCreateShortcutToken).toHaveBeenCalledTimes(1);
  });

  test('Abbrechen der Rückfrage lässt den Schlüssel unberührt', () => {
    klickeInstallieren({ currentUser: { ...mitglied, shortcutTokenEnabled: true } });
    fireEvent.click(screen.getByText('Abbrechen'));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(mockCreateShortcutToken).not.toHaveBeenCalled();
    expect(assignSpy).not.toHaveBeenCalled();
  });

  test('öffnet den Kurzbefehl auch, wenn der Schlüssel nicht erzeugt werden kann', async () => {
    mockCreateShortcutToken.mockRejectedValue(new Error('offline'));
    klickeInstallieren();

    await waitFor(() => expect(assignSpy).toHaveBeenCalledTimes(1));
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('nicht erzeugt werden');
  });

  test('weist darauf hin, wenn die Zwischenablage nicht verfügbar ist', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    klickeInstallieren();

    await waitFor(() => expect(assignSpy).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('status')).toHaveTextContent('nicht kopiert');
  });

  test('zeigt den Eintrag nur auf Apple-Geräten', () => {
    Object.defineProperty(window.navigator, 'platform', { value: 'Win32', configurable: true });
    render(
      <Header
        currentView="recipes"
        currentUser={mitglied}
        onViewChange={() => {}}
        onLogout={() => {}}
      />
    );

    fireEvent.click(screen.getByLabelText('Menü öffnen'));
    expect(screen.queryByText('Kurzbefehl installieren')).not.toBeInTheDocument();
  });

  test('zeigt den Eintrag nur, wer Kurzbefehle nutzen darf (Tech-Check S54)', () => {
    const eintrag = (nutzer) => {
      const { unmount } = render(
        <Header currentView="recipes" currentUser={{ ...mockCurrentUser, ...nutzer }} onViewChange={() => {}} onLogout={() => {}} />
      );
      fireEvent.click(screen.getByLabelText('Menü öffnen'));
      const da = screen.queryByText('Kurzbefehl installieren') !== null;
      unmount();
      return da;
    };
    expect(eintrag({ role: 'guest', isGuest: true })).toBe(false);
    expect(eintrag({ role: 'read' })).toBe(false);
    expect(eintrag({ role: 'read', isShortcutUser: true })).toBe(true);
    expect(eintrag({ role: 'moderator' })).toBe(true);
  });

  describe('die Einführung am Menü (einfuehrung/menue.js, docs/vorhaben/onboarding-videos.md)', () => {
    const eintrag = () => screen.queryByText('Kurzbefehl installieren');
    const kopf = (props = {}) => (
      <Header currentView="recipes" currentUser={mitglied} onViewChange={() => {}} onLogout={() => {}} {...props} />
    );

    test('der Eintrag trägt ihre Stelle, und der Header meldet, ob das Menü offen ist', () => {
      const onMenueOffen = jest.fn();
      render(kopf({ onMenueOffen }));
      expect(onMenueOffen).toHaveBeenLastCalledWith(false);

      fireEvent.click(screen.getByLabelText('Menü öffnen'));
      expect(onMenueOffen).toHaveBeenLastCalledWith(true);
      expect(eintrag()).toHaveAttribute('data-einfuehrung', 'menue-kurzbefehl');
      // Das aufgeklappte Menü selbst: In ihm holt die Einführung den Eintrag ins Bild, und ihr Rahmen endet an seinen Kanten
      expect(eintrag().closest('[data-einfuehrung="menue"]')).toHaveClass('hamburger-dropdown');

      fireEvent.mouseDown(document.body);
      expect(onMenueOffen).toHaveBeenLastCalledWith(false);
    });

    test('ein Tipp in die laufende Einführung lässt das Menü offen, ein Tipp daneben schließt es wie sonst', () => {
      render(
        <>
          {kopf()}
          <div data-einfuehrung-laeuft=""><button type="button">Überspringen</button></div>
          <p>Seite</p>
        </>
      );
      fireEvent.click(screen.getByLabelText('Menü öffnen'));
      fireEvent.mouseDown(screen.getByText('Überspringen'));
      expect(eintrag()).toBeInTheDocument();

      fireEvent.mouseDown(screen.getByText('Seite'));
      expect(eintrag()).not.toBeInTheDocument();
    });

    test('führt am echten Eintrag: Der erste Tipp löst nichts aus, die Tipps in die Fotos lassen das Menü offen, der letzte installiert', async () => {
      const onEnde = jest.fn();
      function Probe() {
        const [offen, setOffen] = useState(false);
        return (
          <>
            {kopf({ onMenueOffen: setOffen })}
            <HinweisAnzeige />
            {offen && <SeitenEinfuehrung schritte={schritteFuer('menue', { currentUser: mitglied })} onEnde={onEnde} />}
          </>
        );
      }
      render(<Probe />);
      fireEvent.click(screen.getByLabelText('Menü öffnen'));
      const karte = await screen.findByRole('dialog', { name: 'Einführung' });
      expect(karte).toHaveTextContent('Schritt 1 von 5');
      expect(karte).toHaveTextContent('Mit „Kurzbefehl installieren“ schickst du Rezepte aus anderen Apps ins Kochbuch.');

      // Schritt 1: Der Tipp beginnt die Vorschau, installiert ist damit nichts
      fireEvent.click(eintrag());
      await waitFor(() => expect(karte).toHaveTextContent('Schritt 2 von 5'));
      expect(mockCreateShortcutToken).not.toHaveBeenCalled();

      // Schritte 2 bis 4: je ein Bildschirmfoto (jsdom lädt keine Bilder, es meldet sich von Hand); der Tipp auf den Knopf darin führt weiter
      const blaettere = async (schritt) => {
        await waitFor(() => expect(karte).toHaveTextContent(`Schritt ${schritt} von 5`));
        fireEvent.load(document.querySelector('.seiten-einfuehrung__foto img'));
        const knopf = await screen.findByRole('button', { name: 'Weiter' });
        // Die Einführung hat die Stelle übernommen
        await waitFor(() => expect(knopf).toHaveAttribute('data-zum-dialog'));
        fireEvent.mouseDown(knopf);
        fireEvent.click(knopf);
      };
      await blaettere(2);
      await blaettere(3);
      await blaettere(4);

      // Schritt 5: Das Menü steht noch offen, und jetzt löst der Tipp aus
      await waitFor(() => expect(karte).toHaveTextContent('Schritt 5 von 5'));
      // Die Einführung hat den Eintrag wieder übernommen, sein Name steht im Satz
      await waitFor(() => expect(eintrag()).toHaveAttribute('data-zum-dialog'));
      await waitFor(() => expect(karte).toHaveTextContent('Jetzt in echt: „Kurzbefehl installieren“ kopiert deinen Schlüssel und öffnet die Seite von eben.'));
      expect(mockCreateShortcutToken).not.toHaveBeenCalled();
      expect(onEnde).not.toHaveBeenCalled();

      fireEvent.click(eintrag());
      expect(onEnde).toHaveBeenCalledWith('fertig');
      await waitFor(() => expect(assignSpy).toHaveBeenCalledTimes(1));
      expect(mockCreateShortcutToken).toHaveBeenCalledTimes(1);
      expect(writeText).toHaveBeenCalledWith('rbk.uid1.geheim');
    });

    test('„Überspringen“ beendet sie und lässt das Menü offen; installiert ist nichts', async () => {
      const onEnde = jest.fn();
      render(
        <>
          {kopf()}
          <HinweisAnzeige />
        </>
      );
      fireEvent.click(screen.getByLabelText('Menü öffnen'));
      render(<SeitenEinfuehrung schritte={schritteFuer('menue', { currentUser: mitglied })} onEnde={onEnde} />);
      await screen.findByRole('dialog', { name: 'Einführung' });

      const ueberspringen = screen.getByRole('button', { name: 'Überspringen' });
      fireEvent.mouseDown(ueberspringen);
      fireEvent.click(ueberspringen);
      expect(onEnde).toHaveBeenCalledWith('uebersprungen');
      expect(eintrag()).toBeInTheDocument();
      expect(mockCreateShortcutToken).not.toHaveBeenCalled();
      expect(assignSpy).not.toHaveBeenCalled();
    });
  });
});

describe('Header – Sprache dieser Sitzung (Vorhaben Mehrsprachigkeit)', () => {
  const mitSprachwahl = { ...mockCurrentUser, sprachwahl: true };
  const zeige = (nutzer, { profilSprache = null } = {}) => render(
    <SpracheProvider profilSprache={profilSprache} speicher={null}>
      <Header currentView="recipes" currentUser={nutzer} onViewChange={() => {}} onLogout={() => {}} />
    </SpracheProvider>
  );

  test('ohne die Berechtigung sprachwahl gibt es keinen Sprach-Chip', () => {
    zeige(mockCurrentUser);
    expect(screen.queryByRole('button', { name: /Sprache wählen/ })).not.toBeInTheDocument();
  });

  test('die Sprachwahl sitzt als Chip im Header, nicht mehr im Menü', () => {
    zeige(mitSprachwahl);
    expect(screen.getByRole('button', { name: 'Sprache wählen (aktuell: Deutsch)' })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Menü öffnen'));
    expect(screen.queryByRole('group', { name: 'Sprache' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Français' })).not.toBeInTheDocument();
  });

  test('übersteuert die Sprache für die Sitzung, der Header spricht sofort die neue Sprache', () => {
    zeige(mitSprachwahl);
    fireEvent.click(screen.getByRole('button', { name: 'Sprache wählen (aktuell: Deutsch)' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Sprache' })).getByRole('button', { name: 'English' }));
    expect(screen.getByRole('button', { name: 'Choose language (current: English)' })).toBeInTheDocument();
    expect(screen.getByLabelText('Open menu')).toBeInTheDocument();
  });

  test('solange die Auswahl offen ist, liegt der Header über FABs und Navigation', () => {
    const { container } = zeige(mitSprachwahl);
    const header = container.querySelector('header.header');
    expect(header).not.toHaveClass('header--menu-open');
    fireEvent.click(screen.getByRole('button', { name: /Sprache wählen/ }));
    expect(header).toHaveClass('header--menu-open');
  });
});

describe('Header – Slogan in der geltenden Sprache (Vorhaben Mehrsprachigkeit)', () => {
  const mitSprachwahl = { ...mockCurrentUser, sprachwahl: true };
  const zeige = ({ profilSprache = null } = {}) => render(
    <SpracheProvider profilSprache={profilSprache} speicher={null}>
      <Header currentView="recipes" currentUser={mitSprachwahl} onViewChange={() => {}} onLogout={() => {}} />
    </SpracheProvider>
  );
  const sloganText = (container) => container.querySelector('.tagline .handschrift-text__vorlesen')?.textContent;

  afterEach(() => {
    mockSlogan = 'Test Slogan';
    mockSloganUebersetzungen = null;
  });

  test('zeigt die gepflegte Übersetzung und setzt den Seitentitel mit', async () => {
    mockSlogan = 'Kochen mit Freunden';
    mockSloganUebersetzungen = { quelle: 'Kochen mit Freunden', en: 'Cooking with friends', fr: 'Cuisiner entre amis' };
    const { container } = zeige({ profilSprache: 'en' });
    await waitFor(() => expect(sloganText(container)).toBe('Cooking with friends'));
    expect(document.title).toBe('brouBook - Cooking with friends');
  });

  test('auf Deutsch das Original', async () => {
    mockSlogan = 'Kochen mit Freunden';
    mockSloganUebersetzungen = { quelle: 'Kochen mit Freunden', en: 'Cooking with friends' };
    const { container } = zeige();
    await waitFor(() => expect(sloganText(container)).toBe('Kochen mit Freunden'));
    expect(document.title).toBe('brouBook - Kochen mit Freunden');
  });

  test('eine veraltete Übersetzung zeigt das Original', async () => {
    mockSlogan = 'Kochen mit der Familie';
    mockSloganUebersetzungen = { quelle: 'Kochen mit Freunden', en: 'Cooking with friends' };
    const { container } = zeige({ profilSprache: 'en' });
    await waitFor(() => expect(sloganText(container)).toBe('Kochen mit der Familie'));
  });

  test('der Standard-Slogan erscheint ohne Pflege übersetzt und wechselt mit der Sprache', async () => {
    mockSlogan = 'Unsere besten Momente';
    const { container } = zeige();
    await waitFor(() => expect(sloganText(container)).toBe('Unsere besten Momente'));
    fireEvent.click(screen.getByRole('button', { name: /Sprache wählen/ }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Sprache' })).getByRole('button', { name: 'Français' }));
    expect(sloganText(container)).toBe('Nos meilleurs moments');
    expect(document.title).toBe('brouBook - Nos meilleurs moments');
  });
});

describe('Header – Gäste in der geltenden Sprache (Vorhaben Mehrsprachigkeit)', () => {
  test('nennt Gäste nicht mit dem gespeicherten „Gast“, sondern in der Sprache', () => {
    render(
      <SpracheProvider profilSprache="en" speicher={null}>
        <Header
          currentView="recipes"
          currentUser={{ id: 'anonym1', vorname: 'Gast', nachname: '', role: 'guest', isGuest: true }}
          onViewChange={() => {}}
          onLogout={() => {}}
        />
      </SpracheProvider>
    );
    fireEvent.click(screen.getByLabelText('Open menu'));
    expect(screen.getByRole('button', { name: 'Guest' })).toBeInTheDocument();
    expect(screen.queryByText('Gast')).not.toBeInTheDocument();
  });
});
