// Looper for YouTube Popup Manager - Modular Version
import { CONFIG } from '../constants/config.js';
import { VERSION } from '../constants/version.js';
import { formatTime } from '../utils/helpers.js';
import { StorageManager } from '../managers/StorageManager.js';

/**
 * Manages the extension popup interface
 */
export class PopupManager {
  constructor() {
    this.currentTab = null;
    this.isYouTube = false;
    this.videoData = null;
    this.tipsExpanded = false;
    this.storageManager = new StorageManager();
    this.savedSongs = [];
    this.displayedSongsCount = 3; // Show first 3 songs by default
    
    this.init();
  }

  /**
   * Initialize popup
   */
  async init() {
    try {
      await this.getCurrentTab();
      this.setupEventListeners();
      this.setupUI();
      this.updateVersionLabels();
      await this.incrementPopupOpenCount();
      await this.maybeShowReviewPrompt();
      await this.loadVideoInfo();
      await this.loadSavedSongs();
      await this.loadSettings();
      this.updateStatus();
    } catch (error) {
      console.error('PopupManager: Initialization error:', error);
      this.updateStatus('Failed to initialize popup', 'error');
    }
  }

  /**
   * Update version labels in the popup
   */
  updateVersionLabels() {
    try {
      const badge = document.querySelector('.version-badge');
      if (badge) {
        badge.textContent = `v${VERSION}`;
      }

      const footer = document.querySelector('.footer');
      if (footer) {
        footer.textContent = `Looper for YouTube v${VERSION} • Loop & Save Sections`;
      }
    } catch (error) {
      // non-fatal
    }
  }

  /**
   * Increment popup open count for review logic
   */
  async incrementPopupOpenCount() {
    try {
      const settings = await this.storageManager.getSettings();
      settings.popupOpenCount = (settings.popupOpenCount || 0) + 1;
      await this.storageManager.saveSettings(settings);
    } catch (error) {
      // non-fatal
    }
  }

  /**
   * Decide whether to show a review prompt
   */
  async maybeShowReviewPrompt() {
    try {
      const settings = await this.storageManager.getSettings();
      if (settings.hasRated || settings.doNotAskReview) return;

      const opens = settings.popupOpenCount || 0;
      const now = Date.now();
      const installedDays = settings.installTime ? (now - settings.installTime) / (1000 * 60 * 60 * 24) : 0;
      const lastPromptDays = settings.lastReviewPromptTime ? (now - settings.lastReviewPromptTime) / (1000 * 60 * 60 * 24) : Infinity;

      const meetsOpenThreshold = opens >= CONFIG.REVIEW.MIN_POPUP_OPENS;
      const meetsInstallAge = installedDays >= CONFIG.REVIEW.MIN_DAYS_SINCE_INSTALL;
      const meetsRemindWindow = lastPromptDays >= CONFIG.REVIEW.REMIND_AFTER_DAYS;

      if (meetsOpenThreshold && meetsInstallAge && meetsRemindWindow) {
        // Prefer in-page modal experience on the YouTube tab
        try {
          if (this.currentTab && this.isYouTube) {
            const response = await chrome.runtime.sendMessage({
              type: 'SEND_MESSAGE_TO_TAB',
              tabId: this.currentTab.id,
              message: { type: CONFIG.MESSAGES.SHOW_RATING_PROMPT }
            });
            if (!response || !response.success) {
              this.renderReviewPrompt();
            }
          } else {
            this.renderReviewPrompt();
          }
        } catch (_) {
          this.renderReviewPrompt();
        }
        // update last prompt time
        settings.lastReviewPromptTime = now;
        await this.storageManager.saveSettings(settings);
      }
    } catch (error) {
      // non-fatal
    }
  }

