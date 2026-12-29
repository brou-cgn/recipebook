// Screenshot am Kochschule-Eintrag. Löschen und Ordnen der Einträge prüft Settings.faqDelete.test.js.
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import KochschuleTab from './KochschuleTab';
import { addFaq } from '../../utils/faqFirestore';
import { compressAlsJpeg } from '../../utils/imageUtils';

jest.mock('../../utils/faqFirestore', () => ({
  addFaq: jest.fn(), updateFaq: jest.fn(), deleteFaq: jest.fn(), importFaqsFromMarkdown: jest.fn(),
  subscribeToFaqs: (callback) => { callback([]); return () => {}; },
}));
jest.mock('../../utils/imageUtils', () => ({
  fileToBase64: async () => 'data:image/png;base64,bildschirmfoto',
  compressAlsJpeg: jest.fn(),
}));

test('ein Bildschirmfoto (PNG) kommt als JPEG in den Eintrag, sonst sprengt es das Dokument (Tech-Check P83)', async () => {
  compressAlsJpeg.mockResolvedValue('data:image/jpeg;base64,klein');
  const { container } = render(<KochschuleTab />);
  fireEvent.change(screen.getByPlaceholderText(/^Titel/), { target: { value: 'Rezept anlegen' } });
  fireEvent.change(container.querySelector('#faqScreenshotFile'), { target: { files: [new File(['x'], 'bild.png', { type: 'image/png' })] } });
  await screen.findByAltText('Screenshot');
  fireEvent.click(screen.getByRole('button', { name: 'Kochschule-Eintrag hinzufügen' }));
  await waitFor(() => expect(addFaq).toHaveBeenCalledTimes(1));
  expect(addFaq.mock.calls[0][0]).toMatchObject({ title: 'Rezept anlegen', screenshot: 'data:image/jpeg;base64,klein' });
  expect(compressAlsJpeg).toHaveBeenCalledWith('data:image/png;base64,bildschirmfoto', 800, 600, 0.9);
});
