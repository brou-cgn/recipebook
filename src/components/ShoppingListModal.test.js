import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import ShoppingListModal from './ShoppingListModal';
import { getCommonAdjectives, getIgnoredTerms } from '../utils/customLists';

jest.mock('firebase/firestore', () => jest.requireActual('../../config/jest/leereDatenbank'));

// The Bring! export loads the configured Temperatur/Zustand/Größe adjectives
// and ignorierte Begriffe via customLists.js (Firestore). Stub them here so
// these tests don't depend on (slow, offline-in-CI) Firestore round-trips.
jest.mock('../utils/customLists', () => ({
  ...jest.requireActual('../utils/customLists'),
  getCommonAdjectives: jest.fn(),
  getIgnoredTerms: jest.fn(),
}));

describe('ShoppingListModal', () => {
  const mockItems = ['200g Mehl', '3 Eier', '100ml Milch'];
  const mockOnClose = jest.fn();

  beforeEach(() => {
    mockOnClose.mockClear();
    // react-scripts' Jest config runs with resetMocks: true, which strips any
    // mockResolvedValue set inside the jest.mock factory above after every
    // test - re-arm it here so it survives that reset.
    getCommonAdjectives.mockResolvedValue({ temperature: [], state: [], sizing: [], protected: [] });
    getIgnoredTerms.mockResolvedValue([]);
  });

  test('renders with title and items', () => {
    render(<ShoppingListModal items={mockItems} title="Test Rezept" onClose={mockOnClose} />);
    
    expect(screen.getByText('Einkaufsliste')).toBeInTheDocument();
    expect(screen.getByText('Test Rezept')).toBeInTheDocument();
    expect(screen.getByText('200g Mehl')).toBeInTheDocument();
    expect(screen.getByText('3 Eier')).toBeInTheDocument();
    expect(screen.getByText('100ml Milch')).toBeInTheDocument();
  });

  test('shows item count in footer', () => {
    render(<ShoppingListModal items={mockItems} title="Test" onClose={mockOnClose} />);
    expect(screen.getByText('0 / 3 erledigt')).toBeInTheDocument();
  });

  test('toggles item checked state', () => {
    render(<ShoppingListModal items={mockItems} title="Test" onClose={mockOnClose} />);
    
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText('1 / 3 erledigt')).toBeInTheDocument();
  });

  test('calls onClose when close button is clicked', async () => {
    render(<ShoppingListModal items={mockItems} title="Test" onClose={mockOnClose} />);
    
    const closeBtn = screen.getByLabelText('Einkaufsliste schließen');
    fireEvent.click(closeBtn);
    expect(document.querySelector('.shopping-list-overlay--closing')).toBeInTheDocument();
    await waitFor(() => expect(mockOnClose).toHaveBeenCalledTimes(1));
  });

  test('calls onClose when overlay is clicked', async () => {
    render(<ShoppingListModal items={mockItems} title="Test" onClose={mockOnClose} />);
    
    const overlay = document.querySelector('.shopping-list-overlay');
    fireEvent.click(overlay);
    await waitFor(() => expect(mockOnClose).toHaveBeenCalledTimes(1));
  });

  test('resets checked items when reset button is clicked', () => {
    render(<ShoppingListModal items={mockItems} title="Test" onClose={mockOnClose} />);
    
    // Check an item first
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText('1 / 3 erledigt')).toBeInTheDocument();
    
    // Reset
    fireEvent.click(screen.getByText('Zurücksetzen'));
    expect(screen.getByText('0 / 3 erledigt')).toBeInTheDocument();
  });

  test('shows empty message when no items', () => {
    render(<ShoppingListModal items={[]} title="Test" onClose={mockOnClose} />);
    expect(screen.getByText('Keine Zutaten vorhanden.')).toBeInTheDocument();
  });

  describe('Bring! integration', () => {
    let fetchSpy;

    beforeEach(() => {
      fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
        ok: true,
        json: jest.fn().mockResolvedValue({ exportId: 'test-export-id' }),
      });
      delete window.location;
      window.location = { href: '', origin: 'http://localhost' };

      // CRA's jest config resets mock implementations before every test
      // (resetMocks: true), so the defaults set in the jest.mock() factory
      // above don't survive past the first test. Re-arm them here.
      const { getCommonAdjectives, getIgnoredTerms } = require('../utils/customLists');
      getCommonAdjectives.mockResolvedValue({ temperature: [], state: [], sizing: [], protected: [] });
      getIgnoredTerms.mockResolvedValue([]);
    });

    afterEach(() => {
      fetchSpy.mockRestore();
    });

    test('Bring! braucht einen Freigabe-Link: Ohne einen und ohne das Recht, ihn anzulegen, fehlt der Knopf (Tech-Check P76)', () => {
      const { rerender } = render(<ShoppingListModal items={mockItems} title="Test" onClose={mockOnClose} />);
      expect(screen.queryByTitle('Einkaufsliste an Bring! übergeben')).not.toBeInTheDocument();
      rerender(<ShoppingListModal items={mockItems} title="Test" onClose={mockOnClose} shareId="s1" />);
      expect(screen.getByTitle('Einkaufsliste an Bring! übergeben')).toBeInTheDocument();
      rerender(<ShoppingListModal items={mockItems} title="Test" onClose={mockOnClose} onEnableSharing={jest.fn()} />);
      expect(screen.getByTitle('Einkaufsliste an Bring! übergeben')).toBeInTheDocument();
    });

    test('Bring! button is disabled when there are no items', () => {
      render(<ShoppingListModal items={[]} title="Test" onClose={mockOnClose} shareId="s1" />);
      const bringBtn = screen.getByTitle('Einkaufsliste an Bring! übergeben');
      expect(bringBtn).toBeDisabled();
    });

    test('opens Bring! deeplink with existing shareId', async () => {
      render(
        <ShoppingListModal
          items={mockItems}
          title="Test Rezept"
          onClose={mockOnClose}
          shareId="test-share-id-123"
        />
      );

      const bringBtn = screen.getByTitle('Einkaufsliste an Bring! übergeben');
      fireEvent.click(bringBtn);

      await waitFor(() => {
        expect(window.location.href).toContain('api.getbring.com/rest/bringrecipes/deeplink');
        expect(window.location.href).toContain('test-share-id-123');
        expect(window.location.href).toContain('source=web');
      });
    });

    test('POSTs all unchecked items to /bring-export and uses exportId in URL', async () => {
      render(
        <ShoppingListModal
          items={mockItems}
          title="Test Rezept"
          onClose={mockOnClose}
          shareId="test-share-id-123"
        />
      );

      const bringBtn = screen.getByTitle('Einkaufsliste an Bring! übergeben');
      fireEvent.click(bringBtn);

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith('/bring-export', expect.objectContaining({
          method: 'POST',
        }));
        const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
        expect(body.items).toEqual(mockItems);
        const calledUrl = window.location.href;
        const exportUrl = decodeURIComponent(calledUrl.split('url=')[1].split('&source=')[0]);
        expect(exportUrl).toContain('exportId=test-export-id');
        expect(exportUrl).not.toContain('items=');
      });
    });

    test('sagt dem Server bei einem Event, wem es gehört, sonst nichts dergleichen (Tech-Check S55)', async () => {
      const liste = (props) => <ShoppingListModal items={mockItems} title="Test" onClose={mockOnClose} {...props} />;
      const { unmount } = render(liste({ shareId: 'event1', eventOwnerId: 'anna' }));
      fireEvent.click(screen.getByTitle('Einkaufsliste an Bring! übergeben'));
      await waitFor(() => expect(window.location.href).toContain('exportId'));
      expect(JSON.parse(fetchSpy.mock.calls[0][1].body)).toEqual({ shareId: 'event1', eventOwnerId: 'anna', items: mockItems });
      // Bring! bekommt die ID der Person nicht zu sehen
      expect(window.location.href).not.toContain('anna');
      unmount();

      window.location.href = '';
      render(liste({ shareId: 'test-share-id-123' }));
      fireEvent.click(screen.getByTitle('Einkaufsliste an Bring! übergeben'));
      await waitFor(() => expect(window.location.href).toContain('exportId'));
      expect(JSON.parse(fetchSpy.mock.calls[1][1].body)).toEqual({ shareId: 'test-share-id-123', items: mockItems });
    });

    test('flushes open inline edit before exporting to Bring!', async () => {
      render(
        <ShoppingListModal
          items={mockItems}
          title="Test Rezept"
          onClose={mockOnClose}
          shareId="test-share-id-123"
        />
      );

      // Start editing the first item
      const editBtns = screen.getAllByLabelText('Zutat bearbeiten');
      fireEvent.click(editBtns[0]);

      // Change the text without saving
      const editInput = screen.getByRole('textbox', { name: '' });
      fireEvent.change(editInput, { target: { value: '300g Mehl' } });

      // Click Bring! without saving the edit
      const bringBtn = screen.getByTitle('Einkaufsliste an Bring! übergeben');
      fireEvent.click(bringBtn);

      await waitFor(() => {
        const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
        // The unsaved edit text '300g Mehl' should be used instead of the original '200g Mehl'
        expect(body.items).toContain('300g Mehl');
        expect(body.items).not.toContain('200g Mehl');
      });
    });

    test('excludes checked (done) items from POST body', async () => {
      render(
        <ShoppingListModal
          items={mockItems}
          title="Test Rezept"
          onClose={mockOnClose}
          shareId="test-share-id-123"
        />
      );

      // Mark the first item as done
      const checkboxes = screen.getAllByRole('checkbox');
      fireEvent.click(checkboxes[0]);

      const bringBtn = screen.getByTitle('Einkaufsliste an Bring! übergeben');
      fireEvent.click(bringBtn);

      await waitFor(() => {
        const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
        // First item (200g Mehl) is checked, so only the other two should appear
        expect(body.items).toEqual(['3 Eier', '100ml Milch']);
      });
    });

    test('strips Temperatur adjectives and ignorierte Begriffe, moves Größe and frisch into the description', async () => {
      const { getCommonAdjectives, getIgnoredTerms } = require('../utils/customLists');
      getCommonAdjectives.mockResolvedValueOnce({
        temperature: ['kalt'], state: ['frisch', 'reif'], sizing: ['kleine'], protected: [],
      });
      getIgnoredTerms.mockResolvedValueOnce(['optional']);

      render(
        <ShoppingListModal
          items={['3 kleine Zwiebeln', '1 Ei optional', '200 g kalte Butter', '1 reife Mango', '20 g frischer Ingwer']}
          title="Test Rezept"
          onClose={mockOnClose}
          shareId="test-share-id-123"
        />
      );

      const bringBtn = screen.getByTitle('Einkaufsliste an Bring! übergeben');
      fireEvent.click(bringBtn);

      await waitFor(() => {
        const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
        expect(body.items).toEqual(['3 Zwiebeln, klein', '1 Ei', '200 g Butter', '1 Mango', '20 g Ingwer, frisch']);
      });
    });

    test('an ignorierter Begriff wins over a Größe adjective of the same spelling', async () => {
      const { getCommonAdjectives, getIgnoredTerms } = require('../utils/customLists');
      getCommonAdjectives.mockResolvedValueOnce({
        temperature: [], state: [], sizing: ['kleine'], protected: [],
      });
      getIgnoredTerms.mockResolvedValueOnce(['kleine']);

      render(
        <ShoppingListModal
          items={['3 kleine Zwiebeln']}
          title="Test Rezept"
          onClose={mockOnClose}
          shareId="test-share-id-123"
        />
      );

      fireEvent.click(screen.getByTitle('Einkaufsliste an Bring! übergeben'));

      await waitFor(() => {
        const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
        expect(body.items).toEqual(['3 Zwiebeln']);
      });
    });

    test('calls onEnableSharing and opens Bring! deeplink when no shareId', async () => {
      const mockEnableSharing = jest.fn().mockResolvedValue('new-share-id-456');

      render(
        <ShoppingListModal
          items={mockItems}
          title="Test Rezept"
          onClose={mockOnClose}
          onEnableSharing={mockEnableSharing}
        />
      );

      const bringBtn = screen.getByTitle('Einkaufsliste an Bring! übergeben');
      fireEvent.click(bringBtn);

      await waitFor(() => {
        expect(mockEnableSharing).toHaveBeenCalledTimes(1);
        expect(window.location.href).toContain('api.getbring.com/rest/bringrecipes/deeplink');
        expect(window.location.href).toContain('new-share-id-456');
      });
    });
  });
});