  /**
   * Render an unobtrusive review prompt in the popup
   */
  renderReviewPrompt() {
    const container = document.getElementById('status');
    if (!container) return;

    const prompt = document.createElement('div');
    prompt.id = 'review-prompt';
    prompt.style.cssText = 'margin: 12px 0; padding: 10px 12px; border-left: 3px solid #1976d2; background: #f5f9ff; border-radius: 8px; display: flex; align-items: center; gap: 10px;';

    const emoji = document.createElement('span');
    emoji.textContent = '🙏';
    emoji.style.fontSize = '18px';

    const text = document.createElement('div');
    text.style.flex = '1';
    text.style.fontSize = '12px';
    text.style.color = '#1a1a1a';
    text.innerHTML = '<strong>Enjoying Looper?</strong> Please consider rating us — it really helps!';

    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.gap = '6px';

    const rateBtn = document.createElement('button');
    rateBtn.textContent = 'Rate ★★★★★';
    rateBtn.style.cssText = 'background:#1976d2;color:#fff;border:none;border-radius:6px;padding:6px 10px;font-size:12px;cursor:pointer;font-weight:600;';

    const laterBtn = document.createElement('button');
    laterBtn.textContent = 'Remind me later';
    laterBtn.style.cssText = 'background:#e0e0e0;color:#333;border:none;border-radius:6px;padding:6px 10px;font-size:12px;cursor:pointer;font-weight:600;';

    const neverBtn = document.createElement('button');
    neverBtn.textContent = "Don't ask again";
    neverBtn.style.cssText = 'background:transparent;color:#777;border:none;border-radius:6px;padding:6px 8px;font-size:11px;cursor:pointer;font-weight:600;text-decoration:underline;';

    actions.appendChild(rateBtn);
    actions.appendChild(laterBtn);
    actions.appendChild(neverBtn);

    prompt.appendChild(emoji);
    prompt.appendChild(text);
    prompt.appendChild(actions);

    // Insert prompt just after current status block
    container.parentElement?.insertBefore(prompt, container.nextSibling);

    rateBtn.addEventListener('click', async () => {
      try {
        const settings = await this.storageManager.getSettings();
        settings.hasRated = true;
        await this.storageManager.saveSettings(settings);
        this.openRatingPage();
        prompt.remove();
      } catch {}
    });

    laterBtn.addEventListener('click', async () => {
      try {
        const settings = await this.storageManager.getSettings();
        settings.lastReviewPromptTime = Date.now();
        await this.storageManager.saveSettings(settings);
        prompt.remove();
      } catch {}
    });

    neverBtn.addEventListener('click', async () => {
      try {
        const settings = await this.storageManager.getSettings();
        settings.doNotAskReview = true;
        await this.storageManager.saveSettings(settings);
        prompt.remove();
      } catch {}
    });
  }

  /**
   * Open the extension rating page
   */
  async openRatingPage() {
    try {
      const url = await this.getRatingUrl();
      if (url) {
        await chrome.tabs.create({ url });
      }
    } catch (error) {
      // non-fatal
    }
  }

  /**
   * Resolve rating URL for this extension
   */
  async getRatingUrl() {
    // If configured, prefer explicit URL
    if (CONFIG.REVIEW.RATING_URL) return CONFIG.REVIEW.RATING_URL;
    try {
      const manifest = chrome.runtime.getManifest?.();
      const extensionId = chrome.runtime.id;
      if (extensionId) {
        // Use Chrome Web Store detail page URL (works in Chrome)
        return `https://chrome.google.com/webstore/detail/${extensionId}`;
      }
    } catch {}
    return null;
  }

