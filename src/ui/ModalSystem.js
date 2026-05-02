// Looper for YouTube Modal System
import { CONFIG, CSS_CLASSES } from '../constants/config.js';
import { formatTime, sanitizeSectionName } from '../utils/helpers.js';

/**
 * Manages modal dialogs for the Looper for YouTube
 */
export class ModalSystem {
  constructor(stateManager) {
    this.stateManager = stateManager;
    this.activeModal = null;
    this.overlay = null;
  }

  /**
   * Render Manage Songs modal into an existing modal element
   * @param {HTMLElement} modal - Existing modal element to reuse
   */
  async renderManageSongsModal(modal) {
    try {
      // Swap header
      modal.innerHTML = '';
      const header = document.createElement('div');
      header.style.cssText = 'text-align: center; margin-bottom: 16px;';
      const title = document.createElement('h3');
      title.style.cssText = 'margin: 0; font-size: 20px; color: #1976d2;';
      title.textContent = 'Manage Saved Songs';
      header.appendChild(title);

      // Container
      const listContainer = document.createElement('div');
      listContainer.style.cssText = 'max-height: 320px; overflow-y: auto; margin: 8px 0 16px;';

      // Footer buttons
      const footer = document.createElement('div');
      footer.style.cssText = 'display: flex; gap: 12px;';
      const backBtn = document.createElement('button');
      backBtn.textContent = '← Back';
      backBtn.style.cssText = 'flex: 1; padding: 12px; background: #444; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600;';
      const closeBtn = document.createElement('button');
      closeBtn.textContent = 'Close';
      closeBtn.style.cssText = 'flex: 1; padding: 12px; background: #1976d2; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600;';
      footer.appendChild(backBtn);
      footer.appendChild(closeBtn);

      // Compose
      modal.appendChild(header);
      modal.appendChild(listContainer);
      modal.appendChild(footer);

      // Load songs from storage directly (no circular deps)
      const result = await chrome.storage.local.get();
      const songs = [];
      for (const [key, value] of Object.entries(result)) {
        if (key.startsWith('abLooper_song_')) {
          songs.push(value);
        }
      }
      songs.sort((a, b) => (b.lastUpdated || 0) - (a.lastUpdated || 0));

      // Empty state
      if (songs.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'text-align: center; padding: 24px; opacity: 0.8;';
        empty.textContent = 'No saved songs found.';
        listContainer.appendChild(empty);
      } else {
        songs.forEach((song) => {
          const item = document.createElement('div');
          item.style.cssText = 'display: flex; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid #333; border-radius: 8px; margin-bottom: 8px;';
          const info = document.createElement('div');
          info.style.cssText = 'flex: 1; min-width: 0;';
          const titleEl = document.createElement('div');
          titleEl.style.cssText = 'font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;';
          titleEl.textContent = song.title || song.videoId;
          const metaEl = document.createElement('div');
          metaEl.style.cssText = 'font-size: 12px; opacity: 0.8;';
          const sectionsCount = Array.isArray(song.sections) ? song.sections.length : 0;
          metaEl.textContent = `${sectionsCount} section${sectionsCount === 1 ? '' : 's'}`;

          info.appendChild(titleEl);
          info.appendChild(metaEl);

          const delBtn = document.createElement('button');
          delBtn.textContent = 'Delete';
          delBtn.style.cssText = 'padding: 8px 10px; background: #f44336; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 600;';
          delBtn.addEventListener('click', async () => {
            if (!confirm(`Delete saved song "${song.title || song.videoId}"?`)) return;
            const key = `abLooper_song_${song.videoId}`;
            await chrome.storage.local.remove([key]);
            // Remove from UI
            item.remove();
            // No limit checks needed anymore - unlimited songs allowed
          });

          item.appendChild(info);
          item.appendChild(delBtn);
          listContainer.appendChild(item);
        });
      }

      backBtn.addEventListener('click', () => {
        this.forceClose();
        // No need to go back to upgrade modal since there are no limits
      });
      closeBtn.addEventListener('click', () => this.forceClose());
    } catch (error) {
      console.error('ModalSystem: Error rendering Manage Songs modal:', error);
    }
  }

