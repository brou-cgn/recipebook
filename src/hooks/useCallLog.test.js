import { Activity } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import useCallLog from './useCallLog';

function Protokoll({ load }) {
  const { loading, calls, days, aggregates } = useCallLog(load);
  return <p>{loading ? 'laedt' : [...calls, ...days, ...aggregates].map(({ id }) => id).join(' ') || 'leer'}</p>;
}
// Wie im Küchenbetrieb: Der Reiter bleibt nach dem ersten Öffnen erhalten (BleibenderReiter)
const imReiter = (load, offen) => <Activity mode={offen ? 'visible' : 'hidden'}><Protokoll load={load} /></Activity>;

describe('useCallLog', () => {
  it('loads once and keeps the data when the tab is left and reopened', async () => {
    const load = jest.fn(() => Promise.resolve({ calls: [{ id: 'c1' }], days: [{ id: 'd1' }], aggregates: [{ id: 'a1' }] }));
    const { rerender } = render(imReiter(load, true));
    expect(screen.getByText('laedt')).toBeInTheDocument();
    expect(await screen.findByText('c1 d1 a1')).toBeInTheDocument();

    rerender(imReiter(load, false));
    rerender(imReiter(load, true));
    expect(screen.getByText('c1 d1 a1')).toBeVisible();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('finishes loading even if the tab is left before the data arrives', async () => {
    let resolve;
    const load = jest.fn(() => new Promise((r) => { resolve = r; }));
    const { rerender } = render(imReiter(load, true));
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

    rerender(imReiter(load, false));
    await act(async () => resolve({ calls: [{ id: 'c1' }], aggregates: [] }));
    rerender(imReiter(load, true));
    expect(await screen.findByText('c1')).toBeVisible();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('ends in an empty, loaded state when loading fails', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    render(<Protokoll load={() => Promise.reject(new Error('offline'))} />);
    expect(await screen.findByText('leer')).toBeInTheDocument();
    error.mockRestore();
  });
});
