import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import CookDateModal from './CookDateModal';
import { FollowProvider } from '../contexts/FollowContext';
import { zeigeHinweis } from '../utils/hinweis';

const mockSetCookDate = jest.fn();

jest.mock('../utils/hinweis', () => ({ zeigeHinweis: jest.fn() }));

jest.mock('../utils/followFirestore', () => ({
  subscribeMyFollows: (_uid, onChange) => { onChange({}); return () => {}; },
  requestToFollow: jest.fn(),
  stopFollowing: jest.fn(),
}));

jest.mock('../utils/imageUtils', () => ({
  isBase64Image: jest.fn(() => false),
}));

jest.mock('../utils/recipeCookDates', () => ({
  setCookDate: (...args) => mockSetCookDate(...args),
  deleteCookDate: () => Promise.resolve(),
  subscribeCookDates: (_recipeId, callback) => {
    callback([]);
    return () => {};
  },
}));

describe('CookDateModal – date prefill behaviour', () => {
  const defaultProps = {
    recipeId: 'recipe-1',
    currentUser: { id: 'user-1', vorname: 'Test' },
    onClose: jest.fn(),
  };

  test('date input is empty when prefillToday is false (default)', () => {
    render(<CookDateModal {...defaultProps} />);
    const input = document.querySelector('#cook-date-input');
    expect(input).toBeInTheDocument();
    expect(input.value).toBe('');
  });

  test('date input is empty when prefillToday is explicitly false', () => {
    render(<CookDateModal {...defaultProps} prefillToday={false} />);
    const input = document.querySelector('#cook-date-input');
    expect(input.value).toBe('');
  });

  test('date input is pre-filled with today when prefillToday is true', () => {
    jest.useFakeTimers({ now: new Date('2026-12-28T18:00:00Z') });
    render(<CookDateModal {...defaultProps} prefillToday={true} />);
    const input = document.querySelector('#cook-date-input');
    expect(input.value).toBe('2026-12-28');
    jest.useRealTimers();
  });

  describe('Speichern (Tech-Check P45)', () => {
    afterEach(() => { jest.useRealTimers(); });
    const speichern = async () => {
      render(<CookDateModal {...defaultProps} prefillToday />);
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Speichern' })); });
    };

    test('um 0:30 Uhr steht der neue Tag da, und gespeichert wird kein Zeitpunkt in der Zukunft', async () => {
      const jetzt = new Date('2026-12-28T23:30:00Z');
      jest.useFakeTimers({ now: jetzt });
      mockSetCookDate.mockResolvedValue(true);
      await speichern();
      expect(document.querySelector('#cook-date-input')).toHaveValue('2026-12-29');
      expect(document.querySelector('#cook-date-input')).toHaveAttribute('max', '2026-12-29');
      expect(mockSetCookDate).toHaveBeenCalledWith('user-1', 'recipe-1', jetzt);
    });

    test('tagsüber bleibt es beim Beginn des Tages', async () => {
      jest.useFakeTimers({ now: new Date('2026-12-28T18:00:00Z') });
      mockSetCookDate.mockResolvedValue(true);
      await speichern();
      expect(mockSetCookDate).toHaveBeenCalledWith('user-1', 'recipe-1', new Date('2026-12-28T00:00:00Z'));
      expect(zeigeHinweis).not.toHaveBeenCalled();
    });

    test('nicht gespeichert: Hinweis statt Haken', async () => {
      const onSaved = jest.fn();
      mockSetCookDate.mockResolvedValue(false);
      render(<CookDateModal {...defaultProps} prefillToday onSaved={onSaved} />);
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Speichern' })); });
      expect(zeigeHinweis).toHaveBeenCalledWith('Das hat nicht geklappt. Bitte versuch es noch einmal.', { art: 'fehler' });
      expect(onSaved).not.toHaveBeenCalled();
    });
  });
});

describe('CookDateModal – Folgen-Button auf der Erstellt-am-Kachel', () => {
  const props = {
    recipeId: 'recipe-1',
    currentUser: { id: 'me', vorname: 'Ich' },
    allUsers: [{ id: 'corinna', vorname: 'Corinna' }],
    recipeAuthorId: 'corinna',
    recipeCreatedAt: new Date('2026-10-19'),
    onClose: jest.fn(),
  };
  const renderModal = (overrides = {}) => render(
    <FollowProvider userId="me" enabled>
      <CookDateModal {...props} {...overrides} />
    </FollowProvider>,
  );

  test('zeigt den Folgen-Button für den Autor', () => {
    renderModal();
    expect(screen.getByRole('button', { name: 'Corinna folgen' })).toBeInTheDocument();
  });

  test('zeigt keinen Button für den eigenen Eintrag', () => {
    renderModal({ recipeAuthorId: 'me', allUsers: [{ id: 'me', vorname: 'Ich' }] });
    expect(screen.queryByRole('button', { name: /folgen/ })).not.toBeInTheDocument();
  });
});