  /**
   * Show beautiful rating modal centered on the page
   */
  showRatingModal() {
    this.createOverlay();

    const modal = document.createElement('div');
    modal.className = CSS_CLASSES.MODAL;
    modal.style.cssText = `
      background: linear-gradient(135deg, #2a2a2a 0%, #1a1a1a 100%);
      border-radius: 16px;
      padding: 28px;
      max-width: 520px;
      width: 92%;
      color: white;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      box-shadow: 0 25px 80px rgba(0, 0, 0, 0.6);
      transform: scale(0.9);
      transition: all 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      border: 1px solid #333;
      position: relative;
      z-index: ${CONFIG.UI.Z_INDEX.MODAL_OVERLAY + 1};
      text-align: center;
    `;

    // Close button
    const closeButton = document.createElement('button');
    closeButton.innerHTML = '✕';
    closeButton.style.cssText = `
      position: absolute; top: 14px; right: 14px; width: 32px; height: 32px;
      background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.2);
      border-radius: 50%; color: #fff; font-size: 18px; cursor: pointer;
      display: flex; align-items: center; justify-content: center; transition: all .2s;
    `;
    closeButton.addEventListener('mouseenter', () => {
      closeButton.style.background = 'rgba(255,255,255,0.18)';
      closeButton.style.transform = 'scale(1.06)';
    });
    closeButton.addEventListener('mouseleave', () => {
      closeButton.style.background = 'rgba(255,255,255,0.08)';
      closeButton.style.transform = 'scale(1)';
    });

    // Icon and heading
    const icon = document.createElement('div');
    icon.style.cssText = 'font-size: 56px; margin-bottom: 12px;';
    icon.textContent = '🎶';

    const title = document.createElement('h2');
    title.style.cssText = 'margin: 0 0 8px 0; font-size: 24px; color: #ffd54f; font-weight: 800; letter-spacing: .3px;';
    title.textContent = 'Love Looper for YouTube?';

    const subtitle = document.createElement('p');
    subtitle.style.cssText = 'margin: 0 0 14px 0; opacity: .9; color: #ddd; font-size: 15px; line-height: 1.5;';
    subtitle.innerHTML = 'Your quick rating helps more creators discover Looper<br/>and keeps us shipping features you’ll love!';

    // Star row visual (clickable)
    const stars = document.createElement('div');
    stars.style.cssText = 'font-size: 24px; color: #ffca28; letter-spacing: 6px; margin: 6px 0 6px 0; display: flex; align-items: center; justify-content: center; gap: 6px;';
    const starEls = [];
    for (let i = 0; i < 5; i++) {
      const star = document.createElement('span');
      star.textContent = '★';
      star.style.cssText = 'cursor: pointer; transition: transform .12s ease;';
      star.addEventListener('mouseenter', () => { star.style.transform = 'scale(1.2)'; });
      star.addEventListener('mouseleave', () => { star.style.transform = 'scale(1)'; });
      starEls.push(star);
      stars.appendChild(star);
    }

    const tapHint = document.createElement('div');
    tapHint.style.cssText = 'font-size: 12px; color: #bbb; margin: 0 0 14px 0;';
    tapHint.textContent = '(Just tap — it takes 5 seconds!)';

    // Buttons
    const actions = document.createElement('div');
    actions.style.cssText = 'display: flex; gap: 12px; justify-content: center; margin-top: 8px;';

    const rateBtn = document.createElement('button');
    rateBtn.textContent = 'Rate Looper →';
    rateBtn.style.cssText = 'padding: 12px 18px; background: #1976d2; color: white; border: none; border-radius: 10px; cursor: pointer; font-size: 14px; font-weight: 700; box-shadow: 0 8px 24px rgba(25,118,210,.35); transition: all .2s;';
    rateBtn.addEventListener('mouseenter', () => { rateBtn.style.transform = 'translateY(-2px)'; rateBtn.style.background = '#1565c0'; });
    rateBtn.addEventListener('mouseleave', () => { rateBtn.style.transform = 'translateY(0)'; rateBtn.style.background = '#1976d2'; });

    const laterBtn = document.createElement('button');
    laterBtn.textContent = 'Maybe later';
    laterBtn.style.cssText = 'padding: 12px 16px; background: #444; color: white; border: none; border-radius: 10px; cursor: pointer; font-size: 14px; font-weight: 700;';

    actions.appendChild(rateBtn);
    actions.appendChild(laterBtn);

    // Trust/catchy lines
    const benefits = document.createElement('div');
    benefits.style.cssText = 'margin-top: 18px; font-size: 12px; color: #9e9e9e;';
    benefits.innerHTML = `
      <div>• Help fellow musicians and learners discover Looper</div>
      <div>• Ratings motivate us to ship features faster</div>
      <div>• It takes 5 seconds — thank you for the support! ❤️</div>
    `;

    modal.appendChild(closeButton);
    modal.appendChild(icon);
    modal.appendChild(title);
    modal.appendChild(subtitle);
    modal.appendChild(stars);
    modal.appendChild(tapHint);
    modal.appendChild(actions);
    modal.appendChild(benefits);

    const thanks = document.createElement('div');
    thanks.style.cssText = 'margin-top: 14px; font-size: 12px; color: #ffcdd2';
    thanks.textContent = '💛 Thank you for supporting Looper!';
    modal.appendChild(thanks);

    this.overlay.appendChild(modal);
    this.activeModal = modal;

    setTimeout(() => { modal.style.transform = 'scale(1)'; }, 50);

    const close = () => this.close();

    const rateNow = async () => {
      try {
        const response = await chrome.runtime.sendMessage({ type: CONFIG.MESSAGES.GET_SETTINGS });
        const settings = (response && response.settings) ? response.settings : {};
        settings.hasRated = true;
        await chrome.runtime.sendMessage({ type: CONFIG.MESSAGES.SAVE_SETTINGS, settings });
        const extensionId = chrome.runtime.id;
        const url = (CONFIG.REVIEW.RATING_URL && CONFIG.REVIEW.RATING_URL.length > 0)
          ? CONFIG.REVIEW.RATING_URL
          : (extensionId ? `https://chrome.google.com/webstore/detail/${extensionId}` : null);
        if (url) {
          await chrome.runtime.sendMessage({ type: CONFIG.MESSAGES.OPEN_URL, url });
        }
      } catch (e) {}
      close();
    };
    closeButton.addEventListener('click', close);

    // Wire actions with settings via background messaging to avoid circular deps
    rateBtn.addEventListener('click', rateNow);
    starEls.forEach(star => star.addEventListener('click', rateNow));

    laterBtn.addEventListener('click', async () => {
      try {
        const response = await chrome.runtime.sendMessage({ type: CONFIG.MESSAGES.GET_SETTINGS });
        const settings = (response && response.settings) ? response.settings : {};
        settings.lastReviewPromptTime = Date.now();
        await chrome.runtime.sendMessage({ type: CONFIG.MESSAGES.SAVE_SETTINGS, settings });
      } catch (e) {}
      close();
    });

    // Prevent overlay click from closing immediately; allow manual close only
    // but not an upgrade-modal lock
    this.overlay._clickHandler = (e) => { e.stopPropagation(); };
    this.overlay.addEventListener('click', this.overlay._clickHandler);
  }

  /**
   * Create save section modal content safely
   * @param {HTMLElement} modal - Modal element
   * @param {string} defaultName - Default section name
   */
  createSaveSectionModalContent(modal, defaultName) {
    // Header
    const header = document.createElement('div');
    header.style.cssText = 'text-align: center; margin-bottom: 20px;';
    
    const title = document.createElement('h3');
    title.style.cssText = 'margin: 0 0 8px 0; font-size: 18px; color: #1976d2;';
    title.textContent = '💾 Save Section';
    
    const timeInfo = document.createElement('p');
    timeInfo.style.cssText = 'margin: 0; opacity: 0.8; font-size: 14px;';
    timeInfo.textContent = `${formatTime(this.stateManager.pointA)} - ${formatTime(this.stateManager.pointB)}`;
    
    header.appendChild(title);
    header.appendChild(timeInfo);
    
    // Section name input
    const inputContainer = document.createElement('div');
    inputContainer.style.cssText = 'margin-bottom: 20px;';
    
    const label = document.createElement('label');
    label.style.cssText = 'display: block; margin-bottom: 8px; font-weight: 600; font-size: 14px;';
    label.textContent = 'Section Name:';
    
    const input = document.createElement('input');
    input.type = 'text';
    input.id = 'section-name-input';
    input.value = defaultName;
    input.style.cssText = 'width: 100%; padding: 12px; border: 2px solid #444; border-radius: 8px; background: #1a1a1a; color: white; font-size: 14px; outline: none; box-sizing: border-box;';
    
    inputContainer.appendChild(label);
    inputContainer.appendChild(input);
    
    // Buttons
    const buttonContainer = document.createElement('div');
    buttonContainer.style.cssText = 'display: flex; gap: 12px;';
    
    const cancelBtn = document.createElement('button');
    cancelBtn.id = 'modal-cancel';
    cancelBtn.style.cssText = 'flex: 1; padding: 12px; background: #444; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600;';
    cancelBtn.textContent = 'Cancel';
    
    const saveBtn = document.createElement('button');
    saveBtn.id = 'modal-save';
    saveBtn.style.cssText = 'flex: 1; padding: 12px; background: #1976d2; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600;';
    saveBtn.textContent = 'Save Section';
    
    buttonContainer.appendChild(cancelBtn);
    buttonContainer.appendChild(saveBtn);
    
    // Assemble modal
    modal.appendChild(header);
    modal.appendChild(inputContainer);
    modal.appendChild(buttonContainer);
  }

