import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import NetworkPage from './NetworkPage';
import { SpracheProvider } from '../contexts/SpracheContext';
import { FollowProvider } from '../contexts/FollowContext';
import { getButtonIcons } from '../utils/customLists';
import {
  loadNetwork, respondToFollow, stopFollowing, removeFollower,
} from '../utils/followFirestore';

jest.mock('../utils/followFirestore', () => ({
  loadNetwork: jest.fn(),
  respondToFollow: jest.fn(() => Promise.resolve({ status: 'accepted' })),
  stopFollowing: jest.fn(() => Promise.resolve()),
  removeFollower: jest.fn(() => Promise.resolve()),
  subscribeMyFollows: jest.fn((uid, onChange) => { onChange({}); return () => {}; }),
  ANONYMOUS_NAME: 'Ein Mitglied',
}));

jest.mock('../utils/customLists', () => ({
  ...jest.requireActual('../utils/customLists'),
  getButtonIcons: jest.fn(),
}));

// Fotos je Mitglied; ohne Mock fragte jeder Kreis das echte Firestore
jest.mock('../utils/profilfotoFirestore', () => ({
  beobachteProfilfoto: (userId, onChange) => {
    onChange(userId === 'anna' ? 'data:image/jpeg;base64,anna' : null);
    return () => {};
  },
}));

const network = () => ({
  requests: [{ id: 'anna', name: 'Anna Berg' }],
  following: [{ id: 'ben', name: 'Ben Roth', status: 'accepted' }, { id: 'cleo', name: 'Cleo Vogt', status: 'pending' }],
  followers: [{ id: 'dora', name: 'Dora Lenz' }],
  blocked: [{ id: 'emil', name: 'Emil Hahn' }],
});

const user = { id: 'me' };

beforeEach(() => {
  jest.clearAllMocks();
  loadNetwork.mockResolvedValue(network());
  getButtonIcons.mockResolvedValue({});
});

test('zeigt offene Anfragen und nimmt eine an', async () => {
  render(<NetworkPage currentUser={user} onBack={() => {}} />);
  expect(await screen.findByText('Anna Berg')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Annehmen' }));
  await waitFor(() => expect(respondToFollow).toHaveBeenCalledWith('anna', 'accept'));
  expect(loadNetwork).toHaveBeenCalledTimes(2);
});

test('jede Zeile zeigt das Profilfoto oder, ohne Foto, die Initialen', async () => {
  const { container } = render(<NetworkPage currentUser={user} onBack={() => {}} />);
  await screen.findByText('Anna Berg');
  const kreise = () => [...container.querySelectorAll('.profilfoto')];
  const [anna, emil] = kreise();
  expect(anna.querySelector('img')).toHaveAttribute('src', 'data:image/jpeg;base64,anna');
  expect(emil).toHaveTextContent('EH'); // blockiert
  fireEvent.click(screen.getByRole('tab', { name: 'Ich folge' }));
  expect(kreise().map((kreis) => kreis.textContent)).toEqual(['BR', 'CV']);
});

test('Anfragen: „Was wird sichtbar?“ klappt den Hinweis auf und zu', async () => {
  render(<NetworkPage currentUser={user} onBack={() => {}} />);
  await screen.findByText('Anna Berg');
  const toggle = screen.getByRole('button', { name: 'Was wird sichtbar?' });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByText(/Rückwirkend/)).not.toBeInTheDocument();
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText(/Rückwirkend/)).toBeInTheDocument();
  fireEvent.click(toggle);
  expect(screen.queryByText(/Rückwirkend/)).not.toBeInTheDocument();
});

test('Ohne offene Anfragen gibt es keinen Sichtbarkeits-Hinweis', async () => {
  loadNetwork.mockResolvedValue({ ...network(), requests: [] });
  render(<NetworkPage currentUser={user} onBack={() => {}} />);
  await screen.findByText('Keine offenen Anfragen.');
  expect(screen.queryByRole('button', { name: 'Was wird sichtbar?' })).not.toBeInTheDocument();
});

test('Ablehnen und Blockieren rufen respondFollow', async () => {
  render(<NetworkPage currentUser={user} onBack={() => {}} />);
  await screen.findByText('Anna Berg');
  fireEvent.click(screen.getByRole('button', { name: 'Ablehnen' }));
  await waitFor(() => expect(respondToFollow).toHaveBeenCalledWith('anna', 'decline'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Blockieren' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Blockieren' }));
  await waitFor(() => expect(respondToFollow).toHaveBeenCalledWith('anna', 'block'));
});

test('Blockierte lassen sich freigeben', async () => {
  render(<NetworkPage currentUser={user} onBack={() => {}} />);
  expect(await screen.findByText('Emil Hahn')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Freigeben' }));
  await waitFor(() => expect(respondToFollow).toHaveBeenCalledWith('emil', 'unblock'));
});

test('Ich folge: Angefragte sind markiert, Entfernen wirkt erst nach dem Undo-Fenster', async () => {
  jest.useFakeTimers();
  try {
    render(<NetworkPage currentUser={user} onBack={() => {}} />);
    await act(async () => { await Promise.resolve(); });
    fireEvent.click(screen.getByRole('tab', { name: 'Ich folge' }));
    expect(screen.getByText('Angefragt')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ben Roth entfernen' }));
    expect(screen.queryByText('Ben Roth', { selector: '.network-row-name' })).not.toBeInTheDocument();
    expect(stopFollowing).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(6000); });
    expect(stopFollowing).toHaveBeenCalledWith('me', 'ben');
  } finally {
    jest.useRealTimers();
  }
});

