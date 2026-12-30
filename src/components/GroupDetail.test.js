import React from 'react';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import GroupDetail from './GroupDetail';
import { SpracheProvider } from '../contexts/SpracheContext';
import { sendGroupInvitation } from '../utils/groupFirestore';

// Angefangene Einkaufslisten (docs/vorhaben/vorrat.md): hier ist nie eine gemerkt
jest.mock('../utils/einkaufslistenFirestore', () => ({
  ladeEinkaufsliste: (_uid, _listeId, callback) => callback(null),
  subscribeEinkaufsliste: () => () => {},
  saveEinkaufsliste: () => Promise.resolve(),
  deleteEinkaufsliste: () => Promise.resolve(),
}));

jest.mock('../utils/vorratFirestore', () => ({ subscribeVorrat: () => () => {} }));
jest.mock('./RecipeRating', () => () => <div data-testid="mock-rating" />);
jest.mock('./RecipeImageCarousel', () => () => <div data-testid="mock-carousel" />);

const mockSortSettings = {
  trendingDays: 30,
  trendingMinViews: 1,
  newRecipeDays: 30,
  ratingMinVotes: 1,
};

// Mock customLists utility so it resolves quickly in tests
jest.mock('../utils/customLists', () => ({
  getCommonAdjectives: () => Promise.resolve({ temperature: [], state: [], sizing: [] }),
  getIgnoredTerms: () => Promise.resolve([]),
  getAvailableUnits: () => Promise.resolve(['g', 'kg', 'ml', 'EL', 'TL', 'Stück']),
  getButtonIcons: () => Promise.resolve({
    listSettings: '⚙',
    listSettingsActive: '✎',
    editRecipe: '✎',
    deleteRecipe: '🗑',
    addGroupMember: '👤+',
    filterButton: '⚙',
    filterButtonActive: '🔽'
  }),
  getSortSettings: () => Promise.resolve(mockSortSettings),
  DEFAULT_BUTTON_ICONS: {
    listSettings: '⚙',
    listSettingsActive: '✎',
    editRecipe: '✎',
    deleteRecipe: '🗑',
    addGroupMember: '👤+',
    filterButton: '⚙',
    filterButtonActive: '🔽'
  },
  getEffectiveIcon: (icons, key) => icons[key] ?? '',
  getDarkModePreference: () => false,
  DEFAULT_TRENDING_DAYS: 30,
}));

// Mock groupFirestore so LIST_KIND_OPTIONS is available without Firebase
jest.mock('../utils/groupFirestore', () => ({
  sendGroupInvitation: jest.fn().mockResolvedValue({ success: true }),
  invitationStored: (error) => error?.details?.gespeichert === true,
  PUBLIC_GROUP_NAME: 'Öffentlich',
  LIST_KIND_OPTIONS: [
    { value: 'interactive', label: 'Interaktive Liste' },
    { value: 'classic', label: 'Klassische Sammlung' },
  ],
}));

// Mock imageUtils
jest.mock('../utils/imageUtils', () => ({
  isBase64Image: jest.fn().mockReturnValue(false),
}));

jest.mock('../utils/userFavorites', () => ({
  getUserFavorites: jest.fn().mockResolvedValue([]),
}));

jest.mock('../utils/recipeCallsFirestore', () => ({
  getRecentRecipeViewCounts: () => Promise.resolve(new Map()),
}));

jest.mock('./SortCarousel', () => function MockSortCarousel({ onSortChange, activeSort }) {
  return (
    <div data-testid="sort-carousel" data-active-sort={activeSort}>
      <button type="button" onClick={() => onSortChange('alphabetical')}>Alphabetisch</button>
      <button type="button" onClick={() => onSortChange('rating')}>Nach Bewertung</button>
      <button type="button" onClick={() => onSortChange('newest')}>Neue Rezepte</button>
      <button type="button" onClick={() => onSortChange('trending')}>Im Trend</button>
      <button type="button" onClick={() => onSortChange('index')}>Relevant</button>
    </div>
  );
});

const mockOwner = { id: 'owner1', vorname: 'Anna', nachname: 'Müller' };
const mockMember = { id: 'member1', vorname: 'Ben', nachname: 'Schmidt' };
const mockNonMember = { id: 'nonmember1', vorname: 'Clara', nachname: 'Weber' };
const mockAllUsers = [mockOwner, mockMember, mockNonMember];

const mockPrivateGroup = {
  id: 'grp1',
  type: 'private',
  name: 'Familie',
  description: 'Notizen für die Familienliste',
  ownerId: 'owner1',
  memberIds: ['owner1', 'member1'],
  memberRoles: {},
};

const mockPublicGroup = {
  id: 'pub1',
  type: 'public',
  name: 'Öffentlich',
  ownerId: null,
  memberIds: ['owner1'],
};

const defaultProps = {
  group: mockPrivateGroup,
  allUsers: mockAllUsers,
  currentUser: mockOwner,
  onBack: jest.fn(),
  onUpdateGroup: jest.fn().mockResolvedValue(undefined),
  onRemoveMember: jest.fn().mockResolvedValue(undefined),
  onDeleteGroup: jest.fn().mockResolvedValue(undefined),
};

const mockRecipes = [
  {
    id: 'r1',
    title: 'Kartoffelsuppe',
    portionen: 2,
    ingredients: ['2 Kartoffeln'],
  },
];

/** Helper: open the Einstellungen view via the settings button */
const goToEinstellungen = () => {
  fireEvent.click(screen.getByLabelText('Einstellungen öffnen'));
};

