// Looper for YouTube Configuration Constants
export const CONFIG = {
  // UI Configuration
  UI: {
    PANEL_OPACITY: 0.9,
    NOTIFICATION_DURATION: 3000, // 3 seconds in milliseconds
    FULLSCREEN_HIDE_DELAY: 2000, // 2 seconds delay before hiding UI in fullscreen
    Z_INDEX: {
      MAIN_PANEL: 10000,
      MODAL_OVERLAY: 20000,
      NOTIFICATIONS: 10001
    }
  },

  // Video Configuration
  VIDEO: {
    MIN_SECTION_DURATION: 0.1, // seconds
  },

  // Storage Configuration
  STORAGE: {
    SETTINGS_KEY: 'abLooperSettings',
    VIDEO_STATE_PREFIX: 'abLooper_',
    MAX_SECTIONS_PER_VIDEO: Number.MAX_SAFE_INTEGER,
    MAX_SONGS: Number.MAX_SAFE_INTEGER
  },

  // Default Settings
  DEFAULT_SETTINGS: {
    nudgeStep: 50,
    autoEnableOnMusic: true,
    showHotkeys: true,
    panelOpacity: 0.9,
    theme: 'auto',
    showAutoLoadNotifications: false,
    showSectionNotifications: false,
    autoLoadSavedSections: false,
    // Notifications
    notificationsEnabled: true,
    enabledNotificationTypes: ['sectionSaved', 'sectionDeleted', 'songDeleted'],
    // Review prompt state (synced)
    installTime: 0,
    hasRated: false,
    doNotAskReview: false,
    popupOpenCount: 0,
    lastReviewPromptTime: 0
  },

  // Notification Types for UI and filtering
  // Notification Types for UI and filtering
  NOTIFICATION_TYPES: {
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
  },

  // YouTube Selectors
  YOUTUBE: {
    VIDEO_SELECTOR: 'video',
    PROGRESS_BAR_SELECTORS: [
      '.ytp-progress-bar-container',
      '.ytp-progress-bar',
      '.html5-progress-bar-container',
      '.ytp-chrome-bottom',
      '.ytp-chrome-bottom .ytp-progress-bar-container',
      '.ytp-chrome-bottom .ytp-progress-bar',
      '[class*="progress-bar"]',
      '.ytp-progress-bar-padding'
    ],
    TITLE_SELECTORS: [
      'h1.ytd-video-primary-info-renderer',
      '.title.ytd-video-primary-info-renderer',
      '#container h1.title'
    ],
    
  },

  // Review & Rating Prompt configuration
  REVIEW: {
    MIN_POPUP_OPENS: 5,
    MIN_DAYS_SINCE_INSTALL: 3,
    REMIND_AFTER_DAYS: 7,
    // If you know your store slug, set a full URL here and include <EXTENSION_ID> placeholder
    // Example: 'https://chromewebstore.google.com/detail/looper-for-youtube/<EXTENSION_ID>'
    RATING_URL: 'https://chrome.google.com/webstore/detail/bicjdajgeelhacfmoadbnbkldleecgjl/reviews'
  },

  // Keyboard Shortcuts
  SHORTCUTS: {
    SET_POINT_A: 'KeyA',
    SET_POINT_B: 'KeyB',
    TOGGLE_LOOP: 'KeyL',
    CLEAR_POINTS: 'Backspace',
    NUDGE_A_BACK: 'ArrowUp',
    NUDGE_A_FORWARD: 'ArrowDown',
    NUDGE_B_BACK: 'ArrowLeft',
    NUDGE_B_FORWARD: 'ArrowRight'
  },

  // Messages
  MESSAGES: {
    SHOW_UI: 'SHOW_UI',
    HIDE_UI: 'HIDE_UI',
    AB_LOOPER_COMMAND: 'AB_LOOPER_COMMAND',
    AB_LOOPER_GET_STATUS: 'AB_LOOPER_GET_STATUS',
    GET_SETTINGS: 'GET_SETTINGS',
    SAVE_SETTINGS: 'SAVE_SETTINGS',
    GET_VIDEO_STATE: 'GET_VIDEO_STATE',
    SAVE_VIDEO_STATE: 'SAVE_VIDEO_STATE',
    UPDATE_SETTINGS: 'UPDATE_SETTINGS',
    GET_CURRENT_TIME: 'GET_CURRENT_TIME',
    SHOW_RATING_PROMPT: 'SHOW_RATING_PROMPT',
    OPEN_URL: 'OPEN_URL',
    SHOW_NOTIFICATION: 'SHOW_NOTIFICATION'
  },

  // Commands
  COMMANDS: {
    SET_POINT_A: 'SET_POINT_A',
    SET_POINT_B: 'SET_POINT_B',
    TOGGLE_LOOP: 'TOGGLE_LOOP',
    CLEAR_POINTS: 'CLEAR_POINTS',
    JUMP_TO_A: 'JUMP_TO_A',
    NUDGE_A: 'NUDGE_A',
    NUDGE_B: 'NUDGE_B'
  }
};

