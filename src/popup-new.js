// Looper for YouTube Popup - New Modular Version

// Simple fallback popup functionality
function setupSimplePopup() {
  // Add click handler for show widget button
  const showWidgetBtn = document.getElementById('show-widget-btn');
  if (showWidgetBtn) {
    showWidgetBtn.addEventListener('click', async () => {
      try {
        // Get active tab
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        if (!tab) {
          console.error('No active tab found');
          return;
        }
        
        // Send message to show UI
        const response = await chrome.tabs.sendMessage(tab.id, { type: 'SHOW_UI' });
        
        // Update button text
        showWidgetBtn.textContent = '✅ Controls Shown';
        
        // Close the popup immediately after successful widget display
        window.close();
        
      } catch (error) {
        console.error('Error showing widget:', error);
        showWidgetBtn.textContent = '❌ Error - Try refreshing page';
      }
    });
  } else {
    console.error('Show widget button not found');
  }
}

// Initialize PopupManager when DOM is ready
async function initializePopup() {
  try {
    // Wait a bit for DOM to be fully ready
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const { PopupManager } = await import('./popup/PopupManager.js');
    const popupManager = new PopupManager();
    
    
  } catch (error) {
    console.error('PopupManager: Failed to initialize:', error);
    setupSimplePopup();
  }
}

// Initialize based on document state
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializePopup);
} else {
  initializePopup();
}