  /**
   * Get current active tab
   */
  async getCurrentTab() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      this.currentTab = tab;
      this.isYouTube = tab && this.isYouTubeURL(tab.url);
    } catch (error) {
      console.error('PopupManager: Error getting current tab:', error);
    }
  }

  /**
   * Check if URL is YouTube
   * @param {string} url - URL to check
   * @returns {boolean} True if YouTube
   */
  isYouTubeURL(url) {
    return url && (url.includes('youtube.com') || url.includes('music.youtube.com'));
  }

  /**
   * Setup UI based on current tab
   */
  setupUI() {
    const youtubeContent = document.getElementById('youtube-content');
    const notYoutubeContent = document.getElementById('not-youtube-content');
    
    if (this.isYouTube) {
      youtubeContent.style.display = 'block';
      notYoutubeContent.style.display = 'none';
    } else {
      youtubeContent.style.display = 'none';
      notYoutubeContent.style.display = 'block';
    }
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Main show widget button
    this.addClickListener('show-widget-btn', () => {
       
      this.showWidget();
    });
    
    // Removed debug-only upgrade modal test button
    
    // Quick action buttons
    this.addClickListener('quick-set-a', () => this.quickAction(CONFIG.COMMANDS.SET_POINT_A));
    this.addClickListener('quick-set-b', () => this.quickAction(CONFIG.COMMANDS.SET_POINT_B));
    this.addClickListener('quick-loop', () => this.quickAction(CONFIG.COMMANDS.TOGGLE_LOOP));
    this.addClickListener('quick-clear', () => this.quickAction(CONFIG.COMMANDS.CLEAR_POINTS));
    
    // Tips toggle
    this.addClickListener('toggle-tips', () => this.toggleTips());
    
        // Saved songs show more button
    this.addClickListener('show-more-songs', () => this.showMoreSongs());
    
    // Settings
    const toggleSettingsBtn = document.getElementById('toggle-settings');
    if (toggleSettingsBtn) {
      toggleSettingsBtn.addEventListener('click', () => this.toggleSettings());
    }
    const notificationsEnabled = document.getElementById('notifications-enabled');
    if (notificationsEnabled) {
      notificationsEnabled.addEventListener('change', async (e) => {
        await this.updateSetting('notificationsEnabled', e.target.checked);
        this.updateNotificationTypesVisibility();
      });
    }
  }

  /**
   * Add click listener helper
   * @param {string} elementId - Element ID
   * @param {Function} handler - Click handler
   */
  addClickListener(elementId, handler) {
    const element = document.getElementById(elementId);
    if (element) {
      element.addEventListener('click', handler);
       
    } else {
      console.error(`PopupManager: Element not found: ${elementId}`);
    }
  }

  /**
   * Load video information from content script
   */
  async loadVideoInfo() {
    if (!this.isYouTube || !this.currentTab) return;

    try {
      const response = await this.sendMessage({
        type: CONFIG.MESSAGES.AB_LOOPER_GET_STATUS
      });

      if (response && !response.error) {
        this.videoData = response;
        this.updateVideoInfo();
      }
    } catch (error) {
       
    }
  }

  /**
   * Update video information display
   */
  updateVideoInfo() {
    if (!this.videoData) return;

    const videoInfoEl = document.getElementById('video-info');
    const videoTitleEl = document.getElementById('video-title');
    const videoDurationEl = document.getElementById('video-duration');

    if (this.videoData.videoTitle && this.videoData.videoTitle !== 'Unknown Video') {
      videoTitleEl.textContent = this.videoData.videoTitle;
      videoInfoEl.style.display = 'block';

      // Show video duration if available
      if (this.videoData.duration) {
        videoDurationEl.textContent = '';
        const icon = document.createElement('span');
        icon.textContent = '⏱️ ';
        const duration = document.createElement('span');
        duration.textContent = formatTime(this.videoData.duration);
        videoDurationEl.appendChild(icon);
        videoDurationEl.appendChild(duration);
      }

      // Update status based on current state
      this.updateStatusFromVideoData();
    }
  }

  /**
   * Update status based on video data
   */
  updateStatusFromVideoData() {
    if (!this.videoData) return;

    const { pointA, pointB, isLooping, canLoop } = this.videoData;

    if (isLooping) {
      this.updateStatus('Currently looping active section', 'active');
    } else if (canLoop) {
      this.updateStatus('A-B points set, ready to loop', 'ready');
    } else if (pointA !== null || pointB !== null) {
      this.updateStatus('Partial A-B points set', 'ready');
    } else {
      this.updateStatus('Click above to start looping', 'ready');
    }


  }



  /**
   * Show widget on YouTube page
   */
  async showWidget() {
    if (!this.isYouTube || !this.currentTab) {
      this.updateStatus('Please open a YouTube video first', 'error');
      return;
    }

    try {
       
      
      // Use background script to send message to content script
      const response = await chrome.runtime.sendMessage({
        type: 'SHOW_UI_ON_ACTIVE_TAB'
      });
      
       

      if (response && response.success) {
        // Show quick actions after widget is shown
        const quickActions = document.getElementById('quick-actions');
        if (quickActions) {
          quickActions.style.display = 'grid';
        }



        this.updateStatus('Looper controls are now visible on the page!', 'active');

        // Update button text
        const showBtn = document.getElementById('show-widget-btn');
        if (showBtn) {
          showBtn.textContent = '✅ Controls Shown • Click again to refresh';
        }

        // Close the popup immediately after successful widget display
        window.close();
      } else {
        throw new Error(response?.error || 'Failed to show widget');
      }

    } catch (error) {
      console.error('PopupManager: Error showing widget:', error);
      this.updateStatus('Could not show widget. Please refresh the YouTube page.', 'error');
    }
  }

  /**
   * Perform quick action
   * @param {string} command - Command to execute
   */
  async quickAction(command) {
    if (!this.isYouTube || !this.currentTab) {
      this.updateStatus('Please open a YouTube video first', 'error');
      return;
    }

    try {
      // Use direct tab messaging for commands since they work
      await this.sendMessage({
        type: CONFIG.MESSAGES.AB_LOOPER_COMMAND,
        command: command
      });

      const actionMessages = {
        [CONFIG.COMMANDS.SET_POINT_A]: 'Point A set at current time',
        [CONFIG.COMMANDS.SET_POINT_B]: 'Point B set at current time',
        [CONFIG.COMMANDS.TOGGLE_LOOP]: 'Loop toggled',
        [CONFIG.COMMANDS.CLEAR_POINTS]: 'Points cleared'
      };

      this.updateStatus(actionMessages[command] || 'Action completed', 'active');

      // Refresh video info after action
      setTimeout(() => this.loadVideoInfo(), 500);

    } catch (error) {
      console.error('PopupManager: Error with quick action:', error);
      this.updateStatus('Action failed. Make sure widget is visible first.', 'error');
    }
  }

  /**
   * Send message to content script
   * @param {Object} message - Message to send
   * @returns {Promise} Response promise
   */
  async sendMessage(message) {
    if (!this.currentTab) {
      console.error('PopupManager: No active tab available');
      throw new Error('No active tab');
    }

     
    
    try {
      // Always use background script for reliable messaging
       
      const response = await chrome.runtime.sendMessage({
        type: 'SEND_MESSAGE_TO_TAB',
        tabId: this.currentTab.id,
        message: message
      });
       
      return response.response;
    } catch (error) {
      console.error('PopupManager: Error sending message:', error);
      throw error;
    }
  }

  /**
   * Toggle tips section
   */
  toggleTips() {
    const moreTips = document.getElementById('more-tips');
    const toggleBtn = document.getElementById('toggle-tips');

    if (!moreTips || !toggleBtn) return;

    this.tipsExpanded = !this.tipsExpanded;

    if (this.tipsExpanded) {
      moreTips.classList.add('expanded');
      toggleBtn.textContent = 'Show fewer tips';
    } else {
      moreTips.classList.remove('expanded');
      toggleBtn.textContent = 'Show more tips';
    }
  }

  /**
   * Show settings (placeholder for future implementation)
   */
  showSettings() {
     
    // Could open options page or inline settings
  }

  /**
   * Show upgrade message for free version song limit (disabled - unlimited songs now)
   */
  showUpgradeMessage() {
    // No limits anymore - this method does nothing
    console.log('PopupManager: Upgrade message disabled - unlimited songs available');
    return;
  }

  /**
   * Update status display
   * @param {string} message - Status message
   * @param {string} type - Status type ('ready', 'active', 'error')
   */
  updateStatus(message = 'Click above to start looping', type = 'ready') {
    const statusEl = document.getElementById('status');
    if (!statusEl) return;

    const indicators = {
      ready: { icon: '✅', color: '#4caf50', text: 'Ready' },
      active: { icon: '🔄', color: '#ff9800', text: 'Active' },
      error: { icon: '❌', color: '#f44336', text: 'Error' }
    };

    const indicator = indicators[type] || indicators.ready;

    statusEl.textContent = '';
    const indicatorSpan = document.createElement('span');
    indicatorSpan.className = `status-indicator ${type}`;
    const strongText = document.createElement('strong');
    strongText.textContent = indicator.text;
    const separator = document.createTextNode(' • ');
    const messageText = document.createTextNode(message);
    
    statusEl.appendChild(indicatorSpan);
    statusEl.appendChild(strongText);
    statusEl.appendChild(separator);
    statusEl.appendChild(messageText);

    // Update border color
    statusEl.style.borderLeftColor = indicator.color;
  }

  /**
   * Refresh popup data
   */
  async refresh() {
    await this.getCurrentTab();
    this.setupUI();
    await this.loadVideoInfo();
    this.updateStatus();
  }

  /**
   * Handle popup errors
   * @param {Error} error - Error object
   */
  handleError(error) {
    console.error('PopupManager: Error:', error);
    this.updateStatus('An error occurred', 'error');
  }

  /**
   * Load saved songs from storage
   */
  async loadSavedSongs() {
    try {
      this.savedSongs = await this.storageManager.getSavedSongs();
      this.renderSavedSongs();
    } catch (error) {
      console.error('PopupManager: Error loading saved songs:', error);
    }
  }

  /**
   * Render saved songs list
   */
  renderSavedSongs() {
    const savedSongsSection = document.getElementById('saved-songs-section');
    const savedSongsList = document.getElementById('saved-songs-list');
    const songsCount = document.getElementById('songs-count');
    const showMoreBtn = document.getElementById('show-more-songs');

    if (!savedSongsSection || !savedSongsList || !songsCount) return;

    // Always show the saved songs section
    savedSongsSection.style.display = 'block';

    // Update songs count (no limit now)
    songsCount.textContent = `${this.savedSongs.length} songs`;

    if (this.savedSongs.length > 0) {
      // Get songs to display (first N songs)
      const songsToDisplay = this.savedSongs.slice(0, this.displayedSongsCount);
      
      // Render songs safely
      savedSongsList.textContent = '';
      songsToDisplay.forEach(song => {
        const songElement = this.createSongItemElement(song);
        savedSongsList.appendChild(songElement);
      });
      
      // Show/hide "Show More" button
      if (this.savedSongs.length > this.displayedSongsCount) {
        showMoreBtn.style.display = 'block';
        showMoreBtn.textContent = `Show ${this.savedSongs.length - this.displayedSongsCount} More Songs`;
      } else {
        showMoreBtn.style.display = 'none';
      }

      // Add event listeners to song items
      this.attachSongEventListeners();
    } else {
      // Show empty state safely
      savedSongsList.textContent = '';
      const emptyState = this.createEmptySongsElement();
      savedSongsList.appendChild(emptyState);
      showMoreBtn.style.display = 'none';
    }
  }



  /**
   * Attach event listeners to song items
   */
  attachSongEventListeners() {
    const songItems = document.querySelectorAll('.song-item');
    const deleteButtons = document.querySelectorAll('.song-btn[data-action="delete"]');

    // Add click listeners for navigating to songs
    songItems.forEach(item => {
      item.addEventListener('click', (e) => {
        // Don't trigger if clicking on action buttons
        if (e.target.closest('.song-actions')) return;
        
        const url = item.dataset.url;
        if (url) {
          this.navigateToSong(url);
        }
      });
    });

    // Add click listeners for delete buttons
    deleteButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent song navigation
        const videoId = btn.dataset.videoId;
        if (videoId) {
          this.deleteSong(videoId);
        }
      });
    });
  }

  /**
   * Navigate to a saved song
   * @param {string} url - YouTube URL
   */
  async navigateToSong(url) {
    try {
      if (this.currentTab) {
        await chrome.tabs.update(this.currentTab.id, { url });
        window.close(); // Close popup after navigation
      }
    } catch (error) {
      console.error('PopupManager: Error navigating to song:', error);
      this.updateStatus('Failed to navigate to song', 'error');
    }
  }

  /**
   * Delete a saved song
   * @param {string} videoId - Video ID to delete
   */
  async deleteSong(videoId) {
    try {
      const success = await this.storageManager.deleteSavedSong(videoId);
      if (success) {
        // Remove from local array
        this.savedSongs = this.savedSongs.filter(song => song.videoId !== videoId);
        // Re-render the list
        this.renderSavedSongs();
        this.updateStatus('Song deleted successfully', 'ready');
        // Request in-page toast (respects settings on content side)
        try {
          await this.sendMessage({ type: CONFIG.MESSAGES.SHOW_NOTIFICATION, payload: { level: 'info', message: 'Song deleted', typeKey: 'songDeleted' } });
        } catch {}
      } else {
        this.updateStatus('Failed to delete song', 'error');
      }
    } catch (error) {
      console.error('PopupManager: Error deleting song:', error);
      this.updateStatus('Failed to delete song', 'error');
    }
  }

  /**
   * Show more songs
   */
  showMoreSongs() {
    this.displayedSongsCount = Math.min(this.displayedSongsCount + 3, this.savedSongs.length);
    this.renderSavedSongs();
  }

  /**
   * Save current video as a song
   * @param {Object} sectionData - Optional section data to include
   */
  async saveCurrentSong(sectionData = null) {
    if (!this.isYouTube || !this.videoData) {
      this.updateStatus('Please open a YouTube video first', 'error');
      return;
    }

    try {
      // No limit checks needed - unlimited songs allowed
      const existingSong = await this.storageManager.getSavedSong(this.videoData.videoId);

      const songData = {
        videoId: this.videoData.videoId,
        title: this.videoData.videoTitle || 'Unknown Video',
        duration: this.videoData.duration,
        url: this.currentTab.url,
        sections: sectionData ? [sectionData] : []
      };

      await this.storageManager.saveSong(songData);
      await this.loadSavedSongs(); // Refresh the list
      this.updateStatus('Song saved successfully!', 'ready');
      
    } catch (error) {
      console.error('PopupManager: Error saving song:', error);
      this.updateStatus(error.message || 'Failed to save song', 'error');
    }
  }

  /**
   * Toggle settings panel visibility
   */
  toggleSettings() {
    const settingsContent = document.getElementById('settings-content');
    const toggleButton = document.getElementById('toggle-settings');
    
    if (settingsContent.style.display === 'none') {
      settingsContent.style.display = 'block';
      toggleButton.textContent = 'Hide';
    } else {
      settingsContent.style.display = 'none';
      toggleButton.textContent = 'Show';
    }
  }

  /**
   * Update a setting
   * @param {string} key - Setting key
   * @param {boolean} value - Setting value
   */
  async updateSetting(key, value) {
    try {
      // Get current settings
      const settings = await this.storageManager.getSettings();
      
      // Update the setting
      settings[key] = value;
      
      // Save updated settings
      await this.storageManager.saveSettings(settings);
      
       
    } catch (error) {
      console.error('PopupManager: Error updating setting:', error);
    }
  }

  /**
   * Load and apply current settings
   */
  async loadSettings() {
    try {
      const settings = await this.storageManager.getSettings();
      
      // Apply settings to checkboxes
      // Notifications settings
      const notifToggle = document.getElementById('notifications-enabled');
      if (notifToggle) {
        notifToggle.checked = settings.notificationsEnabled === true;
      }
      await this.renderNotificationTypes(settings);
      this.updateNotificationTypesVisibility();
    } catch (error) {
      console.error('PopupManager: Error loading settings:', error);
    }
  }

  /**
   * Add change listener for checkboxes
   * @param {string} elementId - Element ID
   * @param {Function} callback - Callback function
   */
  addChangeListener(elementId, callback) {
    const element = document.getElementById(elementId);
    if (element) {
      element.addEventListener('change', (event) => {
        callback(event.target.checked);
      });
    }
  }

  /**
   * Render notification types as checkboxes
   */
  async renderNotificationTypes(settings) {
    const container = document.getElementById('notification-types');
    if (!container) return;
    container.textContent = '';
    try {
      // Pull enum from page context via CONFIG
      const types = {
        pointASet: 'Point A set',
        pointBSet: 'Point B set',
        pointsCleared: 'Points cleared',
        loopingEnabled: 'Looping enabled',
        loopingDisabled: 'Looping disabled',
        sectionSaved: 'Section saved',
        sectionLoaded: 'Section loaded (manual)',
        sectionActivated: 'Section activated',
        sectionDeleted: 'Section deleted',
        songDeleted: 'Song deleted'
      };
      const selected = Array.isArray(settings.enabledNotificationTypes) ? settings.enabledNotificationTypes : [];
      Object.entries(types).forEach(([key, label]) => {
        const id = `nt-${key}`;
        const wrapper = document.createElement('label');
        wrapper.className = 'setting-label';
        wrapper.style.cssText = 'font-size:12px;';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.id = id;
        cb.checked = selected.length === 0 ? true : selected.includes(key);
        cb.addEventListener('change', async (e) => this.handleNotificationTypeChange(key, e.target.checked));
        const text = document.createElement('span');
        text.className = 'setting-text';
        text.textContent = label;
        wrapper.appendChild(cb);
        wrapper.appendChild(text);
        container.appendChild(wrapper);
      });
    } catch (e) {
      // non-fatal
    }
  }

  /**
   * Handle changes to individual notification type selection
   */
  async handleNotificationTypeChange(typeKey, checked) {
    const settings = await this.storageManager.getSettings();
    let list = Array.isArray(settings.enabledNotificationTypes) ? [...settings.enabledNotificationTypes] : [];
    // Empty list means "all". If empty, initialize with all supported types first.
    if (list.length === 0) {
      list = ['pointASet','pointBSet','pointsCleared','loopingEnabled','loopingDisabled','sectionSaved','sectionLoaded','sectionActivated','sectionDeleted','songDeleted'];
    }
    if (checked && !list.includes(typeKey)) list.push(typeKey);
    if (!checked) list = list.filter(k => k !== typeKey);
    settings.enabledNotificationTypes = list;
    await this.storageManager.saveSettings(settings);
  }

  /**
   * Show/hide notification types based on global toggle
   */
  updateNotificationTypesVisibility() {
    const notifToggle = document.getElementById('notifications-enabled');
    const typesContainer = document.getElementById('notification-types-container');
    if (!notifToggle || !typesContainer) return;
    typesContainer.style.display = notifToggle.checked ? 'block' : 'none';
  }

  /**
   * Create song item element safely
   * @param {Object} song - Song object
   * @returns {HTMLElement} Song element
   */
  createSongItemElement(song) {
    const songItem = document.createElement('div');
    songItem.className = 'song-item';
    songItem.style.cssText = 'display: flex; align-items: center; padding: 12px 16px; border-bottom: 1px solid #f0f0f0; transition: background-color 0.2s ease; cursor: pointer;';
    
    // Add data attributes for event handling
    songItem.setAttribute('data-video-id', song.videoId);
    songItem.setAttribute('data-url', song.url);
    
    // Song info
    const songInfo = document.createElement('div');
    songInfo.className = 'song-info';
    songInfo.style.cssText = 'flex: 1; min-width: 0;';
    
    const songTitle = document.createElement('div');
    songTitle.className = 'song-title';
    songTitle.style.cssText = 'font-size: 13px; font-weight: 600; color: #1a1a1a; margin-bottom: 4px; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden;';
    songTitle.textContent = song.title;
    
    const songMeta = document.createElement('div');
    songMeta.className = 'song-meta';
    songMeta.style.cssText = 'display: flex; align-items: center; gap: 8px; font-size: 11px; color: #666;';
    
    // Add duration if available
    if (song.duration) {
      const duration = document.createElement('span');
      duration.textContent = `⏱️ ${formatTime(song.duration)}`;
      songMeta.appendChild(duration);
    }
    
    const sectionsCount = document.createElement('span');
    sectionsCount.className = 'sections-count';
    sectionsCount.style.cssText = 'background: #f0f0f0; padding: 2px 6px; border-radius: 8px; font-weight: 500;';
    sectionsCount.textContent = `${song.sections.length} section${song.sections.length !== 1 ? 's' : ''}`;
    
    songMeta.appendChild(sectionsCount);
    songInfo.appendChild(songTitle);
    songInfo.appendChild(songMeta);
    
    // Song actions
    const songActions = document.createElement('div');
    songActions.className = 'song-actions';
    songActions.style.cssText = 'display: flex; gap: 4px; margin-left: 8px;';
    
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'song-btn delete';
    deleteBtn.setAttribute('data-action', 'delete');
    deleteBtn.setAttribute('data-video-id', song.videoId);
    deleteBtn.title = 'Delete song';
    deleteBtn.style.cssText = 'background: none; border: 1px solid #e0e0e0; border-radius: 6px; padding: 6px 8px; font-size: 10px; cursor: pointer; transition: all 0.2s ease; font-weight: 500; color: #d32f2f; border-color: #ffcdd2;';
    deleteBtn.textContent = '🗑️';
    
    songActions.appendChild(deleteBtn);
    
    // Assemble song item
    songItem.appendChild(songInfo);
    songItem.appendChild(songActions);
    
    return songItem;
  }

  /**
   * Create empty songs element safely
   * @returns {HTMLElement} Empty state element
   */
  createEmptySongsElement() {
    const emptyState = document.createElement('div');
    emptyState.className = 'empty-songs';
    
    const icon = document.createElement('div');
    icon.className = 'empty-songs-icon';
    icon.style.cssText = 'font-size: 32px; margin-bottom: 8px; opacity: 0.5;';
    icon.textContent = '🎵';
    
    const message1 = document.createElement('div');
    message1.textContent = 'No saved songs yet';
    
    const message2 = document.createElement('div');
    message2.style.cssText = 'font-size: 11px; margin-top: 4px; color: #bbb;';
    message2.textContent = 'Songs are automatically saved when you set A-B points';
    
    emptyState.appendChild(icon);
    emptyState.appendChild(message1);
    emptyState.appendChild(message2);
    
    return emptyState;
  }

}

// Initialize popup when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  try {
    new PopupManager();
  } catch (error) {
    console.error('Failed to initialize PopupManager:', error);
  }
});
