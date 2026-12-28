import { act, renderHook, waitFor } from '@testing-library/react';
import useKulinarikListen from './useKulinarikListen';

const mockLade = jest.fn();
const mockSpeichere = jest.fn();
jest.mock('../utils/customLists', () => ({
  getCustomLists: (...args) => mockLade(...args),
  saveCustomLists: (...args) => mockSpeichere(...args),
}));

const GRUPPE = { name: 'Europa', children: ['Italienisch'] };

describe('useKulinarikListen', () => {
  test('holeStand wartet auf die Listen und lädt sie nur einmal', async () => {
    let geladen;
    mockLade.mockImplementation(() => new Promise((fertig) => { geladen = fertig; }));
    const { result } = renderHook(() => useKulinarikListen());
    expect(result.current.stand).toBeNull();

    const stand = result.current.holeStand();
    await act(async () => geladen({ cuisineTypes: ['Italienisch'], cuisineGroups: [GRUPPE] }));
    await expect(stand).resolves.toEqual({ types: ['Italienisch'], groups: [GRUPPE] });
    expect(result.current.stand).toEqual({ types: ['Italienisch'], groups: [GRUPPE] });
    expect(mockLade).toHaveBeenCalledTimes(1);
  });

  test('zeigt und speichert eine Änderung sofort', async () => {
    mockLade.mockResolvedValue({ cuisineTypes: ['Italienisch'], cuisineGroups: [GRUPPE] });
    mockSpeichere.mockResolvedValue();
    const { result } = renderHook(() => useKulinarikListen());
    await waitFor(() => expect(result.current.stand).not.toBeNull());

    await act(() => result.current.speichere({ types: ['Italienisch', 'Thai'], groups: [GRUPPE] }));
    expect(mockSpeichere).toHaveBeenCalledWith({ cuisineTypes: ['Italienisch', 'Thai'], cuisineGroups: [GRUPPE] });
    expect(result.current.stand.types).toEqual(['Italienisch', 'Thai']);
  });

  test('zeigt wieder den alten Stand, wenn das Speichern scheitert', async () => {
    mockLade.mockResolvedValue({ cuisineTypes: ['Italienisch'], cuisineGroups: [] });
    mockSpeichere.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useKulinarikListen());
    await waitFor(() => expect(result.current.stand).not.toBeNull());

    await act(() => expect(result.current.speichere({ types: [], groups: [] })).rejects.toThrow('offline'));
    expect(result.current.stand).toEqual({ types: ['Italienisch'], groups: [] });
  });
});
