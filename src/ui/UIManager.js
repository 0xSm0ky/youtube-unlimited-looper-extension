// Looper for YouTube UI Manager
import { CONFIG, CSS_CLASSES, ELEMENT_IDS } from '../constants/config.js';
import { formatTime, clampToViewport, prefersReducedMotion } from '../utils/helpers.js';

/**
 * Manages all UI creation, updates, and interactions for the Looper for YouTube
 */
export class UIManager {
  constructor(stateManager) {
    this.stateManager = stateManager;
    this.container = null;
    this.isDragging = false;
    this.dragOffset = { x: 0, y: 0 };
    this.isVisible = false;
    
    // Bind methods
    this.handleDrag = this.handleDrag.bind(this);
    this.handleDragEnd = this.handleDragEnd.bind(this);
    
    // Listen to state changes
    this.setupStateListeners();
  }

  /**
   * Setup listeners for state changes
   */
  setupStateListeners() {
    this.stateManager.on('pointAChanged', () => {
      this.updateTimeDisplays();
      this.updateButtons();
    });
    this.stateManager.on('pointBChanged', () => {
      this.updateTimeDisplays();
      this.updateButtons();
    });
    this.stateManager.on('pointsCleared', () => {
      this.updateTimeDisplays();
      this.updateButtons();
      this.updateLoopStatus();
      this.updateCurrentSection();
    });
    this.stateManager.on('loopingToggled', () => this.updateLoopStatus());
    this.stateManager.on('loopingStarted', () => this.updateLoopStatus());
    this.stateManager.on('loopingStopped', () => this.updateLoopStatus());
    this.stateManager.on('sectionLoaded', () => {
      this.updateCurrentSection();
      this.updateSectionNavigation();
      this.updateTimeDisplays();
      this.updateButtons();
    });
    this.stateManager.on('sectionActivated', () => {
      this.updateCurrentSection();
      this.updateSectionNavigation();
      this.updateTimeDisplays();
      this.updateButtons();
      this.updateLoopStatus();
    });
    this.stateManager.on('sectionSaved', () => {
       
      this.updateCurrentSection();
      this.updateSectionNavigation();
    });
    this.stateManager.on('sectionDeleted', () => {
       
      this.updateCurrentSection();
      this.updateSectionNavigation();
    });
    this.stateManager.on('settingsChanged', () => this.updateSettings());
    this.stateManager.on('videoInitialized', () => {
       
      this.updateUI();
      // Force refresh section navigation to ensure it shows current state
      this.updateSectionNavigation();
    });
    this.stateManager.on('videoStateLoaded', () => {
       
      this.updateSectionNavigation();
    });
    this.stateManager.on('videoStateSaved', () => {
       
      this.updateSectionNavigation();
    });
    this.stateManager.on('legacyStateRestored', () => {
       
      this.updateSectionNavigation();
    });
  }

  /**
   * Create the main UI
   */
  createUI() {
    try {
      this.removeUI();
      
      this.container = document.createElement('div');
      this.container.id = ELEMENT_IDS.MAIN_CONTAINER;
      this.container.className = CSS_CLASSES.MAIN_CONTAINER;
      this.container.style.display = 'none';
      this.container.insertAdjacentHTML('beforeend', this.generateMainHTML());
      
      if (!document.body) {
        console.error('UIManager: document.body not available');
        return null;
      }
      
      document.body.appendChild(this.container);
      
      this.setupEventListeners();
      this.setupDragging();
      this.updateUI();
      
       

      return this.container;
    } catch (error) {
      console.error('UIManager: Error creating UI:', error);
      return null;
    }
  }

  /**
   * Generate main UI HTML
   * @returns {string} HTML string
   */
  generateMainHTML() {
    const settings = this.stateManager.settings;
    
    return `
      <div class="${CSS_CLASSES.PANEL}" role="dialog" aria-label="Looper for YouTube Controls">
        ${this.generateHeaderHTML()}
        ${this.generateCurrentSectionHTML()}
        ${this.generateTimeDisplayHTML()}
        ${this.generateLoopStatusHTML()}
        ${this.generateMainControlsHTML()}
        ${this.generateWideControlsHTML()}
        ${this.generateSectionNavigationHTML()}
        ${this.generateSecondWideControlsHTML()}
        ${this.generateNudgeControlsHTML()}
        ${settings.showHotkeys ? this.generateHotkeysHTML() : ''}
      </div>
    `;
  }

