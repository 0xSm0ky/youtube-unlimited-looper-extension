// Looper for YouTube — Loop & Save Sections - New Modular Content Script

// Prevent multiple instances
if (window.abLooperContentScriptLoaded) {
  // Content script already loaded, skipping...
} else {
  window.abLooperContentScriptLoaded = true;
  
  // Lazy-load ABLooper only on demand
  let abLooperInstance = null;
  let isInitializing = false;

  async function initializeABLooper() {
    if (abLooperInstance || isInitializing) {
      return abLooperInstance;
    }
    isInitializing = true;
    try {
      const { ABLooper } = await import('./core/ABLooper.js');
      abLooperInstance = new ABLooper();
      console.log('ABLooper: Content script initialized successfully');
      return abLooperInstance;
    } catch (error) {
      console.error('ABLooper: Failed to initialize:', error);
      return null;
    } finally {
      isInitializing = false;
    }
  }

  // Handle extension messages
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    // Handle ping messages immediately to check if content script is ready
    if (message && message.type === 'PING') {
      sendResponse({ ready: true });
      return true;
    }

    // Only initialize on explicit UI show or command actions
    if (!abLooperInstance) {
      if (message && (message.type === 'SHOW_UI' || message.type === 'AB_LOOPER_COMMAND' || message.type === 'SHOW_RATING_PROMPT')) {
        initializeABLooper().then(() => {
          if (!abLooperInstance) {
            sendResponse({ error: 'Failed to initialize ABLooper' });
            return;
          }
          if (message.type === 'SHOW_RATING_PROMPT' && abLooperInstance.modalSystem) {
            abLooperInstance.modalSystem.showRatingModal();
            sendResponse({ success: true });
          } else {
            abLooperInstance.handleMessage(message, sendResponse);
          }
        });
        return true;
      }
      // For lightweight status/time queries, avoid initializing
      if (message && (message.type === 'GET_CURRENT_TIME' || message.type === 'AB_LOOPER_GET_STATUS')) {
        try {
          const video = document.querySelector('video');
          if (message.type === 'GET_CURRENT_TIME') {
            sendResponse({ currentTime: video ? video.currentTime : null, duration: video ? video.duration : null });
          } else {
            sendResponse({
              videoTitle: document.title || 'Unknown Video',
              duration: video ? video.duration : null,
              currentTime: video ? video.currentTime : null,
              // Minimal neutral state so popup stays passive until user opens UI
              videoId: null,
              pointA: null,
              pointB: null,
              isLooping: false,
              canLoop: false,
              savedSections: 0,
              currentSectionIndex: -1,
              currentSection: null,
              hasUnsavedSection: false,
              settings: {}
            });
          }
        } catch (e) {
          sendResponse({ error: e.message });
        }
        return true;
      }
      // Other messages without explicit activation: ignore until user opens UI
      sendResponse({ error: 'ABLooper not initialized' });
      return false;
    }

    try {
      if (message && message.type === 'SHOW_RATING_PROMPT' && abLooperInstance.modalSystem) {
        abLooperInstance.modalSystem.showRatingModal();
        sendResponse({ success: true });
        return true;
      }
      abLooperInstance.handleMessage(message, sendResponse);
      return true; // Keep message channel open for async responses
    } catch (error) {
      console.error('ABLooper: Error handling message:', error);
      sendResponse({ error: error.message });
      return false;
    }
  });

  // Cleanup on page hide (better for back/forward cache)
  window.addEventListener('pagehide', async () => {
    if (abLooperInstance) {
      await abLooperInstance.destroy();
    }
  });

  // Content script setup complete
  console.log('ABLooper: Content script loaded and ready');
}