// CSS Classes
export const CSS_CLASSES = {
  MAIN_CONTAINER: 'ab-looper-container',
  PANEL: 'ab-panel',
  HEADER: 'ab-header',
  TITLE: 'ab-title',
  DRAG_HANDLE: 'ab-drag-handle',
  CLOSE_BTN: 'ab-close-btn',
  TIMES: 'ab-times',
  TIME_DISPLAY: 'ab-time-display',
  TIME_LABEL: 'ab-time-label',
  TIME_VALUE: 'ab-time-value',
  LOOP_STATUS: 'ab-loop-status',
  CONTROLS: 'ab-controls',
  CONTROLS_WIDE: 'ab-controls-wide',
  BUTTON: 'ab-button',
  NUDGE_CONTROLS: 'ab-nudge-controls',
  NUDGE_BTN: 'ab-nudge-btn',
  HOTKEYS: 'ab-hotkeys',
  SECTION_NAV: 'ab-section-navigation',
  CURRENT_SECTION: 'ab-current-section',
  NOTIFICATION: 'ab-notification',
  MODAL_OVERLAY: 'ab-modal-overlay',
  MODAL: 'ab-modal',
  TIMELINE_MARKERS: 'ab-looper-timeline-markers',
  MARKER: 'ab-looper-marker',
  MARKER_A: 'ab-looper-marker-a',
  MARKER_B: 'ab-looper-marker-b',
  LOOP_RANGE: 'ab-looper-range'
};

// Element IDs
export const ELEMENT_IDS = {
  MAIN_CONTAINER: 'ab-looper-container',
  TIME_A: 'ab-time-a',
  TIME_B: 'ab-time-b',
  LOOP_STATUS: 'ab-loop-status',
  CURRENT_SECTION: 'ab-current-section',
  CURRENT_SECTION_DISPLAY: 'ab-current-section-display',
  CURRENT_SECTION_NAME: 'ab-current-section-name',
  SECTION_COUNTER: 'ab-section-counter',
  SECTION_NAV: 'ab-section-nav',
  BTN_SET_A: 'ab-btn-set-a',
  BTN_SET_B: 'ab-btn-set-b',
  BTN_LOOP: 'ab-btn-loop',
  BTN_CLEAR: 'ab-btn-clear',
  BTN_JUMP_A: 'ab-btn-jump-a',
  BTN_SAVE_SECTION: 'ab-btn-save-section',
  BTN_SAVE_CHANGES: 'ab-btn-save-changes',
  BTN_PREV_SECTION: 'ab-btn-prev-section',
  BTN_PLAY_SECTION: 'ab-btn-play-section',
  BTN_NEXT_SECTION: 'ab-btn-next-section',
  BTN_DELETE_SECTION: 'ab-btn-delete-section',
  BTN_BROWSE_SECTIONS: 'ab-btn-browse-sections',
  NUDGE_A_MINUS: 'ab-nudge-a-minus',
  NUDGE_A_PLUS: 'ab-nudge-a-plus',
  NUDGE_B_MINUS: 'ab-nudge-b-minus',
  NUDGE_B_PLUS: 'ab-nudge-b-plus'
};

// Event Types
export const EVENT_TYPES = {
  YT_NAVIGATION_CHANGE: 'YT_NAVIGATION_CHANGE',
  YT_VIDEO_CHANGED: 'YT_VIDEO_CHANGED',
  YT_AD_STATE_CHANGED: 'YT_AD_STATE_CHANGED',
  YT_FULLSCREEN_CHANGED: 'YT_FULLSCREEN_CHANGED',
  YT_NAVIGATE_START: 'YT_NAVIGATE_START',
  YT_NAVIGATE_FINISH: 'YT_NAVIGATE_FINISH',
  YT_PLAYER_UPDATED: 'YT_PLAYER_UPDATED',
  AB_LOOPER_PAGE_EVENT: 'AB_LOOPER_PAGE_EVENT',
  AB_LOOPER_SHOW_UI: 'AB_LOOPER_SHOW_UI'
};