  /**
   * Generate header HTML
   * @returns {string} HTML string
   */
  generateHeaderHTML() {
    return `
      <div class="${CSS_CLASSES.HEADER}">
        <div class="${CSS_CLASSES.TITLE}">
          <img src="${chrome.runtime.getURL('icons/icon128.png')}" alt="Looper for YouTube" style="width: 20px; height: 20px; vertical-align: middle; margin-right: 8px;">
          Looper for YouTube
        </div>
        <div class="${CSS_CLASSES.DRAG_HANDLE}" title="Drag to move" aria-label="Drag to reposition panel">
          ⋮⋮
        </div>
        <div class="${CSS_CLASSES.CLOSE_BTN}" title="Close panel" aria-label="Close Looper for YouTube panel">
          ✕
        </div>
      </div>
    `;
  }

  /**
   * Generate current section display HTML
   * @returns {string} HTML string
   */
  generateCurrentSectionHTML() {
    return `
      <div class="${CSS_CLASSES.CURRENT_SECTION}" id="${ELEMENT_IDS.CURRENT_SECTION}">
        <span class="section-label">Now Playing</span>
        <span class="section-name" id="${ELEMENT_IDS.CURRENT_SECTION_DISPLAY}">No section active</span>
      </div>
    `;
  }

  /**
   * Generate time display HTML
   * @returns {string} HTML string
   */
  generateTimeDisplayHTML() {
    return `
      <div class="${CSS_CLASSES.TIMES}">
        <div class="${CSS_CLASSES.TIME_DISPLAY}">
          <span class="${CSS_CLASSES.TIME_LABEL}">POINT A</span>
          <span class="${CSS_CLASSES.TIME_VALUE} unset" id="${ELEMENT_IDS.TIME_A}">--:--</span>
        </div>
        <div class="${CSS_CLASSES.TIME_DISPLAY}">
          <span class="${CSS_CLASSES.TIME_LABEL}">POINT B</span>
          <span class="${CSS_CLASSES.TIME_VALUE} unset" id="${ELEMENT_IDS.TIME_B}">--:--</span>
        </div>
      </div>
    `;
  }

  /**
   * Generate loop status HTML
   * @returns {string} HTML string
   */
  generateLoopStatusHTML() {
    return `
      <div class="${CSS_CLASSES.LOOP_STATUS} inactive" id="${ELEMENT_IDS.LOOP_STATUS}">
        Loop Disabled
      </div>
    `;
  }

  /**
   * Generate main controls HTML
   * @returns {string} HTML string
   */
  generateMainControlsHTML() {
    const modKey = navigator.platform.toLowerCase().includes('mac') ? 'Option' : 'Alt';
    return `
      <div class="${CSS_CLASSES.CONTROLS}">
        <button class="${CSS_CLASSES.BUTTON}" id="${ELEMENT_IDS.BTN_SET_A}" title="Set point A (${modKey}+A)">
          Set A
        </button>
        <button class="${CSS_CLASSES.BUTTON}" id="${ELEMENT_IDS.BTN_SET_B}" title="Set point B (${modKey}+B)">
          Set B
        </button>
        <button class="${CSS_CLASSES.BUTTON} primary" id="${ELEMENT_IDS.BTN_LOOP}" title="Toggle loop (${modKey}+L)" disabled>
          Loop
        </button>
      </div>
    `;
  }