describe('GroupDetail – no tab bar', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('does NOT render a tab bar for a private group', () => {
    const { container } = render(<GroupDetail {...defaultProps} />);
    expect(container.querySelector('.group-detail-tab-bar')).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Rezepte/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Einstellungen/i })).not.toBeInTheDocument();
  });

  it('does NOT render a tab bar for a public group', () => {
    render(<GroupDetail {...defaultProps} group={mockPublicGroup} />);
    expect(screen.queryByRole('tab', { name: /Rezepte/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Einstellungen/i })).not.toBeInTheDocument();
  });

  it('hides the "Rezepte (#)" heading for private groups', () => {
    render(<GroupDetail {...defaultProps} />);
    expect(screen.queryByText(/Rezepte \(/i)).not.toBeInTheDocument();
  });

  it('shows the recipes heading for public groups', () => {
    render(<GroupDetail {...defaultProps} group={mockPublicGroup} />);
    expect(screen.getByText(/Rezepte \(/i)).toBeInTheDocument();
  });

  it('shows settings content after clicking the settings button', () => {
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    expect(screen.getByText('Listeneinstellungen')).toBeInTheDocument();
  });

  it('shows "Typ: Privat" after opening settings', () => {
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    expect(screen.getByText('Privat')).toBeInTheDocument();
  });

  it('shows listKind label after opening settings when set', () => {
    const groupWithKind = { ...mockPrivateGroup, listKind: 'classic' };
    render(<GroupDetail {...defaultProps} group={groupWithKind} />);
    goToEinstellungen();
    expect(screen.getByText('Klassische Sammlung')).toBeInTheDocument();
  });

  it('shows list description in settings when available', () => {
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    expect(screen.getByText('Notizen für die Familienliste')).toBeInTheDocument();
  });

  it('does NOT show the private type badge in the header', () => {
    const { container } = render(<GroupDetail {...defaultProps} />);
    const badges = container.querySelectorAll('.group-type-badge.private');
    expect(badges).toHaveLength(0);
  });

  it('shows the public type badge in the header for public groups', () => {
    const { container } = render(<GroupDetail {...defaultProps} group={mockPublicGroup} />);
    const badge = container.querySelector('.group-type-badge.public');
    expect(badge).toBeInTheDocument();
  });
});