  /**
   * Create sections browser modal content safely
   * @param {HTMLElement} modal - Modal element
   * @param {Array} sections - Sections array
   * @param {number} currentIndex - Current section index
   */
  createSectionsBrowserModalContent(modal, sections, currentIndex) {
    const currentSection = currentIndex >= 0 ? sections[currentIndex] : null;
    
    // Header
    const header = document.createElement('div');
    header.style.cssText = 'text-align: center; margin-bottom: 20px;';
    
    const title = document.createElement('h3');
    title.style.cssText = 'margin: 0 0 8px 0; font-size: 18px; color: #1976d2;';
    title.textContent = '🎵 Saved Sections';
    
    const statusText = document.createElement('p');
    if (currentSection) {
      statusText.style.cssText = 'margin: 0; opacity: 0.8; font-size: 14px; color: #4caf50;';
      statusText.textContent = `Currently Playing: ${currentSection.name}`;
    } else {
      statusText.style.cssText = 'margin: 0; opacity: 0.8; font-size: 14px;';
      statusText.textContent = `${sections.length} saved sections`;
    }
    
    header.appendChild(title);
    header.appendChild(statusText);
    
    // Sections list container
    const listContainer = document.createElement('div');
    listContainer.style.cssText = 'flex: 1; overflow-y: auto; margin-bottom: 20px; min-height: 200px;';
    this.createSectionsListContent(listContainer, sections, currentIndex);
    
    // Close button
    const closeContainer = document.createElement('div');
    closeContainer.style.cssText = 'text-align: center;';
    
    const closeBtn = document.createElement('button');
    closeBtn.id = 'modal-close';
    closeBtn.style.cssText = 'padding: 12px 24px; background: #444; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600;';
    closeBtn.textContent = 'Close';
    
    closeContainer.appendChild(closeBtn);
    
    // Assemble modal
    modal.appendChild(header);
    modal.appendChild(listContainer);
    modal.appendChild(closeContainer);
  }

  /**
   * Create confirm dialog content safely
   * @param {HTMLElement} modal - Modal element
   * @param {string} title - Dialog title
   * @param {string} message - Dialog message
   */
  createConfirmDialogContent(modal, title, message) {
    // Header
    const header = document.createElement('div');
    header.style.cssText = 'text-align: center; margin-bottom: 20px;';
    
    const titleEl = document.createElement('h3');
    titleEl.style.cssText = 'margin: 0 0 12px 0; font-size: 18px; color: #f44336;';
    titleEl.textContent = `⚠️ ${title}`;
    
    const messageEl = document.createElement('p');
    messageEl.style.cssText = 'margin: 0; opacity: 0.8; font-size: 14px;';
    messageEl.textContent = message;
    
    header.appendChild(titleEl);
    header.appendChild(messageEl);
    
    // Buttons
    const buttonContainer = document.createElement('div');
    buttonContainer.style.cssText = 'display: flex; gap: 12px;';
    
    const cancelBtn = document.createElement('button');
    cancelBtn.id = 'confirm-cancel';
    cancelBtn.style.cssText = 'flex: 1; padding: 12px; background: #444; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600;';
    cancelBtn.textContent = 'Cancel';
    
    const deleteBtn = document.createElement('button');
    deleteBtn.id = 'confirm-delete';
    deleteBtn.style.cssText = 'flex: 1; padding: 12px; background: #f44336; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600;';
    deleteBtn.textContent = 'Delete';
    
    buttonContainer.appendChild(cancelBtn);
    buttonContainer.appendChild(deleteBtn);
    
    // Assemble modal
    modal.appendChild(header);
    modal.appendChild(buttonContainer);
  }

  /**
   * Create settings modal content safely
   * @param {HTMLElement} modal - Modal element
   * @param {Object} settings - Current settings
   */
  createSettingsModalContent(modal, settings) {
    // Header
    const header = document.createElement('div');
    header.style.cssText = 'text-align: center; margin-bottom: 24px;';
    
    const title = document.createElement('h3');
    title.style.cssText = 'margin: 0; font-size: 18px; color: #1976d2;';
    title.textContent = '⚙️ Settings';
    
    header.appendChild(title);
    
    // Nudge step setting
    const nudgeContainer = document.createElement('div');
    nudgeContainer.style.cssText = 'margin-bottom: 20px;';
    
    const nudgeLabel = document.createElement('label');
    nudgeLabel.style.cssText = 'display: block; margin-bottom: 8px; font-weight: 600; font-size: 14px;';
    nudgeLabel.textContent = 'Nudge Step (milliseconds)';
    
    const nudgeInput = document.createElement('input');
    nudgeInput.type = 'number';
    nudgeInput.id = 'nudge-step';
    nudgeInput.value = settings.nudgeStep;
    nudgeInput.min = '10';
    nudgeInput.max = '1000';
    nudgeInput.step = '10';
    nudgeInput.style.cssText = 'width: 100%; padding: 12px; border: 2px solid #444; border-radius: 8px; background: #1a1a1a; color: white; font-size: 14px; outline: none; box-sizing: border-box;';
    
    nudgeContainer.appendChild(nudgeLabel);
    nudgeContainer.appendChild(nudgeInput);
    
    // Panel opacity setting
    const opacityContainer = document.createElement('div');
    opacityContainer.style.cssText = 'margin-bottom: 20px;';
    
    const opacityLabel = document.createElement('label');
    opacityLabel.style.cssText = 'display: block; margin-bottom: 8px; font-weight: 600; font-size: 14px;';
    opacityLabel.textContent = 'Panel Opacity';
    
    const opacitySlider = document.createElement('input');
    opacitySlider.type = 'range';
    opacitySlider.id = 'panel-opacity';
    opacitySlider.value = settings.panelOpacity;
    opacitySlider.min = '0.3';
    opacitySlider.max = '1';
    opacitySlider.step = '0.1';
    opacitySlider.style.cssText = 'width: 100%; margin-bottom: 8px;';
    
    const opacityValue = document.createElement('div');
    opacityValue.style.cssText = 'text-align: center; font-size: 12px; opacity: 0.8;';
    opacityValue.id = 'opacity-value';
    opacityValue.textContent = `${Math.round(settings.panelOpacity * 100)}%`;
    
    opacityContainer.appendChild(opacityLabel);
    opacityContainer.appendChild(opacitySlider);
    opacityContainer.appendChild(opacityValue);
    
    // Show hotkeys checkbox
    const hotkeysContainer = document.createElement('div');
    hotkeysContainer.style.cssText = 'margin-bottom: 20px;';
    
    const hotkeysLabel = document.createElement('label');
    hotkeysLabel.style.cssText = 'display: flex; align-items: center; cursor: pointer;';
    
    const hotkeysCheckbox = document.createElement('input');
    hotkeysCheckbox.type = 'checkbox';
    hotkeysCheckbox.id = 'show-hotkeys';
    hotkeysCheckbox.checked = settings.showHotkeys;
    hotkeysCheckbox.style.cssText = 'margin-right: 8px; transform: scale(1.2);';
    
    const hotkeysText = document.createElement('span');
    hotkeysText.style.cssText = 'font-weight: 600; font-size: 14px;';
    hotkeysText.textContent = 'Show keyboard shortcuts';
    
    hotkeysLabel.appendChild(hotkeysCheckbox);
    hotkeysLabel.appendChild(hotkeysText);
    hotkeysContainer.appendChild(hotkeysLabel);
    
    // Auto-enable music checkbox
    const musicContainer = document.createElement('div');
    musicContainer.style.cssText = 'margin-bottom: 20px;';
    
    const musicLabel = document.createElement('label');
    musicLabel.style.cssText = 'display: flex; align-items: center; cursor: pointer;';
    
    const musicCheckbox = document.createElement('input');
    musicCheckbox.type = 'checkbox';
    musicCheckbox.id = 'auto-enable-music';
    musicCheckbox.checked = settings.autoEnableOnMusic;
    musicCheckbox.style.cssText = 'margin-right: 8px; transform: scale(1.2);';
    
    const musicText = document.createElement('span');
    musicText.style.cssText = 'font-weight: 600; font-size: 14px;';
    musicText.textContent = 'Auto-enable on YouTube Music';
    
    musicLabel.appendChild(musicCheckbox);
    musicLabel.appendChild(musicText);
    musicContainer.appendChild(musicLabel);
    
    // Buttons
    const buttonContainer = document.createElement('div');
    buttonContainer.style.cssText = 'display: flex; gap: 12px; margin-top: 24px;';
    
    const cancelBtn = document.createElement('button');
    cancelBtn.id = 'settings-cancel';
    cancelBtn.style.cssText = 'flex: 1; padding: 12px; background: #444; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600;';
    cancelBtn.textContent = 'Cancel';
    
    const saveBtn = document.createElement('button');
    saveBtn.id = 'settings-save';
    saveBtn.style.cssText = 'flex: 1; padding: 12px; background: #1976d2; color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600;';
    saveBtn.textContent = 'Save Settings';
    
    buttonContainer.appendChild(cancelBtn);
    buttonContainer.appendChild(saveBtn);
    
    // Assemble modal
    modal.appendChild(header);
    modal.appendChild(nudgeContainer);
    modal.appendChild(opacityContainer);
    modal.appendChild(hotkeysContainer);
    modal.appendChild(musicContainer);
    modal.appendChild(buttonContainer);
  }