  /**
   * Generate wide controls HTML
   * @returns {string} HTML string
   */
  generateWideControlsHTML() {
    return `
      <div class="${CSS_CLASSES.CONTROLS_WIDE}">
        <button class="${CSS_CLASSES.BUTTON}" id="${ELEMENT_IDS.BTN_SAVE_SECTION}" title="Save current A-B points as named section to song library" disabled>
          💾 Save Section
        </button>
        <button class="${CSS_CLASSES.BUTTON} success" id="${ELEMENT_IDS.BTN_SAVE_CHANGES}" title="Save changes to the current section" style="display:none;">
          💾 Save Changes
        </button>
        <button class="${CSS_CLASSES.BUTTON}" id="${ELEMENT_IDS.BTN_JUMP_A}" title="Jump to point A" disabled>
          Jump to A
        </button>
      </div>
      <div class="${CSS_CLASSES.CONTROLS_WIDE}">
        <button class="${CSS_CLASSES.BUTTON}" id="btn-create-new-section" title="Create new section with current A-B points">
          ➕ Create New Section
        </button>
        <button class="${CSS_CLASSES.BUTTON}" id="${ELEMENT_IDS.BTN_BROWSE_SECTIONS}" title="Browse all saved sections">
          📋 Browse Sections
        </button>
      </div>
    `;
  }

  /**
   * Generate section navigation HTML
   * @returns {string} HTML string
   */
  generateSectionNavigationHTML() {
    const savedSections = this.stateManager.savedSections;
    const currentIndex = this.stateManager.currentSectionIndex;
    

    
    let sectionName = 'No section selected';
    let sectionCounter = '0/0';
    
    if (savedSections.length > 0) {
      if (currentIndex >= 0) {
        const currentSection = savedSections[currentIndex];
        sectionName = currentSection.name;
        sectionCounter = `${currentIndex + 1}/${savedSections.length}`;
      } else {
        // No section selected but sections exist
        const firstSection = savedSections[0];
        sectionName = `${firstSection.name} (Click ▶️ to play)`;
        sectionCounter = `1/${savedSections.length}`;
      }
    } else {
      sectionName = 'Save loops to switch between';
      sectionCounter = '0/0';
    }
    
    return `
      <div class="${CSS_CLASSES.SECTION_NAV}" id="${ELEMENT_IDS.SECTION_NAV}" style="display: block;">
        <div class="ab-section-info">
          <span class="ab-section-name" id="${ELEMENT_IDS.CURRENT_SECTION_NAME}">${sectionName}</span>
          <span class="ab-section-counter" id="${ELEMENT_IDS.SECTION_COUNTER}">${sectionCounter}</span>
        </div>
        <div class="ab-nav-controls">
          <button class="ab-nav-btn" id="${ELEMENT_IDS.BTN_PREV_SECTION}" title="Previous saved section">
            <img src="${chrome.runtime.getURL('icons/prev.svg')}" alt="Previous" width="16" height="16">
          </button>
          <button class="ab-nav-btn" id="${ELEMENT_IDS.BTN_PLAY_SECTION}" title="Play/Activate current section">
            <img src="${chrome.runtime.getURL('icons/play.svg')}" alt="Play" width="16" height="16">
          </button>
          <button class="ab-nav-btn" id="${ELEMENT_IDS.BTN_NEXT_SECTION}" title="Next saved section">
            <img src="${chrome.runtime.getURL('icons/next.svg')}" alt="Next" width="16" height="16">
          </button>
          <button class="ab-nav-btn" id="${ELEMENT_IDS.BTN_DELETE_SECTION}" title="Delete current section">
            <img src="${chrome.runtime.getURL('icons/delete.svg')}" alt="Delete" width="16" height="16">
          </button>
        </div>
      </div>
    `;
  }

  /**
   * Generate second wide controls HTML
   * @returns {string} HTML string
   */
  generateSecondWideControlsHTML() {
    return `
      <div class="${CSS_CLASSES.CONTROLS_WIDE}">
        <button class="${CSS_CLASSES.BUTTON} danger" id="${ELEMENT_IDS.BTN_CLEAR}" title="Clear current A-B points (${navigator.platform.toLowerCase().includes('mac') ? 'Option' : 'Alt'}+Backspace)">
          Clear Current
        </button>
      </div>
    `;
  }