describe('GroupDetail – add member feature', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the "Mitglied hinzufügen" button for the owner of a private group (in Einstellungen tab)', () => {
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    expect(screen.getByRole('button', { name: /Mitglied hinzufügen/i })).toBeInTheDocument();
  });

  it('does NOT show "Mitglied hinzufügen" button for a non-owner member', () => {
    render(<GroupDetail {...defaultProps} currentUser={mockMember} />);
    goToEinstellungen();
    expect(screen.queryByRole('button', { name: /Mitglied hinzufügen/i })).not.toBeInTheDocument();
  });

  it('does NOT show the "Mitglied hinzufügen" button for a public group', () => {
    render(<GroupDetail {...defaultProps} group={mockPublicGroup} />);
    expect(screen.queryByRole('button', { name: /Mitglied hinzufügen/i })).not.toBeInTheDocument();
  });

  it('toggles the add-member panel open and closed', () => {
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    const btn = screen.getByRole('button', { name: /Mitglied hinzufügen/i });

    // Panel not visible initially
    expect(screen.queryByLabelText('Einladung per E-Mail')).not.toBeInTheDocument();

    // Open panel
    fireEvent.click(btn);
    expect(screen.getByLabelText('Einladung per E-Mail')).toBeInTheDocument();

    // Close via "Abbrechen"
    fireEvent.click(screen.getByRole('button', { name: /Abbrechen/i }));
    expect(screen.queryByLabelText('Einladung per E-Mail')).not.toBeInTheDocument();
  });

  it('lists only non-members as selectable users', () => {
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    fireEvent.click(screen.getByRole('button', { name: /Mitglied hinzufügen/i }));

    // Clara Weber is not a member → should appear
    expect(screen.getByText('Clara Weber')).toBeInTheDocument();

    // Anna Müller (owner/currentUser) and Ben Schmidt (already a member) should NOT appear in the list
    const checkboxLabels = screen.getAllByRole('checkbox').map((cb) => cb.closest('label')?.textContent?.trim());
    expect(checkboxLabels.some((t) => t?.includes('Clara Weber'))).toBe(true);
    expect(checkboxLabels.some((t) => t?.includes('Anna'))).toBe(false);
    expect(checkboxLabels.some((t) => t?.includes('Ben'))).toBe(false);
  });

  it('shows validation error when submitting with no selection and no email', () => {
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    fireEvent.click(screen.getByRole('button', { name: /Mitglied hinzufügen/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Hinzufügen$/i }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/mindestens ein Mitglied/i);
  });

  it('shows validation error for an invalid email address', () => {
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    fireEvent.click(screen.getByRole('button', { name: /Mitglied hinzufügen/i }));
    fireEvent.change(screen.getByLabelText('Einladung per E-Mail'), { target: { value: 'not-an-email' } });
    fireEvent.click(screen.getByRole('button', { name: /^Hinzufügen$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/gültige E-Mail/i);
  });

  it('calls onUpdateGroup with new member IDs when an existing user is selected', async () => {
    const onUpdateGroup = jest.fn().mockResolvedValue(undefined);
    render(<GroupDetail {...defaultProps} onUpdateGroup={onUpdateGroup} />);
    goToEinstellungen();
    fireEvent.click(screen.getByRole('button', { name: /Mitglied hinzufügen/i }));

    // Check Clara Weber checkbox
    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);

    fireEvent.click(screen.getByRole('button', { name: /^Hinzufügen$/i }));

    await waitFor(() => {
      expect(onUpdateGroup).toHaveBeenCalledWith('grp1', expect.objectContaining({
        memberIds: expect.arrayContaining(['owner1', 'member1', 'nonmember1']),
      }));
    });
  });

  it('hands an entered email to the Cloud Function and keeps it out of the list document (S16)', async () => {
    const onUpdateGroup = jest.fn().mockResolvedValue(undefined);
    render(<GroupDetail {...defaultProps} onUpdateGroup={onUpdateGroup} />);
    goToEinstellungen();
    fireEvent.click(screen.getByRole('button', { name: /Mitglied hinzufügen/i }));

    fireEvent.change(screen.getByLabelText('Einladung per E-Mail'), { target: { value: 'new@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /^Hinzufügen$/i }));

    await waitFor(() => {
      expect(sendGroupInvitation).toHaveBeenCalledWith('grp1', 'new@example.com');
    });
    expect(onUpdateGroup).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent(/Einladung an new@example.com wurde gespeichert/);
  });

  it.each([
    ['neu', 'freund@example.com hat schon ein Konto und ist jetzt in der Liste.'],
    ['schon', 'freund@example.com ist schon in der Liste.'],
  ])('says so when the address already has an account (%s, P23)', async (mitglied, meldung) => {
    sendGroupInvitation.mockResolvedValueOnce({ success: true, mitglied });
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    fireEvent.click(screen.getByRole('button', { name: /Mitglied hinzufügen/i }));
    fireEvent.change(screen.getByLabelText('Einladung per E-Mail'), { target: { value: 'freund@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /^Hinzufügen$/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(meldung);
    expect(screen.queryByLabelText('Einladung per E-Mail')).not.toBeInTheDocument();
  });

  it('normalizes invited email to lowercase before sending', async () => {
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    fireEvent.click(screen.getByRole('button', { name: /Mitglied hinzufügen/i }));

    fireEvent.change(screen.getByLabelText('Einladung per E-Mail'), { target: { value: 'New@Example.COM' } });
    fireEvent.click(screen.getByRole('button', { name: /^Hinzufügen$/i }));

    await waitFor(() => {
      expect(sendGroupInvitation).toHaveBeenCalledWith('grp1', 'new@example.com');
    });
  });

  it('adds selected members without any invitedEmails field', async () => {
    const onUpdateGroup = jest.fn().mockResolvedValue(undefined);
    render(<GroupDetail {...defaultProps} onUpdateGroup={onUpdateGroup} />);
    goToEinstellungen();
    fireEvent.click(screen.getByRole('button', { name: /Mitglied hinzufügen/i }));

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /^Hinzufügen$/i }));

    await waitFor(() => expect(onUpdateGroup).toHaveBeenCalled());
    expect(Object.keys(onUpdateGroup.mock.calls[0][1])).toEqual(['memberIds']);
    expect(sendGroupInvitation).not.toHaveBeenCalled();
  });

  it('reports a stored invitation whose mail failed', async () => {
    erwarteMeldung('Error sending invitation: Error: smtp');
    sendGroupInvitation.mockRejectedValueOnce(Object.assign(new Error('smtp'), { code: 'functions/internal', details: { gespeichert: true } }));
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    fireEvent.click(screen.getByRole('button', { name: /Mitglied hinzufügen/i }));

    fireEvent.change(screen.getByLabelText('Einladung per E-Mail'), { target: { value: 'new@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /^Hinzufügen$/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/gespeichert, aber die Einladungs-E-Mail konnte nicht versendet werden/);
    });
    expect(screen.queryByLabelText('Einladung per E-Mail')).not.toBeInTheDocument();
  });

  it('keeps the panel open with the server reason when the invitation was not stored', async () => {
    erwarteMeldung('Error sending invitation: Error: Das Tageslimit');
    sendGroupInvitation.mockRejectedValueOnce(Object.assign(
      new Error('Das Tageslimit für Einladungen ist erreicht. Bitte versuche es morgen erneut.'),
      { code: 'functions/resource-exhausted' },
    ));
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    fireEvent.click(screen.getByRole('button', { name: /Mitglied hinzufügen/i }));

    fireEvent.change(screen.getByLabelText('Einladung per E-Mail'), { target: { value: 'new@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /^Hinzufügen$/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Die Einladung wurde nicht gespeichert: Das Tageslimit für Einladungen ist erreicht.');
    });
    expect(screen.getByLabelText('Einladung per E-Mail')).toHaveValue('new@example.com');
  });

  it('shows success message and closes the panel after adding a member', async () => {
    const onUpdateGroup = jest.fn().mockResolvedValue(undefined);
    render(<GroupDetail {...defaultProps} onUpdateGroup={onUpdateGroup} />);
    goToEinstellungen();
    fireEvent.click(screen.getByRole('button', { name: /Mitglied hinzufügen/i }));

    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('button', { name: /^Hinzufügen$/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/erfolgreich hinzugefügt/i);
    });

    // Panel should be closed
    expect(screen.queryByLabelText('Einladung per E-Mail')).not.toBeInTheDocument();
  });

  it('shows error message when onUpdateGroup throws', async () => {
    const onUpdateGroup = jest.fn().mockRejectedValue(new Error('Server error'));
    render(<GroupDetail {...defaultProps} onUpdateGroup={onUpdateGroup} />);
    goToEinstellungen();
    fireEvent.click(screen.getByRole('button', { name: /Mitglied hinzufügen/i }));

    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('button', { name: /^Hinzufügen$/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Fehler beim Hinzufügen/i);
    });
  });
});

describe('GroupDetail – leave group feature', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows "Austreten" button for a non-owner member at their own row', () => {
    render(<GroupDetail {...defaultProps} currentUser={mockMember} />);
    goToEinstellungen();
    expect(screen.getByRole('button', { name: /Liste verlassen/i })).toBeInTheDocument();
  });

  it('does NOT show "Austreten" button for the owner', () => {
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    expect(screen.queryByRole('button', { name: /Liste verlassen/i })).not.toBeInTheDocument();
  });

  it('does NOT show "Austreten" button for a public group', () => {
    render(<GroupDetail {...defaultProps} group={mockPublicGroup} currentUser={{ id: 'owner1', vorname: 'Anna', nachname: 'Müller' }} />);
    expect(screen.queryByRole('button', { name: /Liste verlassen/i })).not.toBeInTheDocument();
  });

  // Verlassen trägt nur sich selbst aus (removeGroupMember), statt die ganze Mitgliederliste zu
  // schreiben: Mehr lassen die Regeln einem Mitglied nicht zu (Tech-Check S31).
  it('trägt beim Verlassen nur das eigene Mitglied aus und kehrt zurück', async () => {
    const onUpdateGroup = jest.fn().mockResolvedValue(undefined);
    const onRemoveMember = jest.fn().mockResolvedValue(undefined);
    const onBack = jest.fn();
    render(<GroupDetail {...defaultProps} currentUser={mockMember} onUpdateGroup={onUpdateGroup} onRemoveMember={onRemoveMember} onBack={onBack} />);
    goToEinstellungen();

    fireEvent.click(screen.getByRole('button', { name: /Liste verlassen/i }));
    const frage = screen.getByRole('alertdialog', { name: 'Liste verlassen' });
    expect(onRemoveMember).not.toHaveBeenCalled();
    fireEvent.click(within(frage).getByRole('button', { name: 'Liste verlassen' }));

    await waitFor(() => expect(onBack).toHaveBeenCalled());
    expect(onRemoveMember).toHaveBeenCalledTimes(1);
    expect(onRemoveMember).toHaveBeenCalledWith('grp1', 'member1');
    expect(onUpdateGroup).not.toHaveBeenCalled();
  });

  it('schreibt nichts, wenn die Rückfrage zum Verlassen abgebrochen wird', async () => {
    const onUpdateGroup = jest.fn();
    const onRemoveMember = jest.fn();
    render(<GroupDetail {...defaultProps} currentUser={mockMember} onUpdateGroup={onUpdateGroup} onRemoveMember={onRemoveMember} />);
    goToEinstellungen();

    fireEvent.click(screen.getByRole('button', { name: /Liste verlassen/i }));
    await act(async () => fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Abbrechen' })));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onUpdateGroup).not.toHaveBeenCalled();
    expect(onRemoveMember).not.toHaveBeenCalled();
  });
});