  /**
   * Create sections list content safely
   * @param {HTMLElement} container - Container element
   * @param {Array} sections - Sections array
   * @param {number} currentIndex - Current section index
   */
  createSectionsListContent(container, sections, currentIndex) {
    // Clear container
    container.textContent = '';
    
    if (sections.length === 0) {
      // Create empty state
      const emptyState = document.createElement('div');
      emptyState.style.cssText = 'text-align: center; padding: 40px 20px; opacity: 0.6;';
      
      const icon = document.createElement('div');
      icon.style.cssText = 'font-size: 48px; margin-bottom: 16px;';
      icon.textContent = '📚';
      
      const message1 = document.createElement('p');
      message1.style.cssText = 'margin-bottom: 8px;';
      message1.textContent = 'No saved loops yet';
      
      const message2 = document.createElement('p');
      message2.style.cssText = 'font-size: 12px; opacity: 0.8; margin-bottom: 4px;';
      message2.textContent = 'Set A-B points and click "💾 Save Section"';
      
      const message3 = document.createElement('p');
      message3.style.cssText = 'font-size: 11px; opacity: 0.6;';
      message3.textContent = 'Saved loops will appear here for easy switching';
      
      emptyState.appendChild(icon);
      emptyState.appendChild(message1);
      emptyState.appendChild(message2);
      emptyState.appendChild(message3);
      
      container.appendChild(emptyState);
      return;
    }
    
    // Create section items
    sections.forEach((section, index) => {
      const sectionItem = document.createElement('div');
      sectionItem.className = 'section-item';
      sectionItem.setAttribute('data-index', index);
      sectionItem.style.cssText = `padding: 12px; margin-bottom: 8px; border-radius: 8px; cursor: pointer; background: ${index === currentIndex ? '#1976d2' : '#333'}; border: 2px solid ${index === currentIndex ? '#4caf50' : 'transparent'}; transition: all 0.2s; position: relative;`;
      
      const content = document.createElement('div');
      content.style.cssText = 'display: flex; justify-content: space-between; align-items: center;';
      
      const info = document.createElement('div');
      info.style.cssText = 'flex: 1; min-width: 0;';
      
      const name = document.createElement('div');
      name.style.cssText = 'font-weight: 600; margin-bottom: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;';
      name.textContent = section.name;
      
      const timeInfo = document.createElement('div');
      timeInfo.style.cssText = 'font-size: 12px; opacity: 0.8;';
      timeInfo.textContent = `${formatTime(section.a)} - ${formatTime(section.b)} (${formatTime(section.b - section.a)} duration)`;
      
      const dateInfo = document.createElement('div');
      dateInfo.style.cssText = 'font-size: 10px; opacity: 0.6; margin-top: 2px;';
      dateInfo.textContent = `Created: ${new Date(section.created).toLocaleDateString()}`;
      
      info.appendChild(name);
      info.appendChild(timeInfo);
      info.appendChild(dateInfo);
      
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'delete-section';
      deleteBtn.setAttribute('data-index', index);
      deleteBtn.style.cssText = 'background: #f44336; color: white; border: none; border-radius: 4px; padding: 6px 8px; cursor: pointer; font-size: 12px; margin-left: 12px; transition: all 0.2s;';
      deleteBtn.textContent = '🗑️';
      
      content.appendChild(info);
      content.appendChild(deleteBtn);
      sectionItem.appendChild(content);
      
      container.appendChild(sectionItem);
    });
  }