  /**
   * Generate nudge controls HTML
   * @returns {string} HTML string
   */
  generateNudgeControlsHTML() {
    return `
      <div class="${CSS_CLASSES.NUDGE_CONTROLS}">
        <button class="${CSS_CLASSES.NUDGE_BTN}" id="${ELEMENT_IDS.NUDGE_A_MINUS}" title="Nudge A back 50ms (Alt+Shift+↑)">A-</button>
        <button class="${CSS_CLASSES.NUDGE_BTN}" id="${ELEMENT_IDS.NUDGE_A_PLUS}" title="Nudge A forward 50ms (Alt+Shift+↓)">A+</button>
        <button class="${CSS_CLASSES.NUDGE_BTN}" id="${ELEMENT_IDS.NUDGE_B_MINUS}" title="Nudge B back 50ms (Alt+Shift+←)">B-</button>
        <button class="${CSS_CLASSES.NUDGE_BTN}" id="${ELEMENT_IDS.NUDGE_B_PLUS}" title="Nudge B forward 50ms (Alt+Shift+→)">B+</button>
      </div>
    `;
  }

  /**
   * Generate hotkeys HTML
   * @returns {string} HTML string
   */
  generateHotkeysHTML() {
    const modKey = navigator.platform.toLowerCase().includes('mac') ? 'Option' : 'Alt';
    return `
      <div class="${CSS_CLASSES.HOTKEYS}">
        ${modKey}+A: Set A | ${modKey}+B: Set B | ${modKey}+L: Loop | ${modKey}+⌫: Clear
      </div>
    `;
  }

  /**
   * Setup event listeners for UI elements
   */
  setupEventListeners() {
    if (!this.container) return;

    // Main control buttons
    this.addClickListener(ELEMENT_IDS.BTN_SET_A, () => this.emit('SET_POINT_A'));
    this.addClickListener(ELEMENT_IDS.BTN_SET_B, () => this.emit('SET_POINT_B'));
    this.addClickListener(ELEMENT_IDS.BTN_LOOP, () => this.emit('TOGGLE_LOOP'));
    this.addClickListener(ELEMENT_IDS.BTN_CLEAR, () => this.emit('CLEAR_POINTS'));
    this.addClickListener(ELEMENT_IDS.BTN_JUMP_A, () => this.emit('JUMP_TO_A'));

    // Section controls
    this.addClickListener(ELEMENT_IDS.BTN_SAVE_SECTION, () => this.emit('saveSectionToSong'));
    this.addClickListener(ELEMENT_IDS.BTN_PREV_SECTION, () => this.emit('previousSection'));
    this.addClickListener(ELEMENT_IDS.BTN_PLAY_SECTION, () => this.emit('playSection'));
    this.addClickListener(ELEMENT_IDS.BTN_NEXT_SECTION, () => this.emit('nextSection'));
    this.addClickListener(ELEMENT_IDS.BTN_DELETE_SECTION, () => this.emit('deleteSection'));
    this.addClickListener(ELEMENT_IDS.BTN_BROWSE_SECTIONS, () => this.emit('browseSections'));
    this.addClickListener(ELEMENT_IDS.BTN_SAVE_CHANGES, () => this.emit('saveSectionChanges'));
    
    // New section control
    this.addClickListener('btn-create-new-section', () => this.emit('createNewSection'));

    // Nudge controls
    this.addClickListener(ELEMENT_IDS.NUDGE_A_MINUS, () => {
       
      this.emit('nudgeA', -1);
    });
    this.addClickListener(ELEMENT_IDS.NUDGE_A_PLUS, () => {
       
      this.emit('nudgeA', 1);
    });
    this.addClickListener(ELEMENT_IDS.NUDGE_B_MINUS, () => {
       
      this.emit('nudgeB', -1);
    });
    this.addClickListener(ELEMENT_IDS.NUDGE_B_PLUS, () => {
       
      this.emit('nudgeB', 1);
    });

    // Close button
    this.addClickListener(CSS_CLASSES.CLOSE_BTN, () => this.hide(), true);
  }

  /**
   * Add click listener helper
   * @param {string} elementId - Element ID or class
   * @param {Function} handler - Click handler
   * @param {boolean} isClass - Whether elementId is a class name
   */
  addClickListener(elementId, handler, isClass = false) {
    const selector = isClass ? `.${elementId}` : `#${elementId}`;
    const element = this.container.querySelector(selector);
    if (element) {
      element.addEventListener('click', handler);
    }
  }