// Mitglied entfernen ist eine Löschaktion (CLAUDE.md): DeleteRowButton am Desktop, Linksswipe
// mobil, sofort ausgeblendet mit „Rückgängig“; geschrieben wird erst nach dem Undo-Fenster.
describe('GroupDetail – Mitglied entfernen (Löschaktion)', () => {
  const swipeLeft = (el, dx = -80) => {
    fireEvent.touchStart(el, { touches: [{ clientX: 200, clientY: 10 }] });
    fireEvent.touchMove(el, { touches: [{ clientX: 200 + dx, clientY: 10 }] });
    fireEvent.touchEnd(el);
  };
  const memberRow = () => screen.queryByText('Ben Schmidt', { selector: '.group-member-name' });

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('zeigt dem Besitzer den DeleteRowButton statt eines eigenen Entfernen-Knopfs', () => {
    const { container } = render(<GroupDetail {...defaultProps} onRemoveMember={jest.fn()} />);
    goToEinstellungen();
    const button = container.querySelector('.delete-row-button.group-member-delete');
    expect(button).toHaveAttribute('aria-label', 'Ben Schmidt entfernen');
    expect(button).toHaveAttribute('title', 'Ben Schmidt entfernen');
    expect(container.querySelector('.group-remove-btn')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Entfernen$/ })).not.toBeInTheDocument();
  });

  it('bietet für den Besitzer selbst keine Entfernen-Aktion', () => {
    render(<GroupDetail {...defaultProps} onRemoveMember={jest.fn()} />);
    goToEinstellungen();
    expect(screen.queryByRole('button', { name: 'Anna Müller entfernen' })).not.toBeInTheDocument();
  });

  it('bietet Mitgliedern ohne Besitzerrecht keine Entfernen-Aktion', () => {
    render(<GroupDetail {...defaultProps} currentUser={mockMember} onRemoveMember={jest.fn()} />);
    goToEinstellungen();
    expect(screen.queryByRole('button', { name: /entfernen$/ })).not.toBeInTheDocument();
  });

  it('blendet die Zeile sofort aus und entfernt erst nach dem Undo-Fenster', async () => {
    const onRemoveMember = jest.fn().mockResolvedValue(undefined);
    const { container } = render(<GroupDetail {...defaultProps} onRemoveMember={onRemoveMember} />);
    goToEinstellungen();

    fireEvent.click(container.querySelector('.group-member-delete'));

    expect(memberRow()).not.toBeInTheDocument();
    expect(screen.getByText('Mitglieder (1)')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('„Ben Schmidt“ entfernt');
    expect(onRemoveMember).not.toHaveBeenCalled();

    await act(async () => { jest.advanceTimersByTime(6000); });
    expect(onRemoveMember).toHaveBeenCalledWith('grp1', 'member1');
    expect(defaultProps.onUpdateGroup).not.toHaveBeenCalled();
  });

  it('Rückgängig stellt das Mitglied wieder her, ohne zu schreiben', async () => {
    const onRemoveMember = jest.fn().mockResolvedValue(undefined);
    const { container } = render(<GroupDetail {...defaultProps} onRemoveMember={onRemoveMember} />);
    goToEinstellungen();

    fireEvent.click(container.querySelector('.group-member-delete'));
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));

    expect(memberRow()).toBeInTheDocument();
    expect(screen.getByText('Mitglieder (2)')).toBeInTheDocument();
    await act(async () => { jest.advanceTimersByTime(6000); });
    expect(onRemoveMember).not.toHaveBeenCalled();
  });

  it('entfernt sofort, wenn die Ansicht vor Ablauf des Undo-Fensters verlassen wird', async () => {
    const onRemoveMember = jest.fn().mockResolvedValue(undefined);
    const { container, unmount } = render(<GroupDetail {...defaultProps} onRemoveMember={onRemoveMember} />);
    goToEinstellungen();

    fireEvent.click(container.querySelector('.group-member-delete'));
    unmount();
    await act(async () => { await Promise.resolve(); });

    expect(onRemoveMember).toHaveBeenCalledWith('grp1', 'member1');
  });

  it('Mobil: Linksswipe legt die Entfernen-Aktion frei und startet das Undo-Fenster', async () => {
    const onRemoveMember = jest.fn().mockResolvedValue(undefined);
    render(<GroupDetail {...defaultProps} onRemoveMember={onRemoveMember} />);
    goToEinstellungen();

    const content = memberRow().closest('.group-member-row-content');
    swipeLeft(content);
    const action = content.parentElement.querySelector('.swipe-delete-action');
    expect(action).toHaveAttribute('tabindex', '0');
    expect(action).toHaveAttribute('aria-label', 'Ben Schmidt entfernen');
    fireEvent.click(action);

    expect(memberRow()).not.toBeInTheDocument();
    expect(onRemoveMember).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(6000); });
    expect(onRemoveMember).toHaveBeenCalledWith('grp1', 'member1');
  });
});