  /**
   * Create modal overlay
   */
  createOverlay() {
    if (this.overlay) {
      this.forceClose();
    }


    this.overlay = document.createElement('div');
    this.overlay.className = CSS_CLASSES.MODAL_OVERLAY;
    this.overlay.id = 'modal-overlay-' + Date.now(); // Add unique ID
    this.overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.85);
      z-index: ${CONFIG.UI.Z_INDEX.MODAL_OVERLAY};
      display: flex;
      align-items: center;
      justify-content: center;
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      opacity: 0;
      transition: opacity 0.4s ease;
    `;

    document.body.appendChild(this.overlay);

    // Animate in
    requestAnimationFrame(() => {
      this.overlay.style.opacity = '1';
    });
  }

  /**
   * Show section name input modal
   * @param {string} defaultName - Default section name
   * @param {Function} onSave - Save callback
   * @param {Function} onCancel - Cancel callback
   */
  showSectionNameModal(defaultName, onSave, onCancel) {
    this.createOverlay();

    const modal = document.createElement('div');
    modal.className = CSS_CLASSES.MODAL;
    modal.style.cssText = `
      background: #2a2a2a;
      border-radius: 12px;
      padding: 24px;
      max-width: 400px;
      width: 90%;
      color: white;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
      transform: scale(0.9);
      transition: transform 0.3s ease;
    `;

    this.createSaveSectionModalContent(modal, defaultName);

    this.overlay.appendChild(modal);
    this.activeModal = modal;

    // Animate in
    requestAnimationFrame(() => {
      modal.style.transform = 'scale(1)';
    });

    const input = modal.querySelector('#section-name-input');
    const saveBtn = modal.querySelector('#modal-save');
    const cancelBtn = modal.querySelector('#modal-cancel');

    input.focus();
    input.select();

    // Validation
    const validateInput = () => {
      const value = input.value.trim();
      saveBtn.disabled = !value;
      saveBtn.style.opacity = value ? '1' : '0.5';
    };

    input.addEventListener('input', validateInput);
    validateInput();

    const save = async () => {
      const name = sanitizeSectionName(input.value);
      if (name) {
        // Store current modal state before calling onSave
        const currentModal = this.activeModal;
        const currentOverlay = this.overlay;
        
        
        
        // Await the callback to handle async operations properly
        try {
          await onSave(name);
        } catch (error) {
          console.error('ModalSystem: Error in onSave callback:', error);
        }

        
        
        
        // Only close if we still have the same modal (no upgrade modal was created)
        if (this.activeModal === currentModal && this.overlay === currentOverlay) {
          
          this.close();
        } else {
          
          // Force close just the section modal elements without affecting the upgrade modal
          if (currentModal) {
            
            currentModal.remove();
          }
          if (currentOverlay && currentOverlay !== this.overlay) {
            
            currentOverlay.remove();
          }
        }
      }
    };

    const cancel = () => {
      if (onCancel) onCancel();
      this.close();
    };

    saveBtn.addEventListener('click', save);
    cancelBtn.addEventListener('click', cancel);
    
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') save();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') cancel();
    }, { once: true });
  }

  /**
   * Show sections browser modal
   * @param {Array} sections - Array of sections
   * @param {number} currentIndex - Current section index
   * @param {Function} onSelect - Select callback
   * @param {Function} onDelete - Delete callback
   * @param {Function} onClose - Close callback
   */
  showSectionsBrowser(sections, currentIndex, onSelect, onDelete, onClose) {
    this.createOverlay();

    const modal = document.createElement('div');
    modal.className = CSS_CLASSES.MODAL;
    modal.style.cssText = `
      background: #2a2a2a;
      border-radius: 12px;
      padding: 24px;
      max-width: 500px;
      width: 90%;
      max-height: 70vh;
      color: white;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
      display: flex;
      flex-direction: column;
      transform: scale(0.9);
      transition: transform 0.3s ease;
    `;

    const currentSection = currentIndex >= 0 ? sections[currentIndex] : null;

    this.createSectionsBrowserModalContent(modal, sections, currentIndex);

    this.overlay.appendChild(modal);
    this.activeModal = modal;

    // Animate in
    requestAnimationFrame(() => {
      modal.style.transform = 'scale(1)';
    });

    this.setupSectionsBrowserEvents(modal, sections, onSelect, onDelete, onClose);
  }

  /**
   * Generate sections list HTML
   * @param {Array} sections - Sections array
   * @param {number} currentIndex - Current section index
   * @returns {string} HTML string
   */
  generateSectionsListHTML(sections, currentIndex) {
    if (sections.length === 0) {
      return `
        <div style="text-align: center; padding: 40px 20px; opacity: 0.6;">
          <div style="font-size: 48px; margin-bottom: 16px;">📚</div>
          <p style="margin-bottom: 8px;">No saved loops yet</p>
          <p style="font-size: 12px; opacity: 0.8; margin-bottom: 4px;">Set A-B points and click "💾 Save Section"</p>
          <p style="font-size: 11px; opacity: 0.6;">Saved loops will appear here for easy switching</p>
        </div>
      `;
    }

    return sections.map((section, index) => `
      <div class="section-item" data-index="${index}" 
           style="padding: 12px; margin-bottom: 8px; border-radius: 8px; cursor: pointer; 
                  background: ${index === currentIndex ? '#1976d2' : '#333'}; 
                  border: 2px solid ${index === currentIndex ? '#4caf50' : 'transparent'};
                  transition: all 0.2s; position: relative;">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div style="flex: 1; min-width: 0;">
            <div style="font-weight: 600; margin-bottom: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
              ${section.name}
            </div>
            <div style="font-size: 12px; opacity: 0.8;">
              ${formatTime(section.a)} - ${formatTime(section.b)} 
              (${formatTime(section.b - section.a)} duration)
            </div>
            <div style="font-size: 10px; opacity: 0.6; margin-top: 2px;">
              Created: ${new Date(section.created).toLocaleDateString()}
            </div>
          </div>
          <button class="delete-section" data-index="${index}" 
                  style="background: #f44336; color: white; border: none; border-radius: 4px; 
                         padding: 6px 8px; cursor: pointer; font-size: 12px; margin-left: 12px;
                         transition: all 0.2s;">
            🗑️
          </button>
        </div>
      </div>
    `).join('');
  }

  /**
   * Setup sections browser event listeners
   * @param {HTMLElement} modal - Modal element
   * @param {Array} sections - Sections array
   * @param {Function} onSelect - Select callback
   * @param {Function} onDelete - Delete callback
   * @param {Function} onClose - Close callback
   */
  setupSectionsBrowserEvents(modal, sections, onSelect, onDelete, onClose) {
    // Section selection
    modal.querySelectorAll('.section-item').forEach(item => {
      item.addEventListener('click', (e) => {
        if (!e.target.classList.contains('delete-section')) {
          const index = parseInt(item.dataset.index);
          onSelect(index);
          this.close();
        }
      });

      // Hover effects
      item.addEventListener('mouseenter', () => {
        if (!item.style.background.includes('#1976d2')) {
          item.style.background = '#444';
        }
      });

      item.addEventListener('mouseleave', () => {
        if (!item.style.background.includes('#1976d2')) {
          item.style.background = '#333';
        }
      });
    });

    // Delete buttons
    modal.querySelectorAll('.delete-section').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const index = parseInt(btn.dataset.index);
        const section = sections[index];
        
        this.showConfirmDialog(
          `Delete section "${section.name}"?`,
          'This action cannot be undone.',
          () => {
            // Call the delete function first
            const deleteResult = onDelete(index);
            
            // Close and reopen the modal to get fresh data from state manager
            this.close();
            
            // Small delay to ensure state is updated, then reopen
            setTimeout(() => {
              // Get fresh sections data from the state manager
              const freshSections = this.stateManager.savedSections;
              const freshCurrentIndex = this.stateManager.currentSectionIndex;
              
              if (freshSections.length > 0) {
                // Reopen with fresh data
                this.showSectionsBrowser(freshSections, freshCurrentIndex, onSelect, onDelete, onClose);
              } else {
                // If no sections left, just close the modal
                if (onClose) onClose();
              }
            }, 100);
          }
        );
      });

      // Hover effects for delete button
      btn.addEventListener('mouseenter', () => {
        btn.style.background = '#d32f2f';
        btn.style.transform = 'scale(1.1)';
      });

      btn.addEventListener('mouseleave', () => {
        btn.style.background = '#f44336';
        btn.style.transform = 'scale(1)';
      });
    });

    // Close button
    modal.querySelector('#modal-close').addEventListener('click', () => {
      if (onClose) onClose();
      this.close();
    });

    // Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (onClose) onClose();
        this.close();
      }
    }, { once: true });
  }

  /**
   * Refresh sections browser with new data
   * @param {Array} sections - Updated sections array
   * @param {number} currentIndex - Current section index
   * @param {Function} onSelect - Select callback
   * @param {Function} onDelete - Delete callback
   * @param {Function} onClose - Close callback
   */
  refreshSectionsBrowser(sections, currentIndex, onSelect, onDelete, onClose) {
    if (this.activeModal) {
      const listContainer = this.activeModal.querySelector('div[style*="overflow-y"]');
      if (listContainer) {
        this.createSectionsListContent(listContainer, sections, currentIndex);
        this.setupSectionsBrowserEvents(this.activeModal, sections, onSelect, onDelete, onClose);
      }
    }
  }

  /**
   * Show confirmation dialog
   * @param {string} title - Dialog title
   * @param {string} message - Dialog message
   * @param {Function} onConfirm - Confirm callback
   * @param {Function} onCancel - Cancel callback
   */
  showConfirmDialog(title, message, onConfirm, onCancel) {
    // Create a new overlay for the confirm dialog
    const confirmOverlay = document.createElement('div');
    confirmOverlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.5);
      z-index: ${CONFIG.UI.Z_INDEX.MODAL_OVERLAY + 1};
      display: flex;
      align-items: center;
      justify-content: center;
    `;