test('Rückgängig stellt die Zeile wieder her, ohne zu löschen', async () => {
  jest.useFakeTimers();
  try {
    render(<NetworkPage currentUser={user} onBack={() => {}} />);
    await act(async () => { await Promise.resolve(); });
    fireEvent.click(screen.getByRole('tab', { name: 'Follower' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dora Lenz entfernen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    expect(screen.getByText('Dora Lenz', { selector: '.network-row-name' })).toBeInTheDocument();
    act(() => { jest.advanceTimersByTime(6000); });
    expect(removeFollower).not.toHaveBeenCalled();
  } finally {
    jest.useRealTimers();
  }
});

test('Ladefehler wird angezeigt', async () => {
  loadNetwork.mockRejectedValue(new Error('x'));
  jest.spyOn(console, 'error').mockImplementation(() => {});
  render(<NetworkPage currentUser={user} onBack={() => {}} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('nicht geladen');
});

const swipeLeft = (el, dx = -80) => {
  fireEvent.touchStart(el, { touches: [{ clientX: 200, clientY: 10 }] });
  fireEvent.touchMove(el, { touches: [{ clientX: 200 + dx, clientY: 10 }] });
  fireEvent.touchEnd(el);
};

test('Mobil: Linksswipe legt die Entfernen-Aktion frei und startet das Undo-Fenster', async () => {
  jest.useFakeTimers();
  try {
    render(<NetworkPage currentUser={user} onBack={() => {}} />);
    await act(async () => { await Promise.resolve(); });
    fireEvent.click(screen.getByRole('tab', { name: 'Follower' }));
    const content = screen.getByText('Dora Lenz', { selector: '.network-row-name' }).closest('.network-row-content');
    swipeLeft(content);
    const action = content.parentElement.querySelector('.swipe-delete-action');
    expect(action).toHaveAttribute('tabindex', '0');
    fireEvent.click(action);
    expect(screen.queryByText('Dora Lenz', { selector: '.network-row-name' })).not.toBeInTheDocument();
    expect(removeFollower).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(6000); });
    expect(removeFollower).toHaveBeenCalledWith('me', 'dora');
  } finally {
    jest.useRealTimers();
  }
});

test('Ein zu kurzer Swipe löst nichts aus', async () => {
  render(<NetworkPage currentUser={user} onBack={() => {}} />);
  fireEvent.click(await screen.findByRole('tab', { name: 'Ich folge' }));
  const content = screen.getByText('Ben Roth', { selector: '.network-row-name' }).closest('.network-row-content');
  swipeLeft(content, -20);
  expect(content.parentElement.querySelector('.swipe-delete-action')).toHaveAttribute('tabindex', '-1');
});

test('Kopfzeile (Variante A): Zurück-Link „Chefkoch & mehr“, Titel „Mein Netzwerk“, Reiter als Kacheln mit Anzahl', async () => {
  const onBack = jest.fn();
  render(<NetworkPage currentUser={user} onBack={onBack} />);
  await screen.findByText('Anna Berg');
  expect(screen.getByRole('heading', { level: 2, name: 'Mein Netzwerk' })).toBeInTheDocument();
  const anfragen = screen.getByRole('tab', { name: 'Anfragen' });
  expect(anfragen).toHaveAttribute('aria-selected', 'true');
  expect(anfragen.querySelector('.network-tab-zahl')).toHaveTextContent('1');
  fireEvent.click(screen.getByRole('button', { name: 'Chefkoch & mehr' }));
  expect(onBack).toHaveBeenCalled();
});

test('Namen in Anfragen, Ich folge und Follower öffnen das Profil, mit Rückweg zur Netzwerk-Seite', async () => {
  const onOpenProfile = jest.fn();
  render(
    <FollowProvider userId="me" enabled onOpenProfile={onOpenProfile}>
      <NetworkPage currentUser={user} onBack={() => {}} />
    </FollowProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Profil von Anna Berg öffnen' }));
  expect(onOpenProfile).toHaveBeenLastCalledWith('anna', { fromNetwork: true });

  fireEvent.click(screen.getByRole('tab', { name: 'Ich folge' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Profil von Ben Roth öffnen' }));
  expect(onOpenProfile).toHaveBeenLastCalledWith('ben', { fromNetwork: true });

  fireEvent.click(screen.getByRole('tab', { name: 'Follower' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Profil von Dora Lenz öffnen' }));
  expect(onOpenProfile).toHaveBeenLastCalledWith('dora', { fromNetwork: true });
});

describe('NetworkPage in anderer Sprache (Mehrsprachigkeit PR 6s)', () => {
  const zeige = (sprache) => render(
    <SpracheProvider profilSprache={sprache} speicher={null}>
      <NetworkPage currentUser={user} onBack={() => {}} />
    </SpracheProvider>
  );

  test('Französisch: Reiter, Hinweis, Ersatzname und Meldung der Function', async () => {
    erwarteMeldung('Antwort auf Follow-Anfrage fehlgeschlagen');
    loadNetwork.mockResolvedValue({ ...network(), requests: [{ id: 'anon', name: 'Ein Mitglied' }] });
    respondToFollow.mockRejectedValueOnce(new Error('Diese Anfrage gibt es nicht mehr.'));
    zeige('fr');
    expect(await screen.findByText('Un membre')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Mon réseau' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Demandes/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Abonnements/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Qu’est-ce qui devient visible/ }));
    expect(screen.getByText(/Rétroactif/)).toBeInTheDocument();
    expect(screen.getByText('Bloqués')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Accepter' }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Cette demande n’existe plus.');
  });

  test('Englisch: leere Liste', async () => {
    loadNetwork.mockResolvedValue({ requests: [], following: [], followers: [], blocked: [] });
    zeige('en');
    expect(await screen.findByText('No open requests.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Following/ }));
    expect(screen.getByText('You’re not following anyone yet.')).toBeInTheDocument();
  });
});