describe('GroupDetail – shopping list flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('opens the portion selector before showing the shopping list', () => {
    render(<GroupDetail {...defaultProps} recipes={mockRecipes} />);

    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));

    expect(screen.getByText('Portionen für Einkaufsliste')).toBeInTheDocument();
    expect(screen.queryByLabelText('Einkaufsliste')).not.toBeInTheDocument();
  });

  it('applies adjusted portions before generating the shopping list', () => {
    render(<GroupDetail {...defaultProps} recipes={mockRecipes} />);

    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    fireEvent.click(screen.getByLabelText('Portionen verringern'));
    fireEvent.click(screen.getByLabelText('Portionen verringern'));
    fireEvent.click(screen.getByText('Einkaufsliste erstellen'));

    expect(screen.getByLabelText('Einkaufsliste')).toBeInTheDocument();
    expect(screen.getByText('Keine Zutaten vorhanden.')).toBeInTheDocument();
  });

  it('scales ingredients when portions are reduced but remain above zero', () => {
    render(<GroupDetail {...defaultProps} recipes={mockRecipes} />);

    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    fireEvent.click(screen.getByLabelText('Portionen verringern'));
    fireEvent.click(screen.getByText('Einkaufsliste erstellen'));

    expect(screen.getByText('1 Kartoffeln')).toBeInTheDocument();
  });
});

describe('GroupDetail – recipe tile layout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders recipe overview cards instead of the legacy private-list tile wrapper', () => {
    const { container } = render(<GroupDetail {...defaultProps} recipes={mockRecipes} />);

    expect(container.querySelector('.recipe-card')).toBeInTheDocument();
    expect(container.querySelector('.group-recipe-card')).not.toBeInTheDocument();
  });
});