    const confirmModal = document.createElement('div');
    confirmModal.style.cssText = `
      background: #2a2a2a;
      border-radius: 12px;
      padding: 24px;
      max-width: 350px;
      width: 90%;
      color: white;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
    `;

    this.createConfirmDialogContent(confirmModal, title, message);

    confirmOverlay.appendChild(confirmModal);
    document.body.appendChild(confirmOverlay);

    const cancelBtn = confirmModal.querySelector('#confirm-cancel');
    const deleteBtn = confirmModal.querySelector('#confirm-delete');

    const cleanup = () => {
      confirmOverlay.remove();
    };

    cancelBtn.addEventListener('click', () => {
      if (onCancel) onCancel();
      cleanup();
    });

    deleteBtn.addEventListener('click', () => {
      onConfirm();
      cleanup();
    });

    // Focus delete button for keyboard access
    deleteBtn.focus();
  }

  /**
   * Show settings modal
   * @param {Object} currentSettings - Current settings
   * @param {Function} onSave - Save callback
   * @param {Function} onCancel - Cancel callback
   */
  showSettingsModal(currentSettings, onSave, onCancel) {
    this.createOverlay();

    const modal = document.createElement('div');
    modal.className = CSS_CLASSES.MODAL;
    modal.style.cssText = `
      background: #2a2a2a;
      border-radius: 12px;
      padding: 24px;
      max-width: 450px;
      width: 90%;
      max-height: 80vh;
      color: white;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
      overflow-y: auto;
      transform: scale(0.9);
      transition: transform 0.3s ease;
    `;

    this.createSettingsModalContent(modal, currentSettings);

    this.overlay.appendChild(modal);
    this.activeModal = modal;

    // Animate in
    requestAnimationFrame(() => {
      modal.style.transform = 'scale(1)';
    });

    this.setupSettingsEvents(modal, currentSettings, onSave, onCancel);
  }

  /**
   * Generate settings HTML
   * @param {Object} settings - Current settings
   * @returns {string} HTML string
   */
  generateSettingsHTML(settings) {
    return `
      <div style="text-align: center; margin-bottom: 24px;">
        <h3 style="margin: 0; font-size: 18px; color: #1976d2;">⚙️ Settings</h3>
      </div>
      
      <div style="margin-bottom: 20px;">
        <label style="display: block; margin-bottom: 8px; font-weight: 600; font-size: 14px;">
          Nudge Step (milliseconds)
        </label>
        <input type="number" id="nudge-step" value="${settings.nudgeStep}" min="10" max="1000" step="10"
               style="width: 100%; padding: 12px; border: 2px solid #444; border-radius: 8px; 
                      background: #1a1a1a; color: white; font-size: 14px; outline: none; box-sizing: border-box;">
      </div>
      
      <div style="margin-bottom: 20px;">
        <label style="display: block; margin-bottom: 8px; font-weight: 600; font-size: 14px;">
          Panel Opacity
        </label>
        <input type="range" id="panel-opacity" value="${settings.panelOpacity}" min="0.3" max="1" step="0.1"
               style="width: 100%; margin-bottom: 8px;">
        <div style="text-align: center; font-size: 12px; opacity: 0.8;" id="opacity-value">
          ${Math.round(settings.panelOpacity * 100)}%
        </div>
      </div>
      
      <div style="margin-bottom: 20px;">
        <label style="display: flex; align-items: center; cursor: pointer;">
          <input type="checkbox" id="show-hotkeys" ${settings.showHotkeys ? 'checked' : ''}
                 style="margin-right: 8px; transform: scale(1.2);">
          <span style="font-weight: 600; font-size: 14px;">Show keyboard shortcuts</span>
        </label>
      </div>
      
      <div style="margin-bottom: 20px;">
        <label style="display: flex; align-items: center; cursor: pointer;">
          <input type="checkbox" id="auto-enable-music" ${settings.autoEnableOnMusic ? 'checked' : ''}
                 style="margin-right: 8px; transform: scale(1.2);">
          <span style="font-weight: 600; font-size: 14px;">Auto-enable on YouTube Music</span>
        </label>
      </div>
      
      <div style="display: flex; gap: 12px; margin-top: 24px;">
        <button id="settings-cancel" style="flex: 1; padding: 12px; background: #444; color: white; 
                border: none; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600;">
          Cancel
        </button>
        <button id="settings-save" style="flex: 1; padding: 12px; background: #1976d2; color: white; 
                border: none; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600;">
          Save Settings
        </button>
      </div>
    `;
  }

  /**
   * Setup settings modal events
   * @param {HTMLElement} modal - Modal element
   * @param {Object} currentSettings - Current settings
   * @param {Function} onSave - Save callback
   * @param {Function} onCancel - Cancel callback
   */
  setupSettingsEvents(modal, currentSettings, onSave, onCancel) {
    const opacitySlider = modal.querySelector('#panel-opacity');
    const opacityValue = modal.querySelector('#opacity-value');
    const saveBtn = modal.querySelector('#settings-save');
    const cancelBtn = modal.querySelector('#settings-cancel');

    // Update opacity value display
    opacitySlider.addEventListener('input', () => {
      opacityValue.textContent = `${Math.round(opacitySlider.value * 100)}%`;
    });

    const save = () => {
      const newSettings = {
        nudgeStep: parseInt(modal.querySelector('#nudge-step').value),
        panelOpacity: parseFloat(modal.querySelector('#panel-opacity').value),
        showHotkeys: modal.querySelector('#show-hotkeys').checked,
        autoEnableOnMusic: modal.querySelector('#auto-enable-music').checked,
        theme: currentSettings.theme // Keep existing theme setting
      };

      onSave(newSettings);
      this.close();
    };

    const cancel = () => {
      if (onCancel) onCancel();
      this.close();
    };

    saveBtn.addEventListener('click', save);
    cancelBtn.addEventListener('click', cancel);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') cancel();
    }, { once: true });
  }

  /**
   * Show upgrade modal for free version song limit (disabled - unlimited songs now)
   */
  showUpgradeModal() {
    try {
      // No limits anymore - this method does nothing
      console.log('ModalSystem: Upgrade modal disabled - unlimited songs available');
      return;
      
    } catch (error) {
      console.error('ModalSystem: Error in showUpgradeModal:', error);
    }
  }

  /**
   * Create the upgrade modal content (disabled - unlimited songs now)
   */
  createUpgradeModal() {
    // No limits anymore - this method does nothing
    console.log('ModalSystem: createUpgradeModal disabled - unlimited songs available');
    return;
    
    // Verify overlay was created
    if (!this.overlay) {
      console.error('ModalSystem: Failed to create overlay');
      return;
    }

    const modal = document.createElement('div');
    modal.className = CSS_CLASSES.MODAL;
    modal.id = 'upgrade-modal-' + Date.now(); // Unique ID
    modal.style.cssText = `
      background: linear-gradient(135deg, #2a2a2a 0%, #1a1a1a 100%);
      border-radius: 16px;
      padding: 32px;
      max-width: 500px;
      width: 90%;
      color: white;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      box-shadow: 0 25px 80px rgba(0, 0, 0, 0.6);
      transform: scale(0.9);
      transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      border: 1px solid #333;
      position: relative;
      z-index: ${CONFIG.UI.Z_INDEX.MODAL_OVERLAY + 1};
    `;

    // Close button in top right corner
    const closeButton = document.createElement('button');
    closeButton.innerHTML = '✕';
    closeButton.style.cssText = `
      position: absolute;
      top: 16px;
      right: 16px;
      width: 32px;
      height: 32px;
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-radius: 50%;
      color: white;
      font-size: 18px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
      z-index: 10;
    `;
    
    closeButton.addEventListener('mouseenter', () => {
      closeButton.style.background = 'rgba(255, 255, 255, 0.2)';
      closeButton.style.borderColor = 'rgba(255, 255, 255, 0.4)';
      closeButton.style.transform = 'scale(1.1)';
    });
    
    closeButton.addEventListener('mouseleave', () => {
      closeButton.style.background = 'rgba(255, 255, 255, 0.1)';
      closeButton.style.borderColor = 'rgba(255, 255, 255, 0.2)';
      closeButton.style.transform = 'scale(1)';
    });

    // Header with icon and title
    const header = document.createElement('div');
    header.style.cssText = 'text-align: center; margin-bottom: 24px; padding-top: 8px;';
    
    const icon = document.createElement('div');
    icon.style.cssText = 'font-size: 48px; margin-bottom: 16px;';
    icon.textContent = '🎵';
    
    const title = document.createElement('h2');
    title.style.cssText = 'margin: 0 0 8px 0; font-size: 24px; color: #1976d2; font-weight: 700;';
    title.textContent = 'Free Version Limit Reached';
    
    const subtitle = document.createElement('p');
    subtitle.style.cssText = 'margin: 0; opacity: 0.8; font-size: 16px; color: #ccc;';
    subtitle.textContent = `You've reached the maximum of ${CONFIG.STORAGE.MAX_SONGS} songs in the free version`;
    
    header.appendChild(icon);
    header.appendChild(title);
    header.appendChild(subtitle);

    // Content section
    const content = document.createElement('div');
    content.style.cssText = 'margin-bottom: 32px;';
    
    const currentLimit = document.createElement('div');
    currentLimit.style.cssText = 'background: rgba(25, 118, 210, 0.1); border: 2px solid #1976d2; border-radius: 12px; padding: 20px; margin-bottom: 20px; text-align: center;';
    
    const limitTitle = document.createElement('h3');
    limitTitle.style.cssText = 'margin: 0 0 8px 0; font-size: 18px; color: #1976d2; font-weight: 600;';
    limitTitle.textContent = 'Current Free Plan';
    
    const limitDetails = document.createElement('p');
    limitDetails.style.cssText = 'margin: 0; font-size: 14px; opacity: 0.9;';
    limitDetails.textContent = `• Maximum ${CONFIG.STORAGE.MAX_SONGS} songs • Basic looping features • Standard support`;
    
    currentLimit.appendChild(limitTitle);
    currentLimit.appendChild(limitDetails);

    const upcomingFeatures = document.createElement('div');
    upcomingFeatures.style.cssText = 'background: rgba(76, 175, 80, 0.1); border: 2px solid #4caf50; border-radius: 12px; padding: 20px; margin-bottom: 20px;';
    
    const featuresTitle = document.createElement('h3');
    featuresTitle.style.cssText = 'margin: 0 0 12px 0; font-size: 18px; color: #4caf50; font-weight: 600;';
    featuresTitle.textContent = '🚀 Premium Features Coming Soon';
    
    const featuresList = document.createElement('div');
    featuresList.style.cssText = 'font-size: 14px; line-height: 1.6;';
    featuresList.innerHTML = `
      <div style="margin-bottom: 8px;">• <strong>Unlimited songs</strong> - Save as many songs as you want</div>
      <div style="margin-bottom: 8px;">• <strong>Advanced looping</strong> - Multiple loops, custom intervals</div>
      <div style="margin-bottom: 8px;">• <strong>Playback speed control</strong> - Fine-tune video speed while looping</div>
      <div style="margin-bottom: 8px;">• <strong>Smart playlists</strong> - Organize songs by genre, mood, etc.</div>
      <div style="margin-bottom: 8px;">• <strong>Cloud sync</strong> - Access your songs across all devices</div>
      <div style="margin-bottom: 8px;">• <strong>Export options</strong> - Download loops as audio files</div>
      <div style="margin-bottom: 8px;">• <strong>Priority support</strong> - Get help when you need it</div>
    `;
    
    upcomingFeatures.appendChild(featuresTitle);
    upcomingFeatures.appendChild(featuresList);

    content.appendChild(currentLimit);
    content.appendChild(upcomingFeatures);

    // Action buttons
    const buttonContainer = document.createElement('div');
    buttonContainer.style.cssText = 'display: flex; gap: 16px;';
    
    const manageSongsBtn = document.createElement('button');
    manageSongsBtn.id = 'modal-manage-songs';
    manageSongsBtn.style.cssText = 'flex: 1; padding: 14px; background: #1976d2; color: white; border: none; border-radius: 10px; cursor: pointer; font-size: 15px; font-weight: 600; transition: all 0.2s ease;';
    manageSongsBtn.textContent = 'Manage Songs';
    manageSongsBtn.addEventListener('mouseenter', () => {
      manageSongsBtn.style.background = '#1565c0';
      manageSongsBtn.style.transform = 'translateY(-2px)';
    });
    manageSongsBtn.addEventListener('mouseleave', () => {
      manageSongsBtn.style.background = '#1976d2';
      manageSongsBtn.style.transform = 'translateY(0)';
    });
    
    const learnMoreBtn = document.createElement('button');
    learnMoreBtn.id = 'modal-learn-more';
    learnMoreBtn.style.cssText = 'flex: 1; padding: 14px; background: #444; color: white; border: none; border-radius: 10px; cursor: pointer; font-size: 15px; font-weight: 600; transition: all 0.2s ease;';
    learnMoreBtn.textContent = 'Learn More';
    learnMoreBtn.addEventListener('mouseenter', () => {
      learnMoreBtn.style.background = '#555';
      learnMoreBtn.style.transform = 'translateY(-2px)';
    });
    learnMoreBtn.addEventListener('mouseleave', () => {
      learnMoreBtn.style.background = '#444';
      learnMoreBtn.style.transform = 'translateY(0)';
    });
    
    buttonContainer.appendChild(manageSongsBtn);
    buttonContainer.appendChild(learnMoreBtn);

    // Assemble modal
    modal.appendChild(closeButton);
    modal.appendChild(header);
    modal.appendChild(content);
    modal.appendChild(buttonContainer);

    this.overlay.appendChild(modal);
    this.activeModal = modal;

    // Animate in with delay to ensure stability
    setTimeout(() => {
      if (this.activeModal && this.overlay) {
        modal.style.transform = 'scale(1)';
      } else {
        console.error('ModalSystem: Modal or overlay missing during animation');
      }
    }, 100);

    // Event listeners
    const closeModal = () => {
      this.forceClose();
    };

    const manageSongs = () => {
      // Replace current upgrade modal content with manage-songs modal
      if (!this.activeModal) return;
      this.renderManageSongsModal(this.activeModal);
    };

    const learnMore = () => {
      // Close modal and show more information
      this.close();
      // You can add additional logic here to show more details
    };

    closeButton.addEventListener('click', closeModal);
    manageSongsBtn.addEventListener('click', manageSongs);
    learnMoreBtn.addEventListener('click', learnMore);

    // Prevent modal from closing when clicking inside it
    modal.addEventListener('click', (e) => {
      e.stopPropagation();
    });

    // Close on escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    }, { once: true });

    // For upgrade modal, don't enable overlay click to close at all
    // This prevents any accidental closing
    // Add flag to prevent auto-closing
    this.overlay._isUpgradeModal = true;
    modal._isUpgradeModal = true;
    
    // Prevent modal content clicks from bubbling to overlay
    modal.addEventListener('click', (e) => {
      e.stopPropagation();
    });
    
    // Simple one-time cleanup of other modals
    try {
      const otherModals = document.querySelectorAll('.ab-modal, .ab-modal-overlay');
      otherModals.forEach(otherModal => {
        if (otherModal !== modal && otherModal !== this.overlay) {
          otherModal.remove();
        }
      });
    } catch (error) {}

    
    // Add observers to detect if modal gets removed unexpectedly
    if (this.overlay && this.activeModal) {
      const overlayObserver = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          if (mutation.type === 'childList') {
            mutation.removedNodes.forEach((node) => {
              if (node === this.overlay) {
                console.error('ModalSystem: OVERLAY WAS REMOVED UNEXPECTEDLY!');
              }
            });
          }
        });
      });
      
      const modalObserver = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          if (mutation.type === 'childList') {
            mutation.removedNodes.forEach((node) => {
              if (node === this.activeModal) {
                console.error('ModalSystem: MODAL WAS REMOVED UNEXPECTEDLY!');
              }
            });
          }
        });
      });
      
      // Observe the document body for overlay removal
      overlayObserver.observe(document.body, { childList: true });
      
      // Observe the overlay for modal removal
      modalObserver.observe(this.overlay, { childList: true });
      
      // Store observers for cleanup
      this.overlay._observer = overlayObserver;
      this.activeModal._observer = modalObserver;
      
      // Also set up a periodic check to ensure modal stays visible
      const checkInterval = setInterval(() => {
        if (this.overlay && this.activeModal) {
          const overlayInDOM = document.body.contains(this.overlay);
          const modalInDOM = this.overlay.contains(this.activeModal);
          
          if (!overlayInDOM) {
            console.error('ModalSystem: OVERLAY NOT IN DOM! Modal was removed without our knowledge.');
            clearInterval(checkInterval);
          } else if (!modalInDOM) {
            console.error('ModalSystem: MODAL NOT IN OVERLAY! Modal content was removed.');
            clearInterval(checkInterval);
          }
        } else {
          clearInterval(checkInterval);
        }
      }, 1000); // Check every second
      
      // Store interval for cleanup
      this.overlay._checkInterval = checkInterval;
    }
  }

  /**
   * Force close modal immediately without animation
   */
  forceClose() {
    if (this.overlay) {
      // Remove click handler if it exists
      if (this.overlay._clickHandler) {
        this.overlay.removeEventListener('click', this.overlay._clickHandler);
        delete this.overlay._clickHandler;
      }
      
      // Clean up observers and intervals
      if (this.overlay._observer) {
        this.overlay._observer.disconnect();
        delete this.overlay._observer;
      }
      if (this.activeModal && this.activeModal._observer) {
        this.activeModal._observer.disconnect();
        delete this.activeModal._observer;
      }
      if (this.overlay._checkInterval) {
        clearInterval(this.overlay._checkInterval);
        delete this.overlay._checkInterval;
      }
      
      // Remove flags
      if (this.overlay._isUpgradeModal) {
        delete this.overlay._isUpgradeModal;
      }
      if (this.activeModal && this.activeModal._isUpgradeModal) {
        delete this.activeModal._isUpgradeModal;
      }
      
      // Trigger close event for cleanup
      if (this.overlay) {
        this.overlay.dispatchEvent(new Event('close'));
      }
      if (this.activeModal) {
        this.activeModal.dispatchEvent(new Event('close'));
      }
      
      this.overlay.remove();
      this.overlay = null;
      this.activeModal = null;
    } else {
    }
  }

  /**
   * Close active modal
   */
  async close() {
    // Capture the current references to avoid closing a newer modal created later
    const overlayToClose = this.overlay;
    const modalToClose = this.activeModal;

    if (!overlayToClose) {
      return;
    }

    // Check if this is an upgrade modal that shouldn't auto-close
    if (overlayToClose._isUpgradeModal && modalToClose && modalToClose._isUpgradeModal) {
      return;
    }

    // Remove click handler if it exists (on the specific overlay being closed)
    if (overlayToClose._clickHandler) {
      overlayToClose.removeEventListener('click', overlayToClose._clickHandler);
      delete overlayToClose._clickHandler;
    }

    // Animate out only the captured elements
    overlayToClose.style.opacity = '0';
    if (modalToClose) {
      modalToClose.style.transform = 'scale(0.9)';
    }

    // Wait for animation
    await new Promise(resolve => setTimeout(resolve, 400));

    // Remove only the captured overlay, if it still exists
    if (overlayToClose && overlayToClose.parentNode) {
      overlayToClose.remove();
    }

    // Null out references only if they still point to the same elements
    if (this.overlay === overlayToClose) {
      this.overlay = null;
    }
    if (this.activeModal === modalToClose) {
      this.activeModal = null;
    }
  }

  /**
   * Check if modal is open
   * @returns {boolean} True if modal is open
   */
  isOpen() {
    return this.overlay !== null;
  }

  /**
   * Destroy modal system
   */
  destroy() {
    this.close();
  }
}
