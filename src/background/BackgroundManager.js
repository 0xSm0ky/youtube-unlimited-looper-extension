// Looper for YouTube Background Manager - Modular Version
import { CONFIG } from '../constants/config.js';

/**
 * Manages background service worker functionality
 */
export class BackgroundManager {
  constructor() {
    this.isInitialized = false;
    
    this.init();
  }

  /**
   * Initialize background manager
   */
  init() {
    try {
      this.setupInstallListener();
      this.setupActionListener();
      this.setupCommandListener();
      this.setupMessageListener();
      
      this.isInitialized = true;
       
    } catch (error) {
      console.error('BackgroundManager: Initialization error:', error);
    }
  }

  /**
   * Setup extension installation listener
   */
  setupInstallListener() {
    chrome.runtime.onInstalled.addListener((details) => {
       
      
      if (details.reason === 'install') {
        this.handleFirstInstall();
      } else if (details.reason === 'update') {
        this.handleUpdate(details.previousVersion);
      }
    });
  }

  /**
   * Handle first installation
   */
  async handleFirstInstall() {
    try {
      // Set default settings
      const settings = { ...CONFIG.DEFAULT_SETTINGS };
      // seed install time for review prompt logic
      settings.installTime = Date.now();
      await chrome.storage.sync.set({ 
        [CONFIG.STORAGE.SETTINGS_KEY]: settings 
      });
      
      // Open welcome page
      await chrome.tabs.create({
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
      });
      
       
    } catch (error) {
      console.error('BackgroundManager: Error during first install:', error);
    }
  }

  /**
   * Handle extension update
   * @param {string} previousVersion - Previous version number
   */
  async handleUpdate(previousVersion) {
     
    
    try {
      // Perform any migration tasks here
      await this.migrateData(previousVersion);

      // Ensure installTime exists for older users
      const result = await chrome.storage.sync.get([CONFIG.STORAGE.SETTINGS_KEY]);
      const settings = result[CONFIG.STORAGE.SETTINGS_KEY] || { ...CONFIG.DEFAULT_SETTINGS };
      if (!settings.installTime) {
        settings.installTime = Date.now();
        await chrome.storage.sync.set({ [CONFIG.STORAGE.SETTINGS_KEY]: settings });
      }
    } catch (error) {
      console.error('BackgroundManager: Error during update:', error);
    }
  }

  /**
   * Migrate data from previous versions
   * @param {string} previousVersion - Previous version number
   */
  async migrateData(previousVersion) {
    // Add migration logic here as needed
     
  }

  /**
   * Setup extension action (icon click) listener
   */
  setupActionListener() {
    if (chrome.action && chrome.action.onClicked) {
      chrome.action.onClicked.addListener((tab) => {
        if (this.isYouTubeTab(tab.url)) {
          this.handleActionClick(tab);
        }
      });
    }
  }

  /**
   * Handle action click
   * @param {Object} tab - Tab object
   */
  async handleActionClick(tab) {
    try {
      // Check if content script is ready before sending message
      const isReady = await this.checkContentScriptReady(tab.id);
      if (!isReady) {
        console.warn('BackgroundManager: Content script not ready on tab, attempting recovery:', tab.id);
        await this.handleContentScriptNotReady(tab.id);
        
        // Try one more time after recovery attempt
        const isReadyAfterRecovery = await this.checkContentScriptReady(tab.id);
        if (!isReadyAfterRecovery) {
          console.warn('BackgroundManager: Content script still not ready after recovery on tab:', tab.id);
          return;
        }
      }

      await chrome.tabs.sendMessage(tab.id, {
        type: CONFIG.MESSAGES.SHOW_UI
      });
    } catch (error) {
      console.error('BackgroundManager: Error handling action click:', error);
    }
  }

  /**
   * Setup keyboard command listener
   */
  setupCommandListener() {
    if (chrome.commands && chrome.commands.onCommand) {
      chrome.commands.onCommand.addListener((command) => {
        this.handleCommand(command);
      });
    }
  }

  /**
   * Handle keyboard command
   * @param {string} command - Command name
   */
  async handleCommand(command) {
     
    
    // Map Chrome extension command names to internal command constants
    const commandMap = {
      'set-point-a': CONFIG.COMMANDS.SET_POINT_A,
      'set-point-b': CONFIG.COMMANDS.SET_POINT_B,
      'toggle-loop': CONFIG.COMMANDS.TOGGLE_LOOP,
      'clear-points': CONFIG.COMMANDS.CLEAR_POINTS
    };
    
    const mappedCommand = commandMap[command] || command;
    
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab) {
        console.warn('BackgroundManager: No active tab for command:', command);
        return;
      }

      if (!this.isYouTubeTab(tab.url)) {
        console.warn('BackgroundManager: Command ignored - not on YouTube tab:', command);
        return;
      }

      // Check if content script is ready before sending command
      const isReady = await this.checkContentScriptReady(tab.id);
      if (!isReady) {
        console.warn('BackgroundManager: Content script not ready for command, attempting recovery:', command);
        await this.handleContentScriptNotReady(tab.id);
        
        // Try one more time after recovery attempt
        const isReadyAfterRecovery = await this.checkContentScriptReady(tab.id);
        if (!isReadyAfterRecovery) {
          console.warn('BackgroundManager: Content script still not ready after recovery for command:', command);
          return;
        }
      }