describe('GroupDetail – edit list properties feature', () => {
  const mockPrivateGroupWithKind = {
    ...mockPrivateGroup,
    listKind: 'classic',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows "Liste bearbeiten" button for the owner of a private group (in Einstellungen tab)', () => {
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    expect(screen.getAllByRole('button', { name: /Liste bearbeiten/i })).toHaveLength(2);
  });

  it('does NOT show "Liste bearbeiten" button for a non-owner member', () => {
    render(<GroupDetail {...defaultProps} currentUser={mockMember} />);
    goToEinstellungen();
    expect(screen.queryByRole('button', { name: /Liste bearbeiten/i })).not.toBeInTheDocument();
  });

  // Neue Mitglieder dürfen nur lesen und besitzen trotzdem schon ihre beiden Standardlisten
  it('zeigt dem Besitzer ohne Recht zum Bearbeiten keine Knöpfe, an denen firestore.rules ihn abwiese', () => {
    render(<GroupDetail {...defaultProps} darfVerwalten={false} />);
    goToEinstellungen();
    expect(screen.getByText('Ben Schmidt')).toBeInTheDocument();
    [/Liste bearbeiten/, /Liste löschen/, /Mitglied hinzufügen/, /entfernen$/, /Liste verlassen/].forEach((name) => {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    });
  });

  it('does NOT show "Liste bearbeiten" button for a public group', () => {
    render(<GroupDetail {...defaultProps} group={mockPublicGroup} />);
    expect(screen.queryByRole('button', { name: /Liste bearbeiten/i })).not.toBeInTheDocument();
  });

  it('opens the edit dialog when "Liste bearbeiten" is clicked', () => {
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Liste bearbeiten/i })[0]);
    expect(screen.getByRole('dialog', { name: /Liste bearbeiten/i })).toBeInTheDocument();
  });

  it('pre-populates the edit dialog with the current group name', () => {
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    fireEvent.click(screen.getAllByRole('button', { name: /Liste bearbeiten/i })[0]);
    expect(screen.getByLabelText('Listenname *')).toHaveValue('Familie');
  });

  it('closes the edit dialog when Abbrechen is clicked', () => {
    render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    fireEvent.click(screen.getAllByRole('button', { name: /Liste bearbeiten/i })[0]);
    expect(screen.getByRole('dialog', { name: /Liste bearbeiten/i })).toBeInTheDocument();

    fireEvent.click(screen.getByText('Abbrechen'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('calls onEditGroupProperties with updated data when saved', async () => {
    const onEditGroupProperties = jest.fn().mockResolvedValue(undefined);
    render(<GroupDetail {...defaultProps} group={mockPrivateGroupWithKind} onEditGroupProperties={onEditGroupProperties} />);
    goToEinstellungen();

    fireEvent.click(screen.getAllByRole('button', { name: /Liste bearbeiten/i })[0]);
    fireEvent.change(screen.getByLabelText('Listenname *'), { target: { value: 'Neue Familie' } });
    fireEvent.click(screen.getByText('Speichern'));

    await waitFor(() => {
      expect(onEditGroupProperties).toHaveBeenCalledWith('grp1', expect.objectContaining({
        name: 'Neue Familie',
        listKind: 'classic',
      }));
    });
  });

  it('calls onEditGroupProperties with updated description when changed', async () => {
    const onEditGroupProperties = jest.fn().mockResolvedValue(undefined);
    render(<GroupDetail {...defaultProps} group={mockPrivateGroupWithKind} onEditGroupProperties={onEditGroupProperties} />);
    goToEinstellungen();

    fireEvent.click(screen.getAllByRole('button', { name: /Liste bearbeiten/i })[0]);
    fireEvent.change(screen.getByLabelText('Beschreibung (optional)'), { target: { value: 'Neue Beschreibung' } });
    fireEvent.click(screen.getByText('Speichern'));

    await waitFor(() => {
      expect(onEditGroupProperties).toHaveBeenCalledWith('grp1', expect.objectContaining({
        description: 'Neue Beschreibung',
      }));
    });
  });

  it('closes the edit dialog after successful save', async () => {
    const onEditGroupProperties = jest.fn().mockResolvedValue(undefined);
    render(<GroupDetail {...defaultProps} group={mockPrivateGroupWithKind} onEditGroupProperties={onEditGroupProperties} />);
    goToEinstellungen();

    fireEvent.click(screen.getAllByRole('button', { name: /Liste bearbeiten/i })[0]);
    fireEvent.click(screen.getByText('Speichern'));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('renders the mobile edit FAB with the edit icon (in Einstellungen tab)', () => {
    const { container } = render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    const editFabButton = container.querySelector('.group-edit-fab-button');
    expect(editFabButton).toBeInTheDocument();
    expect(editFabButton).toHaveTextContent('✎');
  });

  it('renders the delete FAB with recipe delete FAB class and icon for private owner (in Einstellungen tab)', () => {
    const { container } = render(<GroupDetail {...defaultProps} />);
    goToEinstellungen();
    const deleteFabButton = container.querySelector('.delete-fab-button');
    expect(deleteFabButton).toBeInTheDocument();
    expect(deleteFabButton).toHaveClass('at-publish-position');
    expect(deleteFabButton).toHaveTextContent('🗑');
    expect(deleteFabButton).toHaveAttribute('aria-label', 'Liste löschen');
  });

  it('does NOT render edit/delete FABs when settings view is closed (default recipes view)', () => {
    const { container } = render(<GroupDetail {...defaultProps} />);
    // Default view is recipes
    expect(container.querySelector('.group-edit-fab-button')).not.toBeInTheDocument();
    expect(container.querySelector('.delete-fab-button')).not.toBeInTheDocument();
  });
});

describe('GroupDetail – FAB visibility when modals are open', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('hides the edit and delete FABs when the portion selector is open', () => {
    const { container } = render(<GroupDetail {...defaultProps} recipes={mockRecipes} />);
    goToEinstellungen();

    expect(container.querySelector('.group-edit-fab-button')).toBeInTheDocument();
    expect(container.querySelector('.delete-fab-button')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));

    expect(screen.getByText('Portionen für Einkaufsliste')).toBeInTheDocument();
    expect(container.querySelector('.group-edit-fab-button')).not.toBeInTheDocument();
    expect(container.querySelector('.delete-fab-button')).not.toBeInTheDocument();
  });

  it('hides the edit and delete FABs when the shopping list modal is open', () => {
    const { container } = render(<GroupDetail {...defaultProps} recipes={mockRecipes} />);
    goToEinstellungen();

    expect(container.querySelector('.group-edit-fab-button')).toBeInTheDocument();
    expect(container.querySelector('.delete-fab-button')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    fireEvent.click(screen.getByText('Einkaufsliste erstellen'));

    expect(screen.getByLabelText('Einkaufsliste')).toBeInTheDocument();
    expect(container.querySelector('.group-edit-fab-button')).not.toBeInTheDocument();
    expect(container.querySelector('.delete-fab-button')).not.toBeInTheDocument();
  });

  it('shows the FABs again after the portion selector is closed', async () => {
    const { container } = render(<GroupDetail {...defaultProps} recipes={mockRecipes} />);
    goToEinstellungen();

    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    expect(container.querySelector('.group-edit-fab-button')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Portionsauswahl schließen'));

    // Das Overlay blendet aus (useFadeOutClose), bevor es verschwindet
    await waitFor(() => expect(container.querySelector('.group-edit-fab-button')).toBeInTheDocument());
    expect(container.querySelector('.delete-fab-button')).toBeInTheDocument();
  });

  it('hides the add-recipe FAB when the portion selector is open', () => {
    render(<GroupDetail {...defaultProps} recipes={mockRecipes} onAddRecipe={jest.fn()} />);
    // Default tab is Rezepte, so add-recipe FAB is visible
    expect(screen.getByLabelText('Privates Rezept hinzufügen')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));

    expect(screen.getByText('Portionen für Einkaufsliste')).toBeInTheDocument();
    expect(screen.queryByLabelText('Privates Rezept hinzufügen')).not.toBeInTheDocument();
  });

  it('hides the add-recipe FAB when the shopping list modal is open', () => {
    render(<GroupDetail {...defaultProps} recipes={mockRecipes} onAddRecipe={jest.fn()} />);

    expect(screen.getByLabelText('Privates Rezept hinzufügen')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    fireEvent.click(screen.getByText('Einkaufsliste erstellen'));

    expect(screen.getByLabelText('Einkaufsliste')).toBeInTheDocument();
    expect(screen.queryByLabelText('Privates Rezept hinzufügen')).not.toBeInTheDocument();
  });

  it('shows the add-recipe FAB again after the portion selector is closed', async () => {
    render(<GroupDetail {...defaultProps} recipes={mockRecipes} onAddRecipe={jest.fn()} />);

    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    expect(screen.queryByLabelText('Privates Rezept hinzufügen')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Portionsauswahl schließen'));

    await waitFor(() => expect(screen.getByLabelText('Privates Rezept hinzufügen')).toBeInTheDocument());
  });

  it('does NOT show the add-recipe FAB when settings view is open', () => {
    render(<GroupDetail {...defaultProps} recipes={mockRecipes} onAddRecipe={jest.fn()} />);
    goToEinstellungen();
    expect(screen.queryByLabelText('Privates Rezept hinzufügen')).not.toBeInTheDocument();
  });
});

describe('GroupDetail – Rezeptkarten', () => {
  const alleListen = [mockPrivateGroup, { id: 'fuerDichEntdeckt_owner1', type: 'private', name: 'Für dich entdeckt', ownerId: 'owner1' }];
  const angebotene = () => screen.queryAllByRole('option').map((option) => option.textContent);

  it('bieten nur die Listen an, in die jemand Rezepte legen darf, nicht alle eigenen (Tech-Check P55)', () => {
    render(<GroupDetail {...defaultProps} recipes={mockRecipes} privateLists={alleListen} assignableLists={[mockPrivateGroup]} />);
    expect(angebotene()).toEqual(['Zu Liste hinzufügen…', 'Familie']);
  });

  it('bieten nichts an, wenn die Rolle keine Liste ändern darf', () => {
    render(<GroupDetail {...defaultProps} currentUser={mockMember} recipes={mockRecipes} privateLists={alleListen} assignableLists={[]} />);
    expect(screen.getByText('Kartoffelsuppe')).toBeInTheDocument();
    expect(screen.queryByLabelText('Zu Liste hinzufügen')).not.toBeInTheDocument();
  });

  it('sortieren nach Relevanz mit den Kochdaten, die die App durchreicht (Tech-Check P32)', async () => {
    const rezepte = [{ id: 'r1', title: 'Apfelkuchen' }, { id: 'r2', title: 'Brot' }];
    const reihenfolge = () => screen.getAllByRole('heading', { level: 3 }).map((titel) => titel.textContent);
    render(
      <GroupDetail
        {...defaultProps}
        currentUser={{ ...mockOwner, sortCarousel: true }}
        recipes={rezepte}
        cookDatesMap={new Map([['r1', Date.now() - 24 * 60 * 60 * 1000]])}
      />
    );
    expect(reihenfolge()).toEqual(['Apfelkuchen', 'Brot']);
    fireEvent.click(screen.getByRole('button', { name: 'Relevant' }));
    await waitFor(() => expect(reihenfolge()).toEqual(['Brot', 'Apfelkuchen']));
  });
});

describe('GroupDetail – settings button', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the settings button for a private group', () => {
    render(<GroupDetail {...defaultProps} />);
    expect(screen.getByLabelText('Einstellungen öffnen')).toBeInTheDocument();
  });

  it('does NOT render the settings button for a public group', () => {
    render(<GroupDetail {...defaultProps} group={mockPublicGroup} />);
    expect(screen.queryByLabelText('Einstellungen öffnen')).not.toBeInTheDocument();
  });

  it('clicking the settings button shows the settings view', () => {
    render(<GroupDetail {...defaultProps} />);
    // Recipes section visible by default (without redundant heading)
    expect(screen.queryByText(/Rezepte \(/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Listeneinstellungen')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Einstellungen öffnen'));

    expect(screen.getByText('Listeneinstellungen')).toBeInTheDocument();
  });

  it('clicking the settings button again (toggle) hides the settings view', () => {
    render(<GroupDetail {...defaultProps} />);

    fireEvent.click(screen.getByLabelText('Einstellungen öffnen'));
    expect(screen.getByText('Listeneinstellungen')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Einstellungen öffnen'));
    expect(screen.queryByText('Listeneinstellungen')).not.toBeInTheDocument();
    expect(screen.queryByText(/Rezepte \(/i)).not.toBeInTheDocument();
  });

  it('shows the edit and delete FABs after clicking the settings button (for owner)', () => {
    const { container } = render(<GroupDetail {...defaultProps} />);
    // FABs not visible on Rezepte tab
    expect(container.querySelector('.group-edit-fab-button')).not.toBeInTheDocument();
    expect(container.querySelector('.delete-fab-button')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Einstellungen öffnen'));

    expect(container.querySelector('.group-edit-fab-button')).toBeInTheDocument();
    expect(container.querySelector('.delete-fab-button')).toBeInTheDocument();
  });

  it('uses a different settings icon while settings view is open and resets on close', () => {
    render(<GroupDetail {...defaultProps} />);
    const settingsButton = screen.getByLabelText('Einstellungen öffnen');

    expect(settingsButton).toHaveTextContent('⚙');

    fireEvent.click(settingsButton);
    expect(settingsButton).toHaveTextContent('✎');

    fireEvent.click(settingsButton);
    expect(settingsButton).toHaveTextContent('⚙');
  });
});

describe('GroupDetail – private list filter button', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows filter button for private groups', () => {
    render(<GroupDetail {...defaultProps} />);
    expect(screen.getByRole('button', { name: 'Weitere Filter' })).toBeInTheDocument();
  });

  it('does not show filter button for public groups', () => {
    render(<GroupDetail {...defaultProps} group={mockPublicGroup} />);
    expect(screen.queryByRole('button', { name: 'Weitere Filter' })).not.toBeInTheDocument();
  });

  it('marks filter button as active when filters are active', () => {
    render(<GroupDetail {...defaultProps} searchTerm="Suppe" />);
    expect(screen.getByRole('button', { name: 'Weitere Filter' })).toHaveClass('has-active-filters');
  });

  it('does not mark filter button as active for stale private-list pills in private list view', () => {
    render(
      <GroupDetail
        {...defaultProps}
        activeFilters={{ selectedPrivateLists: ['other-list'] }}
      />
    );
    expect(screen.getByRole('button', { name: 'Weitere Filter' })).not.toHaveClass('has-active-filters');
  });

  it('marks filter button as active when seasonal filter is active', () => {
    render(<GroupDetail {...defaultProps} showSeasonalOnly={true} />);
    expect(screen.getByRole('button', { name: 'Weitere Filter' })).toHaveClass('has-active-filters');
  });

  it('filters recipes by search term', async () => {
    render(
      <GroupDetail
        {...defaultProps}
        recipes={[
          { id: 'r1', title: 'Kartoffelsuppe', portionen: 2, ingredients: [] },
          { id: 'r2', title: 'Pasta', portionen: 2, ingredients: [] },
        ]}
        searchTerm="kartoffel"
      />
    );
    expect(screen.getByText('Kartoffelsuppe')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText('Pasta')).not.toBeInTheDocument();
    });
  });

  describe('GroupDetail – private list sorting', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      sessionStorage.clear();
    });

    it('shows the sort carousel for private lists when the user has sort permission', () => {
      render(
        <GroupDetail
          {...defaultProps}
          currentUser={{ ...mockOwner, sortCarousel: true }}
          recipes={mockRecipes}
        />
      );

      expect(screen.getByTestId('sort-carousel')).toBeInTheDocument();
    });

    it('sorts private-list recipes alphabetically by default', async () => {
      render(
        <GroupDetail
          {...defaultProps}
          currentUser={{ ...mockOwner, sortCarousel: true }}
          recipes={[
            { id: 'r2', title: 'Zitronenkuchen', portionen: 2, ingredients: [] },
            { id: 'r1', title: 'Apfelkuchen', portionen: 2, ingredients: [] },
          ]}
        />
      );

      await waitFor(() => {
        const titles = Array.from(document.querySelectorAll('.recipe-card h3')).map((node) => node.textContent);
        expect(titles).toEqual(['Apfelkuchen', 'Zitronenkuchen']);
      });
    });

    it('re-sorts private-list recipes when rating sort is selected', async () => {
      render(
        <GroupDetail
          {...defaultProps}
          currentUser={{ ...mockOwner, sortCarousel: true }}
          recipes={[
            { id: 'r1', title: 'Apfelkuchen', portionen: 2, ingredients: [], ratingAvg: 3.8, ratingCount: 10 },
            { id: 'r2', title: 'Zitronenkuchen', portionen: 2, ingredients: [], ratingAvg: 4.9, ratingCount: 10 },
          ]}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: 'Nach Bewertung' }));

      await waitFor(() => {
        const titles = Array.from(document.querySelectorAll('.recipe-card h3')).map((node) => node.textContent);
        expect(titles).toEqual(['Zitronenkuchen', 'Apfelkuchen']);
      });
    });

    it('stores the selected sort separately for each private list', async () => {
      const { rerender } = render(
        <GroupDetail
          {...defaultProps}
          currentUser={{ ...mockOwner, sortCarousel: true }}
          recipes={mockRecipes}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: 'Nach Bewertung' }));

      await waitFor(() => {
        expect(screen.getByTestId('sort-carousel')).toHaveAttribute('data-active-sort', 'rating');
      });

      rerender(
        <GroupDetail
          {...defaultProps}
          group={{ ...mockPrivateGroup, id: 'grp2', name: 'Freunde' }}
          currentUser={{ ...mockOwner, sortCarousel: true }}
          recipes={mockRecipes}
        />
      );

      await waitFor(() => {
        expect(screen.getByTestId('sort-carousel')).toHaveAttribute('data-active-sort', 'alphabetical');
      });
    });
  });
});