  /**
   * Setup dragging functionality
   */
  setupDragging() {
    if (!this.container) return;

    const dragHandle = this.container.querySelector(`.${CSS_CLASSES.DRAG_HANDLE}`);
    if (!dragHandle) return;

    dragHandle.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      const rect = this.container.getBoundingClientRect();
      this.dragOffset = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };

      document.addEventListener('mousemove', this.handleDrag);
      document.addEventListener('mouseup', this.handleDragEnd);

      e.preventDefault();
    });
  }

  /**
   * Handle drag movement
   * @param {MouseEvent} e - Mouse event
   */
  handleDrag(e) {
    if (!this.isDragging || !this.container) return;

    const x = e.clientX - this.dragOffset.x;
    const y = e.clientY - this.dragOffset.y;

    const size = {
      width: this.container.offsetWidth,
      height: this.container.offsetHeight
    };

    const clampedPosition = clampToViewport({ x, y }, size);

    this.container.style.left = clampedPosition.x + 'px';
    this.container.style.top = clampedPosition.y + 'px';
    this.container.style.right = 'auto';
  }

  /**
   * Handle drag end
   */
  handleDragEnd() {
    this.isDragging = false;
    document.removeEventListener('mousemove', this.handleDrag);
    document.removeEventListener('mouseup', this.handleDragEnd);
  }

  /**
   * Force clear UI state for new video
   */
  forceClearState() {
    if (!this.container) return;
    
     
    
    // Force update all UI elements to show clean state
    this.updateTimeDisplays();
    this.updateLoopStatus();
    this.updateButtons();
    this.updateCurrentSection();
    this.updateSectionNavigation();
  }

  /**
   * Update all UI elements
   */
  updateUI() {
    if (!this.container || !this.isVisible) return;

    this.updateTimeDisplays();
    this.updateLoopStatus();
    this.updateButtons();
    this.updateCurrentSection();
    this.updateSectionNavigation();
  }

  /**
   * Update time displays
   */
  updateTimeDisplays() {
    if (!this.container) return;

    const timeA = this.container.querySelector(`#${ELEMENT_IDS.TIME_A}`);
    const timeB = this.container.querySelector(`#${ELEMENT_IDS.TIME_B}`);

    if (timeA) {
      if (this.stateManager.pointA !== null) {
        timeA.textContent = formatTime(this.stateManager.pointA);
        timeA.className = `${CSS_CLASSES.TIME_VALUE} set`;
      } else {
        timeA.textContent = '--:--';
        timeA.className = `${CSS_CLASSES.TIME_VALUE} unset`;
      }
    }

    if (timeB) {
      if (this.stateManager.pointB !== null) {
        timeB.textContent = formatTime(this.stateManager.pointB);
        timeB.className = `${CSS_CLASSES.TIME_VALUE} set`;
      } else {
        timeB.textContent = '--:--';
        timeB.className = `${CSS_CLASSES.TIME_VALUE} unset`;
      }
    }
  }

  /**
   * Update loop status display
   */
  updateLoopStatus() {
    if (!this.container) return;

    const loopStatus = this.container.querySelector(`#${ELEMENT_IDS.LOOP_STATUS}`);
    const loopBtn = this.container.querySelector(`#${ELEMENT_IDS.BTN_LOOP}`);

    if (!loopStatus || !loopBtn) return;

    const canLoop = this.stateManager.canLoop();

    if (this.stateManager.isLooping) {
      loopStatus.textContent = '🔄 Looping Active';
      loopStatus.className = `${CSS_CLASSES.LOOP_STATUS} active`;
      loopBtn.textContent = 'Stop Loop';
      loopBtn.className = `${CSS_CLASSES.BUTTON} primary stop`;
    } else {
      loopStatus.textContent = canLoop ? 'Loop Ready' : 'Set A & B Points';
      loopStatus.className = `${CSS_CLASSES.LOOP_STATUS} inactive`;
      loopBtn.textContent = 'Start Loop';
      loopBtn.className = `${CSS_CLASSES.BUTTON} primary`;
    }
  }

  /**
   * Update button states
   */
  updateButtons() {
    if (!this.container) return;

    const canLoop = this.stateManager.canLoop();
    const hasPointA = this.stateManager.pointA !== null;
    const hasPointB = this.stateManager.pointB !== null;
    const currentIndex = this.stateManager.currentSectionIndex;
    const isEditingExisting = currentIndex >= 0 && this.stateManager.getCurrentSection() && (
      this.stateManager.pointA !== this.stateManager.getCurrentSection().a ||
      this.stateManager.pointB !== this.stateManager.getCurrentSection().b
    );

    // Enable/disable buttons
    // Loop button: enabled if can loop OR if currently looping (for stop functionality)
    this.setButtonEnabled(ELEMENT_IDS.BTN_LOOP, canLoop || this.stateManager.isLooping);
    this.setButtonEnabled(ELEMENT_IDS.BTN_JUMP_A, hasPointA);
    // Save Section occupies same slot as Save Changes; hide it when editing an existing section
    const saveSectionBtn = this.container.querySelector(`#${ELEMENT_IDS.BTN_SAVE_SECTION}`);
    if (saveSectionBtn) {
      if (isEditingExisting) {
        saveSectionBtn.style.display = 'none';
      } else {
        saveSectionBtn.style.display = 'inline-block';
        this.setButtonEnabled(ELEMENT_IDS.BTN_SAVE_SECTION, canLoop && currentIndex === -1);
      }
    }
    // Toggle Save Changes visibility
    const saveChangesBtn = this.container.querySelector(`#${ELEMENT_IDS.BTN_SAVE_CHANGES}`);
    if (saveChangesBtn) {
      saveChangesBtn.style.display = isEditingExisting ? 'inline-block' : 'none';
      saveChangesBtn.disabled = !isEditingExisting;
    }
    // Create new section button is always enabled
    
    // Enable/disable nudge buttons
    this.setButtonEnabled(ELEMENT_IDS.NUDGE_A_MINUS, hasPointA);
    this.setButtonEnabled(ELEMENT_IDS.NUDGE_A_PLUS, hasPointA);
    this.setButtonEnabled(ELEMENT_IDS.NUDGE_B_MINUS, hasPointB);
    this.setButtonEnabled(ELEMENT_IDS.NUDGE_B_PLUS, hasPointB);
  }

  /**
   * Set button enabled state
   * @param {string} buttonId - Button element ID
   * @param {boolean} enabled - Whether button should be enabled
   */
  setButtonEnabled(buttonId, enabled) {
    const button = this.container.querySelector(`#${buttonId}`);
    if (button) {
      const wasDisabled = button.disabled;
      button.disabled = !enabled;
      if (buttonId.includes('nudge') && wasDisabled !== !enabled) {
         
      }
    }
  }

  /**
   * Update current section display
   */
  updateCurrentSection() {
    if (!this.container) return;

    const currentSectionDisplay = this.container.querySelector(`#${ELEMENT_IDS.CURRENT_SECTION_DISPLAY}`);
    const currentSectionContainer = this.container.querySelector(`#${ELEMENT_IDS.CURRENT_SECTION}`);

    if (!currentSectionDisplay || !currentSectionContainer) return;

    const currentSection = this.stateManager.getCurrentSection();
    const canLoop = this.stateManager.canLoop();
    const isLooping = this.stateManager.isLooping;

    if (currentSection) {
      // Show section name with activity indicator
      const activityIndicator = isLooping && canLoop ? '▶ ' : '';
      const loopIndicator = isLooping ? ' 🔄' : '';
      currentSectionDisplay.textContent = `${activityIndicator}${currentSection.name}${loopIndicator}`;
      
      // Add active class when looping
      const activeClass = isLooping && canLoop ? 'active' : '';
      currentSectionContainer.className = `${CSS_CLASSES.CURRENT_SECTION} visible ${activeClass}`;
    } else if (canLoop) {
      const activityIndicator = isLooping ? '▶ ' : '';
      const loopIndicator = isLooping ? ' 🔄' : '';
      currentSectionDisplay.textContent = `${activityIndicator}Unsaved Section${loopIndicator}`;
      
      const activeClass = isLooping ? 'active' : '';
      currentSectionContainer.className = `${CSS_CLASSES.CURRENT_SECTION} visible ${activeClass}`;
    } else {
      // No points set - show default message and hide container
      currentSectionDisplay.textContent = 'No section active';
      currentSectionContainer.className = CSS_CLASSES.CURRENT_SECTION;
    }
    // Also refresh buttons so Save Changes visibility updates on section updates
    this.updateButtons();
  }

  /**
   * Update section navigation
   */
  updateSectionNavigation() {
    if (!this.container) return;

    const navSection = this.container.querySelector(`#${ELEMENT_IDS.SECTION_NAV}`);
    const sectionName = this.container.querySelector(`#${ELEMENT_IDS.CURRENT_SECTION_NAME}`);
    const sectionCounter = this.container.querySelector(`#${ELEMENT_IDS.SECTION_COUNTER}`);

    if (!navSection || !sectionName || !sectionCounter) return;

    const savedSections = this.stateManager.savedSections;
    const currentIndex = this.stateManager.currentSectionIndex;
    const isLooping = this.stateManager.isLooping;
    const canLoop = this.stateManager.canLoop();



    // Always show the section navigation area
    navSection.style.display = 'block';

    if (savedSections.length > 0) {
      if (currentIndex >= 0) {
        const currentSection = savedSections[currentIndex];
        const activityIndicator = isLooping && canLoop ? '▶ ' : '';
        sectionName.textContent = `${activityIndicator}${currentSection.name}`;
        sectionCounter.textContent = `${currentIndex + 1}/${savedSections.length}`;
        this.setButtonEnabled(ELEMENT_IDS.BTN_DELETE_SECTION, true);
        
        // Add visual styling for active section
        if (isLooping && canLoop) {
          sectionName.style.color = '#4caf50';
          sectionName.style.fontWeight = 'bold';
          sectionName.style.fontStyle = 'normal';
        } else {
          sectionName.style.color = '';
          sectionName.style.fontWeight = '';
          sectionName.style.fontStyle = 'normal';
        }
      } else {
        // No section selected but sections exist - show first section as available
        const firstSection = savedSections[0];
        sectionName.textContent = `${firstSection.name} (Click ▶️ to play)`;
        sectionCounter.textContent = `1/${savedSections.length}`;
        this.setButtonEnabled(ELEMENT_IDS.BTN_DELETE_SECTION, false);
        
        // Style for available but not active section
        sectionName.style.color = '#888';
        sectionName.style.fontWeight = 'normal';
        sectionName.style.fontStyle = 'italic';
      }

      // Enable navigation buttons when sections exist
      this.setButtonEnabled(ELEMENT_IDS.BTN_PREV_SECTION, savedSections.length > 1);
      this.setButtonEnabled(ELEMENT_IDS.BTN_PLAY_SECTION, true); // Always enable when sections exist
      this.setButtonEnabled(ELEMENT_IDS.BTN_NEXT_SECTION, savedSections.length > 1);
    } else {
      // Show empty state message when no sections are saved
      sectionName.textContent = 'Save loops to switch between';
      sectionName.style.color = '#888';
      sectionName.style.fontWeight = 'normal';
      sectionName.style.fontStyle = 'italic';
      sectionCounter.textContent = '0/0';
      
      // Disable all navigation buttons when no sections exist
      this.setButtonEnabled(ELEMENT_IDS.BTN_PREV_SECTION, false);
      this.setButtonEnabled(ELEMENT_IDS.BTN_PLAY_SECTION, false);
      this.setButtonEnabled(ELEMENT_IDS.BTN_NEXT_SECTION, false);
      this.setButtonEnabled(ELEMENT_IDS.BTN_DELETE_SECTION, false);
    }
  }

  /**
   * Update settings-dependent UI elements
   */
  updateSettings() {
    if (!this.container) return;

    const settings = this.stateManager.settings;

    // Update hotkeys display
    const hotkeys = this.container.querySelector(`.${CSS_CLASSES.HOTKEYS}`);
    if (settings.showHotkeys && !hotkeys) {
      // Add hotkeys if they should be shown but aren't
      const panel = this.container.querySelector(`.${CSS_CLASSES.PANEL}`);
      if (panel) {
        panel.insertAdjacentHTML('beforeend', this.generateHotkeysHTML());
      }
    } else if (!settings.showHotkeys && hotkeys) {
      // Remove hotkeys if they shouldn't be shown
      hotkeys.remove();
    }

    // Update panel opacity
    const panel = this.container.querySelector(`.${CSS_CLASSES.PANEL}`);
    if (panel) {
      panel.style.opacity = settings.panelOpacity || CONFIG.UI.PANEL_OPACITY;
    }
  }

  /**
   * Show the UI
   */
  show() {
    if (!this.container) {
       
      this.createUI();
    }
    
    if (this.container) {
      this.container.style.display = 'block';
      this.isVisible = true;
      this.updateUI();
      
      // Restore legacy state if available
      this.stateManager.restoreLegacyState();
      
      // Force refresh section navigation to ensure it shows current state
      // This is important if the video state was loaded after the UI was created
      this.updateSectionNavigation();
      
       
      this.emit('uiShown');
    } else {
      console.error('UIManager: Failed to show UI - container still not available');
    }
  }

  /**
   * Hide the UI
   */
  hide() {
    if (this.container) {
      this.container.style.display = 'none';
      this.isVisible = false;
      this.emit('uiHidden');
    }
  }

  /**
   * Toggle UI visibility
   */
  toggle() {
    if (this.isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }

  /**
   * Remove the UI from DOM
   */
  removeUI() {
    if (this.container) {
      this.container.remove();
      this.container = null;
      this.isVisible = false;
    }
  }

  /**
   * Handle fullscreen changes
   * @param {boolean} isFullscreen - Whether in fullscreen mode
   */
  handleFullscreenChange(isFullscreen) {
    if (!this.container) return;

    if (isFullscreen) {
      // Add fullscreen class for CSS-based animations
      this.container.classList.add('fullscreen');
      
      // Auto-hide in fullscreen after delay
      this.fullscreenTimeout = setTimeout(() => {
        if (this.container) {
          this.container.classList.add('hidden');
        }
      }, CONFIG.UI.FULLSCREEN_HIDE_DELAY);

      // Use throttled mouse move for better performance
      this.setupFullscreenMouseHandling();
    } else {
      clearTimeout(this.fullscreenTimeout);
      if (this.container) {
        this.container.classList.remove('fullscreen', 'hidden');
      }
      this.cleanupFullscreenMouseHandling();
    }
  }

  /**
   * Setup efficient fullscreen mouse handling
   */
  setupFullscreenMouseHandling() {
    // Throttle mouse events to reduce stuttering
    let lastMoveTime = 0;
    const throttleDelay = 100; // Only process every 100ms
    
    this.handleFullscreenMouseMove = (event) => {
      const now = Date.now();
      if (now - lastMoveTime < throttleDelay) return;
      lastMoveTime = now;
      
      if (this.container) {
        this.container.classList.remove('hidden');
        clearTimeout(this.fullscreenTimeout);
        this.fullscreenTimeout = setTimeout(() => {
          if (this.container) {
            this.container.classList.add('hidden');
          }
        }, CONFIG.UI.FULLSCREEN_HIDE_DELAY);
      }
    };

    document.addEventListener('mousemove', this.handleFullscreenMouseMove, { passive: true });
  }

  /**
   * Cleanup fullscreen mouse handling
   */
  cleanupFullscreenMouseHandling() {
    if (this.handleFullscreenMouseMove) {
      document.removeEventListener('mousemove', this.handleFullscreenMouseMove);
      this.handleFullscreenMouseMove = null;
    }
  }

  /**
   * Emit UI events
   * @param {string} event - Event name
   * @param {*} data - Event data
   */
  emit(event, data) {
    // Emit to parent component or event system
    if (this.onEvent) {
      this.onEvent(event, data);
    }
  }

  /**
   * Set event handler
   * @param {Function} handler - Event handler function
   */
  setEventHandler(handler) {
    this.onEvent = handler;
  }

  /**
   * Cleanup
   */
  destroy() {
    clearTimeout(this.fullscreenTimeout);
    this.cleanupFullscreenMouseHandling();
    document.removeEventListener('mousemove', this.handleDrag);
    document.removeEventListener('mouseup', this.handleDragEnd);
    this.removeUI();
  }
}