      await chrome.tabs.sendMessage(tab.id, {
        type: CONFIG.MESSAGES.AB_LOOPER_COMMAND,
        command: mappedCommand
      });
    } catch (error) {
      console.error('BackgroundManager: Error handling command:', error);
    }
  }

  /**
   * Setup message listener
   */
  setupMessageListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep message channel open for async responses
    });
  }

  /**
   * Handle runtime messages
   * @param {Object} message - Message object
   * @param {Object} sender - Sender object
   * @param {Function} sendResponse - Response callback
   */
  async handleMessage(message, sender, sendResponse) {
    try {
      switch (message.type) {
        case CONFIG.MESSAGES.GET_SETTINGS:
          await this.handleGetSettings(sendResponse);
          break;
          
        case CONFIG.MESSAGES.SAVE_SETTINGS:
          await this.handleSaveSettings(message.settings, sendResponse);
          break;
          
        case CONFIG.MESSAGES.GET_VIDEO_STATE:
          await this.handleGetVideoState(message.videoId, sendResponse);
          break;
          
        case CONFIG.MESSAGES.SAVE_VIDEO_STATE:
          await this.handleSaveVideoState(message.videoId, message.state, sendResponse);
          break;
          
        case CONFIG.MESSAGES.CLEAR_ALL_DATA:
          await this.handleClearAllData(sendResponse);
          break;
          
        case 'SHOW_UI_ON_ACTIVE_TAB':
          await this.handleShowUIOnActiveTab(sendResponse);
          break;
          
        case 'SEND_MESSAGE_TO_TAB':
          await this.handleSendMessageToTab(message.tabId, message.message, sendResponse);
          break;
        case CONFIG.MESSAGES.OPEN_URL:
          await this.handleOpenUrl(message.url, sendResponse);
          break;
          
        default:
           
          sendResponse({ error: 'Unknown message type' });
      }
    } catch (error) {
      console.error('BackgroundManager: Error handling message:', error);
      sendResponse({ error: error.message });
    }
  }

  /**
   * Handle get settings request
   * @param {Function} sendResponse - Response callback
   */
  async handleGetSettings(sendResponse) {
    try {
      const result = await chrome.storage.sync.get([CONFIG.STORAGE.SETTINGS_KEY]);
      const settings = result[CONFIG.STORAGE.SETTINGS_KEY] || CONFIG.DEFAULT_SETTINGS;
      sendResponse({ success: true, settings });
    } catch (error) {
      console.error('BackgroundManager: Error getting settings:', error);
      sendResponse({ error: error.message });
    }
  }

  /**
   * Handle save settings request
   * @param {Object} settings - Settings to save
   * @param {Function} sendResponse - Response callback
   */
  async handleSaveSettings(settings, sendResponse) {
    try {
      await chrome.storage.sync.set({ [CONFIG.STORAGE.SETTINGS_KEY]: settings });
      sendResponse({ success: true });
    } catch (error) {
      console.error('BackgroundManager: Error saving settings:', error);
      sendResponse({ error: error.message });
    }
  }

  /**
   * Handle get video state request
   * @param {string} videoId - Video ID
   * @param {Function} sendResponse - Response callback
   */
  async handleGetVideoState(videoId, sendResponse) {
    try {
      const key = `${CONFIG.STORAGE.VIDEO_STATE_PREFIX}${videoId}`;
      const result = await chrome.storage.local.get([key]);
      const state = result[key] || null;
      sendResponse({ success: true, state });
    } catch (error) {
      console.error('BackgroundManager: Error getting video state:', error);
      sendResponse({ error: error.message });
    }
  }

  /**
   * Handle save video state request
   * @param {string} videoId - Video ID
   * @param {Object} state - State to save
   * @param {Function} sendResponse - Response callback
   */
  async handleSaveVideoState(videoId, state, sendResponse) {
    try {
      const key = `${CONFIG.STORAGE.VIDEO_STATE_PREFIX}${videoId}`;
      await chrome.storage.local.set({ [key]: state });
      sendResponse({ success: true });
    } catch (error) {
      console.error('BackgroundManager: Error saving video state:', error);
      sendResponse({ error: error.message });
    }
  }

  /**
   * Handle clear all data request
   * @param {Function} sendResponse - Response callback
   */
  async handleClearAllData(sendResponse) {
    try {
      await chrome.storage.local.clear();
      sendResponse({ success: true });
    } catch (error) {
      console.error('BackgroundManager: Error clearing data:', error);
      sendResponse({ error: error.message });
    }
  }

  /**
   * Handle show UI on active tab request
   * @param {Function} sendResponse - Response callback
   */
  async handleShowUIOnActiveTab(sendResponse) {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab) {
        sendResponse({ error: 'No active tab found' });
        return;
      }

      if (!this.isYouTubeTab(tab.url)) {
        sendResponse({ error: 'Active tab is not a YouTube page' });
        return;
      }

      // Check if content script is ready before sending message
      const isReady = await this.checkContentScriptReady(tab.id);
      if (!isReady) {
        // Try to refresh the page to reload content script
        await this.handleContentScriptNotReady(tab.id);
        sendResponse({ error: 'Content script not ready. Please refresh the YouTube page.' });
        return;
      }

      await chrome.tabs.sendMessage(tab.id, {
        type: CONFIG.MESSAGES.SHOW_UI
      });
      sendResponse({ success: true });
    } catch (error) {
      console.error('BackgroundManager: Error showing UI on active tab:', error);
      sendResponse({ error: error.message });
    }
  }

  /**
   * Handle send message to tab request
   * @param {number} tabId - Tab ID
   * @param {Object} message - Message to send
   * @param {Function} sendResponse - Response callback
   */
  async handleSendMessageToTab(tabId, message, sendResponse) {
    try {
      // Resolve target tab: if tabId is not provided, use active tab
      let targetTabId = tabId;
      if (typeof targetTabId !== 'number') {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab) throw new Error('No active tab');
        targetTabId = tab.id;
      }
      if (!message) throw new Error('No message to send');

      // Check if content script is ready before sending message
      const isReady = await this.checkContentScriptReady(targetTabId);
      if (!isReady) {
        await this.handleContentScriptNotReady(targetTabId);
        throw new Error('Content script not ready. Please refresh the YouTube page.');
      }

      const response = await chrome.tabs.sendMessage(targetTabId, message);
      
      sendResponse({ success: true, response });
    } catch (error) {
      console.error('BackgroundManager: Error sending message to tab:', error);
      sendResponse({ error: error.message });
    }
  }

  /**
   * Open a URL in a new tab
   */
  async handleOpenUrl(url, sendResponse) {
    try {
      if (!url) throw new Error('No URL provided');
      await chrome.tabs.create({ url });
      sendResponse({ success: true });
    } catch (error) {
      console.error('BackgroundManager: Error opening URL:', error);
      sendResponse({ error: error.message });
    }
  }

  /**
   * Check if URL is YouTube
   * @param {string} url - URL to check
   * @returns {boolean} True if YouTube
   */
  isYouTubeTab(url) {
    return url && (url.includes('youtube.com') || url.includes('music.youtube.com'));
  }

  /**
   * Check if content script is ready on a tab
   * @param {number} tabId - Tab ID to check
   * @returns {Promise<boolean>} True if content script is ready
   */
  async checkContentScriptReady(tabId) {
    try {
      // Try to ping the content script
      const response = await chrome.tabs.sendMessage(tabId, {
        type: 'PING'
      });
      return response && response.ready === true;
    } catch (error) {
      // If we can't reach the content script, try to inject it
      try {
        await this.injectContentScript(tabId);
        // Wait a moment for injection to complete
        await new Promise(resolve => setTimeout(resolve, 100));
        // Try ping again
        const response = await chrome.tabs.sendMessage(tabId, {
          type: 'PING'
        });
        return response && response.ready === true;
      } catch (injectError) {
        console.warn('BackgroundManager: Could not inject content script:', injectError);
        return false;
      }
    }
  }

  /**
   * Inject content script into a tab
   * @param {number} tabId - Tab ID to inject into
   */
  async injectContentScript(tabId) {
    try {
      // Check if tab is valid and on YouTube
      const tab = await chrome.tabs.get(tabId);
      if (!tab || !this.isYouTubeTab(tab.url)) {
        throw new Error('Tab is not a YouTube page');
      }

      // Check if tab is ready for injection (not loading)
      if (tab.status === 'loading') {
        throw new Error('Tab is still loading, please wait');
      }

      // Inject the content script
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['src/content-new.js']
      });
    } catch (error) {
      console.error('BackgroundManager: Error injecting content script:', error);
      throw error;
    }
  }

  /**
   * Handle content script not ready situation
   * @param {number} tabId - Tab ID where content script is not ready
   */
  async handleContentScriptNotReady(tabId) {
    try {
      console.warn(`BackgroundManager: Content script not ready on tab ${tabId}, attempting recovery...`);
      
      // Try to inject content script as a recovery mechanism
      await this.injectContentScript(tabId);
      
      // Wait a moment for the injection to complete
      await new Promise(resolve => setTimeout(resolve, 200));
      
    } catch (error) {
      console.error('BackgroundManager: Content script recovery failed:', error);
    }
  }

  /**
   * Get storage usage info
   * @returns {Object} Storage usage information
   */
  async getStorageInfo() {
    try {
      const usage = await chrome.storage.local.getBytesInUse();
      const quota = chrome.storage.local.QUOTA_BYTES || 5242880; // 5MB default
      
      return {
        used: usage,
        quota: quota,
        percentage: Math.round((usage / quota) * 100)
      };
    } catch (error) {
      console.error('BackgroundManager: Error getting storage info:', error);
      return { used: 0, quota: 5242880, percentage: 0 };
    }
  }
}

// Initialize background manager
new BackgroundManager();