describe('GroupDetail – longpress on minus button in portion selector', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('short press (< 500 ms) decrements count by 1', () => {
    render(<GroupDetail {...defaultProps} recipes={mockRecipes} />);
    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    // default portionen is 2
    expect(screen.getByText('2')).toBeInTheDocument();

    const decrementBtn = screen.getByLabelText('Portionen verringern');
    fireEvent.mouseDown(decrementBtn);
    act(() => { jest.advanceTimersByTime(100); });
    fireEvent.mouseUp(decrementBtn);
    fireEvent.click(decrementBtn);

    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('long press (>= 500 ms) resets count to 0', () => {
    render(<GroupDetail {...defaultProps} recipes={mockRecipes} />);
    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    expect(screen.getByText('2')).toBeInTheDocument();

    const decrementBtn = screen.getByLabelText('Portionen verringern');
    fireEvent.mouseDown(decrementBtn);
    act(() => { jest.advanceTimersByTime(600); });
    fireEvent.mouseUp(decrementBtn);
    fireEvent.click(decrementBtn);

    expect(screen.getByText('0')).toBeInTheDocument();
  });

  it('touch long press resets count to 0', () => {
    render(<GroupDetail {...defaultProps} recipes={mockRecipes} />);
    fireEvent.click(screen.getByLabelText('Einkaufsliste öffnen'));
    expect(screen.getByText('2')).toBeInTheDocument();

    const decrementBtn = screen.getByLabelText('Portionen verringern');
    fireEvent.touchStart(decrementBtn);
    act(() => { jest.advanceTimersByTime(600); });
    fireEvent.touchEnd(decrementBtn);

    expect(screen.getByText('0')).toBeInTheDocument();
  });
});

describe('GroupDetail – Liste löschen mit App-Dialog (D2)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fragt im App-Dialog nach und löscht erst nach Bestätigung', async () => {
    const confirmSpy = jest.spyOn(window, 'confirm');
    const onDeleteGroup = jest.fn().mockResolvedValue(undefined);
    const { container } = render(<GroupDetail {...defaultProps} onDeleteGroup={onDeleteGroup} />);
    goToEinstellungen();

    fireEvent.click(container.querySelector('.delete-fab-button'));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(onDeleteGroup).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Löschen' }));
    await waitFor(() => expect(onDeleteGroup).toHaveBeenCalledWith(defaultProps.group.id));
    confirmSpy.mockRestore();
  });

  it('Abbrechen löscht nichts', () => {
    const onDeleteGroup = jest.fn().mockResolvedValue(undefined);
    const { container } = render(<GroupDetail {...defaultProps} onDeleteGroup={onDeleteGroup} />);
    goToEinstellungen();

    fireEvent.click(container.querySelector('.delete-fab-button'));
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(onDeleteGroup).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});

describe('GroupDetail in anderer Sprache (Mehrsprachigkeit PR 6s)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const zeige = (sprache, props = {}) => render(
    <SpracheProvider profilSprache={sprache} speicher={null}>
      <GroupDetail {...defaultProps} {...props} />
    </SpracheProvider>
  );

  it('Englisch: Einstellungen der Liste, Mitglieder, Knöpfe', () => {
    zeige('en', { group: { ...mockPrivateGroup, listKind: 'classic' } });
    expect(screen.getByRole('heading', { name: 'Familie' })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Open settings'));
    expect(screen.getByRole('heading', { name: 'List settings' })).toBeInTheDocument();
    expect(screen.getByText('Visibility')).toBeInTheDocument();
    expect(screen.getByText('Private')).toBeInTheDocument();
    expect(screen.getByText('Classic collection')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Members (2)' })).toBeInTheDocument();
    expect(screen.getByText('(owner)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Ben Schmidt' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Edit list' }).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Delete list' })).toBeInTheDocument();
  });

  it('Französisch: Meldung der Function zur Einladung über ihren Schlüssel', async () => {
    erwarteMeldung('Error sending invitation: Error: Nur der Eigentümer');
    // Vorbereitete Antworten früherer Tests verwerfen (clearAllMocks lässt sie stehen)
    sendGroupInvitation.mockReset();
    sendGroupInvitation.mockRejectedValueOnce(Object.assign(
      new Error('Nur der Eigentümer der Liste kann Mitglieder einladen.'),
      { code: 'functions/permission-denied' },
    ));
    zeige('fr');
    fireEvent.click(screen.getByLabelText('Ouvrir les réglages'));
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un membre' }));
    fireEvent.change(screen.getByLabelText('Invitation par e-mail'), { target: { value: 'neu@example.com' } });
    // In act: Der Block mit künstlichen Timern oben lässt den Zeitplaner von React an ihnen hängen; act
    // spielt die Zustandswechsel nach dem await selbst ab
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    });
    expect(sendGroupInvitation).toHaveBeenCalledWith('grp1', 'neu@example.com');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'L’invitation n’a pas été enregistrée : Seul le propriétaire de la liste peut inviter des membres.'
    );
  });

  it('Englisch: öffentliche Gruppe mit übersetztem Namen', () => {
    zeige('en', { group: { ...mockPublicGroup, name: 'Öffentlich' } });
    expect(screen.getByRole('heading', { name: 'Public' })).toBeInTheDocument();
  });
});
