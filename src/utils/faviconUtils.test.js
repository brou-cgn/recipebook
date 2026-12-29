import { act } from '@testing-library/react';
import { updateFavicon, updateAppLogo, updatePageTitle, applyFaviconSettings } from './faviconUtils';
import { getSettings, getSettingsImages } from './customLists';

// Mock customLists module
jest.mock('./customLists', () => ({
  DEFAULT_FAVICON_TEXT: 'brouBook',
  DEFAULT_SLOGAN: 'Unsere besten Momente',
  getSettings: jest.fn(),
  getSettingsImages: jest.fn(),
}));

describe('faviconUtils', () => {
  beforeEach(() => {
    // Setup DOM environment
    document.head.innerHTML = '';
    
    // Create initial favicon and apple-touch-icon elements as they would be in index.html
    const faviconLink = document.createElement('link');
    faviconLink.rel = 'icon';
    faviconLink.href = '/favicon.ico';
    document.head.appendChild(faviconLink);
    
    const appleTouchIcon = document.createElement('link');
    appleTouchIcon.rel = 'apple-touch-icon';
    appleTouchIcon.href = '/logo192.png';
    document.head.appendChild(appleTouchIcon);
    
    // Create initial meta tags for Open Graph and Twitter
    const ogImage = document.createElement('meta');
    ogImage.setAttribute('property', 'og:image');
    ogImage.setAttribute('content', '/logo512.png');
    document.head.appendChild(ogImage);
    
    const twitterImage = document.createElement('meta');
    twitterImage.setAttribute('name', 'twitter:image');
    twitterImage.setAttribute('content', '/logo512.png');
    document.head.appendChild(twitterImage);
    
    // Create initial manifest link
    const manifestLink = document.createElement('link');
    manifestLink.rel = 'manifest';
    manifestLink.href = '/manifest.json';
    document.head.appendChild(manifestLink);
    
    // Reset mocks
    jest.clearAllMocks();
  });

  describe('updateFavicon', () => {
    test('updates icon and social media tags with custom base64 image', () => {
      const testImage = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      
      updateFavicon(testImage);
      
      const iconLink = document.querySelector("link[rel='icon']");
      
      expect(iconLink).not.toBeNull();
      expect(iconLink.href).toBe(testImage);
    });

    test('does not update apple-touch-icon (that is now handled by updateAppLogo)', () => {
      const testImage = 'data:image/png;base64,test';
      
      // Get initial apple icon href
      const appleIconLink = document.querySelector("link[rel='apple-touch-icon']");
      const initialHref = appleIconLink.href;
      
      updateFavicon(testImage);
      
      // Apple icon should not be changed by updateFavicon
      expect(appleIconLink.href).toBe(initialHref);
    });

    test('resets to default icon when imageBase64 is null', () => {
      // First set a custom image
      const testImage = 'data:image/png;base64,test';
      updateFavicon(testImage);
      
      // Then reset to defaults
      updateFavicon(null);
      
      const iconLink = document.querySelector("link[rel='icon']");
      
      expect(iconLink.href).toContain('/favicon.ico');
    });

    test('creates icon element if it does not exist', () => {
      // Remove existing icon
      const existingIcon = document.querySelector("link[rel='icon']");
      existingIcon.remove();
      
      const testImage = 'data:image/png;base64,test';
      updateFavicon(testImage);
      
      const iconLink = document.querySelector("link[rel='icon']");
      expect(iconLink).not.toBeNull();
      expect(iconLink.href).toBe(testImage);
    });

    test('uses exact selectors to avoid matching wrong elements', () => {
      // Add a link with rel containing 'icon' but not exactly matching
      const otherLink = document.createElement('link');
      otherLink.rel = 'shortcut icon';
      otherLink.href = '/other.ico';
      document.head.insertBefore(otherLink, document.head.firstChild);
      
      const testImage = 'data:image/png;base64,test';
      updateFavicon(testImage);
      
      // The shortcut icon should not be affected
      const shortcutIcon = document.querySelector("link[rel='shortcut icon']");
      expect(shortcutIcon.href).toContain('/other.ico');
      
      // But the exact icon should be updated
      const iconLink = document.querySelector("link[rel='icon']");
      expect(iconLink.href).toBe(testImage);
    });

    test('updates Open Graph and Twitter meta tags with custom image', () => {
      const testImage = 'data:image/png;base64,customImage';
      
      updateFavicon(testImage);
      
      const ogImage = document.querySelector("meta[property='og:image']");
      const twitterImage = document.querySelector("meta[name='twitter:image']");
      
      expect(ogImage).not.toBeNull();
      expect(ogImage.getAttribute('content')).toBe(testImage);
      
      expect(twitterImage).not.toBeNull();
      expect(twitterImage.getAttribute('content')).toBe(testImage);
    });

    test('resets Open Graph and Twitter meta tags to default when imageBase64 is null', () => {
      updateFavicon(null);
      
      const ogImage = document.querySelector("meta[property='og:image']");
      const twitterImage = document.querySelector("meta[name='twitter:image']");
      
      expect(ogImage.getAttribute('content')).toContain('/logo512.png');
      expect(twitterImage.getAttribute('content')).toContain('/logo512.png');
    });

    test('creates Open Graph meta tag if it does not exist', () => {
      // Remove existing og:image
      const existingOgImage = document.querySelector("meta[property='og:image']");
      existingOgImage.remove();
      
      const testImage = 'data:image/png;base64,test';
      updateFavicon(testImage);
      
      const ogImage = document.querySelector("meta[property='og:image']");
      expect(ogImage).not.toBeNull();
      expect(ogImage.getAttribute('content')).toBe(testImage);
    });

    test('creates Twitter meta tag if it does not exist', () => {
      // Remove existing twitter:image
      const existingTwitterImage = document.querySelector("meta[name='twitter:image']");
      existingTwitterImage.remove();
      
      const testImage = 'data:image/png;base64,test';
      updateFavicon(testImage);
      
      const twitterImage = document.querySelector("meta[name='twitter:image']");
      expect(twitterImage).not.toBeNull();
      expect(twitterImage.getAttribute('content')).toBe(testImage);
    });
  });

  describe('updatePageTitle', () => {
    test('updates title with text and slogan', () => {
      updatePageTitle('MyRecipes', 'Best Recipes Ever');
      expect(document.title).toBe('MyRecipes - Best Recipes Ever');
    });

    test('uses default slogan when slogan is not provided', () => {
      updatePageTitle('MyRecipes', null);
      expect(document.title).toBe('MyRecipes - Unsere besten Momente');
    });

    test('uses default favicon text when text is not provided', () => {
      updatePageTitle(null, 'Custom Slogan');
      expect(document.title).toBe('brouBook - Custom Slogan');
    });

    test('uses both defaults when neither text nor slogan provided', () => {
      updatePageTitle(null, null);
      expect(document.title).toBe('brouBook - Unsere besten Momente');
    });
  });

  describe('updateAppLogo', () => {
    test('updates apple-touch-icon with custom base64 image', () => {
      const testImage = 'data:image/png;base64,appLogo';
      
      updateAppLogo(testImage);
      
      const appleIconLink = document.querySelector("link[rel='apple-touch-icon']");
      
      expect(appleIconLink).not.toBeNull();
      expect(appleIconLink.href).toBe(testImage);
    });

    test('resets to default apple-touch-icon when imageBase64 is null', () => {
      // First set a custom image
      const testImage = 'data:image/png;base64,test';
      updateAppLogo(testImage);
      
      // Then reset to defaults
      updateAppLogo(null);
      
      const appleIconLink = document.querySelector("link[rel='apple-touch-icon']");
      
      expect(appleIconLink.href).toContain('/logo192.png');
    });

    test('creates apple-touch-icon element if it does not exist', () => {
      // Remove existing apple-touch-icon
      const existingAppleIcon = document.querySelector("link[rel='apple-touch-icon']");
      existingAppleIcon.remove();
      
      const testImage = 'data:image/png;base64,test';
      updateAppLogo(testImage);
      
      const appleIconLink = document.querySelector("link[rel='apple-touch-icon']");
      expect(appleIconLink).not.toBeNull();
      expect(appleIconLink.href).toBe(testImage);
    });
  });

  describe('applyFaviconSettings', () => {
    test('applies custom favicon image and text from settings', async () => {
      const testFaviconImage = 'data:image/png;base64,favicon';
      const testAppLogoImage = 'data:image/png;base64,applogo';
      getSettings.mockResolvedValue({ faviconText: 'Custom Recipe Book', headerSlogan: 'Delicious Recipes' });
      getSettingsImages.mockResolvedValue({ faviconImage: testFaviconImage, appLogoImage: testAppLogoImage });

      await applyFaviconSettings();

      const iconLink = document.querySelector("link[rel='icon']");
      const appleIconLink = document.querySelector("link[rel='apple-touch-icon']");
      const ogImage = document.querySelector("meta[property='og:image']");
      const twitterImage = document.querySelector("meta[name='twitter:image']");
      
      expect(iconLink.href).toBe(testFaviconImage);
      expect(appleIconLink.href).toBe(testAppLogoImage);
      expect(ogImage.getAttribute('content')).toBe(testFaviconImage);
      expect(twitterImage.getAttribute('content')).toBe(testFaviconImage);
      expect(document.title).toBe('Custom Recipe Book - Delicious Recipes');
    });

    test('applies default icons when images are null', async () => {
      getSettings.mockResolvedValue({ faviconText: 'Custom Recipe Book', headerSlogan: 'Delicious Recipes' });
      getSettingsImages.mockResolvedValue({ faviconImage: null, appLogoImage: null, appLogoImageUrl: null });

      await applyFaviconSettings();

      const iconLink = document.querySelector("link[rel='icon']");
      const appleIconLink = document.querySelector("link[rel='apple-touch-icon']");
      const ogImage = document.querySelector("meta[property='og:image']");
      const twitterImage = document.querySelector("meta[name='twitter:image']");
      
      expect(iconLink.href).toContain('/favicon.ico');
      expect(appleIconLink.href).toContain('/logo192.png');
      expect(ogImage.getAttribute('content')).toContain('/logo512.png');
      expect(twitterImage.getAttribute('content')).toContain('/logo512.png');
      expect(document.title).toBe('Custom Recipe Book - Delicious Recipes');
    });

    test('schickt dem Service Worker Name und Logo, auch wenn es ihn beim ersten Besuch noch nicht gibt', async () => {
      getSettings.mockResolvedValue({ faviconText: 'Kochbuch', headerSlogan: 'Guten Appetit' });
      getSettingsImages.mockResolvedValue({ faviconImage: null, appLogoImage: 'data:image/png;base64,LOGO' });
      let bereit;
      navigator.serviceWorker = { controller: null, ready: new Promise((resolve) => { bereit = resolve; }) };

      await applyFaviconSettings();
      const active = { postMessage: jest.fn() };
      await act(async () => bereit({ active }));
      delete navigator.serviceWorker;

      expect(active.postMessage).toHaveBeenCalledWith({
        type: 'UPDATE_APP_SETTINGS',
        settings: { faviconText: 'Kochbuch', headerSlogan: 'Guten Appetit', appLogoImage: 'data:image/png;base64,LOGO' },
      });
    });

    test('uses defaults on error', async () => {
      erwarteMeldung('Error applying favicon settings: Error: Failed to get settings');
      getSettings.mockRejectedValue(new Error('Failed to get settings'));

      await applyFaviconSettings();

      expect(document.title).toBe('brouBook - Unsere besten Momente');
    });
  });
});
