// Looper for YouTube Notification System
import { CONFIG, CSS_CLASSES } from '../constants/config.js';
import { prefersReducedMotion } from '../utils/helpers.js';

/**
 * Manages user notifications and feedback messages
 */
export class NotificationSystem {
  constructor() {
    this.notifications = new Map();
    this.queue = [];
    this.isProcessingQueue = false;
    this.maxNotifications = 3;
    this.defaultDuration = CONFIG.UI.NOTIFICATION_DURATION;
  }

  /**
   * Show a notification
   * @param {string} message - Notification message
   * @param {string} type - Notification type ('info', 'success', 'warning', 'error')
   * @param {Object} options - Additional options
   */
  show(message, type = 'info', options = {}) {
    const notification = {
      id: this.generateId(),
      message,
      type,
      duration: options.duration || this.defaultDuration,
      persistent: options.persistent || false,
      actions: options.actions || [],
      icon: options.icon || this.getDefaultIcon(type),
      position: options.position || 'top-left',
      priority: options.priority || 0,
      timestamp: Date.now()
    };

    if (options.immediate) {
      this.displayNotification(notification);
    } else {
      this.queueNotification(notification);
    }

    return notification.id;
  }

  /**
   * Show success notification
   * @param {string} message - Success message
   * @param {Object} options - Additional options
   */
  success(message, options = {}) {
    return this.show(message, 'success', { ...options, icon: '✅' });
  }

  /**
   * Show error notification
   * @param {string} message - Error message
   * @param {Object} options - Additional options
   */
  error(message, options = {}) {
    return this.show(message, 'error', { 
      ...options, 
      icon: '❌',
      duration: options.duration || this.defaultDuration * 2 
    });
  }

  /**
   * Show warning notification
   * @param {string} message - Warning message
   * @param {Object} options - Additional options
   */
  warning(message, options = {}) {
    return this.show(message, 'warning', { 
      ...options, 
      icon: '⚠️',
      duration: options.duration || this.defaultDuration * 1.5 
    });
  }

  /**
   * Show info notification
   * @param {string} message - Info message
   * @param {Object} options - Additional options
   */
  info(message, options = {}) {
    return this.show(message, 'info', { ...options, icon: 'ℹ️' });
  }

  /**
   * Show loading notification
   * @param {string} message - Loading message
   * @param {Object} options - Additional options
   */
  loading(message, options = {}) {
    return this.show(message, 'loading', { 
      ...options, 
      icon: '⏳',
      persistent: true,
      duration: 0
    });
  }

  /**
   * Queue notification for display
   * @param {Object} notification - Notification object
   */
  queueNotification(notification) {
    // Remove any existing notification with the same message
    this.queue = this.queue.filter(n => n.message !== notification.message);
    
    // Insert based on priority
    const insertIndex = this.queue.findIndex(n => n.priority < notification.priority);
    if (insertIndex === -1) {
      this.queue.push(notification);
    } else {
      this.queue.splice(insertIndex, 0, notification);
    }

    this.processQueue();
  }

  /**
   * Process notification queue
   */
  async processQueue() {
    if (this.isProcessingQueue || this.queue.length === 0) return;

    this.isProcessingQueue = true;

    while (this.queue.length > 0 && this.notifications.size < this.maxNotifications) {
      const notification = this.queue.shift();
      await this.displayNotification(notification);
      
      // Small delay between notifications
      if (this.queue.length > 0) {
        await this.delay(100);
      }
    }

    this.isProcessingQueue = false;
  }

  /**
   * Display a notification
   * @param {Object} notification - Notification object
   */
  async displayNotification(notification) {
    const element = this.createNotificationElement(notification);
    this.notifications.set(notification.id, { ...notification, element });

    // Set initial position before adding to DOM to avoid visual jumps
    this.setInitialPosition(element, notification);

    document.body.appendChild(element);

    // Update positions of all notifications first
    this.updatePositions();

    // Then animate in
    await this.animateIn(element);

    // Auto-remove if not persistent
    if (!notification.persistent && notification.duration > 0) {
      setTimeout(() => {
        this.remove(notification.id);
      }, notification.duration);
    }
  }

  /**
   * Set initial position for notification element
   * @param {HTMLElement} element - Notification element
   * @param {Object} notification - Notification object
   */
  setInitialPosition(element, notification) {
    // Set the base position immediately to avoid visual jumps
    switch (notification.position) {
      case 'top-left':
        element.style.top = '20px';
        element.style.left = '20px';
        element.style.transform = 'translateX(-20px)'; // Start off-screen for animation
        element.style.right = 'auto';
        element.style.bottom = 'auto';
        break;
        
      case 'top-right':
        element.style.top = '20px';
        element.style.right = '20px';
        element.style.transform = 'translateX(20px)'; // Start off-screen for animation
        element.style.left = 'auto';
        element.style.bottom = 'auto';
        break;
        
      case 'top':
        element.style.top = '20px';
        element.style.left = '50%';
        element.style.transform = 'translateX(-50%) translateY(-20px)';
        element.style.right = 'auto';
        element.style.bottom = 'auto';
        break;
        
      case 'bottom':
        element.style.bottom = '20px';
        element.style.left = '50%';
        element.style.transform = 'translateX(-50%) translateY(20px)';
        element.style.right = 'auto';
        element.style.top = 'auto';
        break;
        
      case 'center':
      default:
        element.style.top = '50%';
        element.style.left = '50%';
        element.style.transform = 'translate(-50%, -50%) translateY(-20px)';
        element.style.right = 'auto';
        element.style.bottom = 'auto';
        break;
    }
  }

  /**
   * Create notification element
   * @param {Object} notification - Notification object
   * @returns {HTMLElement} Notification element
   */
  createNotificationElement(notification) {
    const element = document.createElement('div');
    element.className = `${CSS_CLASSES.NOTIFICATION} ${CSS_CLASSES.NOTIFICATION}-${notification.type}`;
    element.setAttribute('data-notification-id', notification.id);
    element.setAttribute('role', 'alert');
    element.setAttribute('aria-live', 'polite');

    // Base styles
    element.style.cssText = `
      position: fixed;
      z-index: ${CONFIG.UI.Z_INDEX.NOTIFICATIONS};
      pointer-events: auto;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      border-radius: 8px;
      padding: 12px 16px;
      margin: 4px;
      max-width: 400px;
      word-wrap: break-word;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.2);
      opacity: 0;
      transition: all 0.3s ease;
    `;

    // Type-specific styles
    const typeStyles = this.getTypeStyles(notification.type);
    Object.assign(element.style, typeStyles);

    // Content - Create elements safely without innerHTML
    this.createNotificationContent(element, notification);

    // Event listeners
    this.setupNotificationEvents(element, notification);

    return element;
  }

  /**
   * Generate notification HTML
   * @param {Object} notification - Notification object
   * @returns {string} HTML string
   */
  generateNotificationHTML(notification) {
    const hasActions = notification.actions && notification.actions.length > 0;
    
    return `
      <div style="display: flex; align-items: flex-start; gap: 8px;">
        ${notification.icon ? `<span style="flex-shrink: 0; font-size: 16px;">${notification.icon}</span>` : ''}
        <div style="flex: 1;">
          <div style="margin-bottom: ${hasActions ? '8px' : '0'};">
            ${notification.message}
          </div>
          ${hasActions ? this.generateActionsHTML(notification.actions) : ''}
        </div>
        ${!notification.persistent ? `
          <button class="notification-close" style="
            background: none;
            border: none;
            color: inherit;
            cursor: pointer;
            padding: 0;
            margin-left: 8px;
            opacity: 0.7;
            font-size: 16px;
            line-height: 1;
            flex-shrink: 0;
          " title="Close">✕</button>
        ` : ''}
      </div>
    `;
  }

  /**
   * Generate actions HTML
   * @param {Array} actions - Action buttons
   * @returns {string} HTML string
   */
  generateActionsHTML(actions) {
    return `
      <div style="display: flex; gap: 8px; margin-top: 8px;">
        ${actions.map(action => `
          <button class="notification-action" data-action="${action.id}" style="
            background: rgba(255, 255, 255, 0.2);
            border: 1px solid rgba(255, 255, 255, 0.3);
            color: inherit;
            padding: 4px 12px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 12px;
            transition: all 0.2s ease;
          ">
            ${action.label}
          </button>
        `).join('')}
      </div>
    `;
  }

  /**
   * Setup notification event listeners
   * @param {HTMLElement} element - Notification element
   * @param {Object} notification - Notification object
   */
  setupNotificationEvents(element, notification) {
    // Close button
    const closeBtn = element.querySelector('.notification-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        this.remove(notification.id);
      });
    }

    // Action buttons
    const actionBtns = element.querySelectorAll('.notification-action');
    actionBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const actionId = e.target.getAttribute('data-action');
        const action = notification.actions.find(a => a.id === actionId);
        if (action && action.handler) {
          action.handler(notification.id);
        }
      });

      // Hover effects
      btn.addEventListener('mouseenter', () => {
        btn.style.background = 'rgba(255, 255, 255, 0.3)';
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.background = 'rgba(255, 255, 255, 0.2)';
      });
    });

    // Auto-hide on click (for info notifications)
    if (notification.type === 'info' && !notification.persistent) {
      element.addEventListener('click', () => {
        this.remove(notification.id);
      });
    }

    // Hover to pause auto-hide
    let isPaused = false;
    element.addEventListener('mouseenter', () => {
      isPaused = true;
      element.style.opacity = '1';
    });
    element.addEventListener('mouseleave', () => {
      isPaused = false;
    });
  }

  /**
   * Create notification content safely without innerHTML
   * @param {HTMLElement} element - Notification element
   * @param {Object} notification - Notification object
   */
  createNotificationContent(element, notification) {
    // Create main container
    const container = document.createElement('div');
    container.style.cssText = 'display: flex; align-items: flex-start; gap: 8px;';
    
    // Add icon if present
    if (notification.icon) {
      const iconSpan = document.createElement('span');
      iconSpan.style.cssText = 'flex-shrink: 0; font-size: 16px;';
      iconSpan.textContent = notification.icon;
      container.appendChild(iconSpan);
    }
    
    // Add message content
    const contentDiv = document.createElement('div');
    contentDiv.style.cssText = 'flex: 1;';
    
    const messageDiv = document.createElement('div');
    messageDiv.style.cssText = `margin-bottom: ${notification.actions && notification.actions.length > 0 ? '8px' : '0'};`;
    messageDiv.textContent = notification.message;
    contentDiv.appendChild(messageDiv);
    
    // Add actions if present
    if (notification.actions && notification.actions.length > 0) {
      const actionsDiv = this.createActionsElement(notification.actions);
      contentDiv.appendChild(actionsDiv);
    }
    
    container.appendChild(contentDiv);
    
    // Add close button if not persistent
    if (!notification.persistent) {
      const closeBtn = document.createElement('button');
      closeBtn.className = 'notification-close';
      closeBtn.style.cssText = `
        background: none;
        border: none;
        color: inherit;
        cursor: pointer;
        padding: 0;
        margin-left: 8px;
        opacity: 0.7;
        font-size: 16px;
        line-height: 1;
        flex-shrink: 0;
      `;
      closeBtn.title = 'Close';
      closeBtn.textContent = '✕';
      container.appendChild(closeBtn);
    }
    
    element.appendChild(container);
  }

  /**
   * Create actions element safely
   * @param {Array} actions - Action buttons
   * @returns {HTMLElement} Actions container
   */
  createActionsElement(actions) {
    const actionsDiv = document.createElement('div');
    actionsDiv.style.cssText = 'display: flex; gap: 8px; margin-top: 8px;';
    
    actions.forEach(action => {
      const actionBtn = document.createElement('button');
      actionBtn.className = 'notification-action';
      actionBtn.setAttribute('data-action', action.id);
      actionBtn.style.cssText = `
        background: rgba(255, 255, 255, 0.2);
        border: 1px solid rgba(255, 255, 255, 0.3);
        color: inherit;
        padding: 4px 12px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
        transition: all 0.2s ease;
      `;
      actionBtn.textContent = action.label;
      actionsDiv.appendChild(actionBtn);
    });
    
    return actionsDiv;
  }

  /**
   * Get type-specific styles
   * @param {string} type - Notification type
   * @returns {Object} Style object
   */
  getTypeStyles(type) {
    const styles = {
      info: {
        background: 'rgba(33, 150, 243, 0.9)',
        color: 'white'
      },
      success: {
        background: 'rgba(76, 175, 80, 0.9)',
        color: 'white'
      },
      warning: {
        background: 'rgba(255, 152, 0, 0.9)',
        color: 'white'
      },
      error: {
        background: 'rgba(244, 67, 54, 0.9)',
        color: 'white'
      },
      loading: {
        background: 'rgba(156, 39, 176, 0.9)',
        color: 'white'
      }
    };

    return styles[type] || styles.info;
  }

  /**
   * Get default icon for type
   * @param {string} type - Notification type
   * @returns {string} Icon
   */
  getDefaultIcon(type) {
    const icons = {
      info: 'ℹ️',
      success: '✅',
      warning: '⚠️',
      error: '❌',
      loading: '⏳'
    };

    return icons[type] || icons.info;
  }

  /**
   * Animate notification in
   * @param {HTMLElement} element - Notification element
   */
  async animateIn(element) {
    if (prefersReducedMotion()) {
      element.style.opacity = '1';
      return;
    }

    // Force reflow to ensure initial position is applied
    element.offsetHeight;

    // Get notification data
    const notificationId = element.getAttribute('data-notification-id');
    const notification = this.notifications.get(notificationId);

    // Animate to final position
    element.style.opacity = '1';
    
    // Set final transform based on position
    if (notification && (notification.position === 'top-left' || notification.position === 'top-right')) {
      element.style.transform = 'none';
    } else if (notification && notification.position === 'top') {
      element.style.transform = 'translateX(-50%)';
    } else if (notification && notification.position === 'bottom') {
      element.style.transform = 'translateX(-50%)';
    } else {
      // center position
      element.style.transform = 'translate(-50%, -50%)';
    }

    // Wait for animation
    await this.delay(300);
  }

  /**
   * Animate notification out
   * @param {HTMLElement} element - Notification element
   */
  async animateOut(element) {
    if (prefersReducedMotion()) {
      element.style.opacity = '0';
      await this.delay(50);
      return;
    }

    const notificationId = element.getAttribute('data-notification-id');
    const notification = this.notifications.get(notificationId);

    element.style.opacity = '0';
    
    if (notification && notification.position === 'top-left') {
      element.style.transform = 'translateX(-20px) scale(0.95)';
    } else if (notification && notification.position === 'top-right') {
      element.style.transform = 'translateX(20px) scale(0.95)';
    } else {
      element.style.transform = 'translateY(-20px) scale(0.95)';
    }

    // Wait for animation
    await this.delay(300);
  }

  /**
   * Update positions of all notifications
   */
  updatePositions() {
    const notifications = Array.from(this.notifications.values())
      .sort((a, b) => a.timestamp - b.timestamp);

    let topOffset = 20;
    let topLeftOffset = 20;
    let topRightOffset = 20;
    let centerOffset = 0;
    let bottomOffset = 20;

    notifications.forEach(({ element, position }) => {
      // Preserve current transform during animation if element is transitioning
      const currentOpacity = parseFloat(element.style.opacity || '1');
      const isAnimating = currentOpacity < 1;
      
      switch (position) {
        case 'top':
          element.style.top = `${topOffset}px`;
          element.style.left = '50%';
          if (!isAnimating) element.style.transform = 'translateX(-50%)';
          element.style.right = 'auto';
          element.style.bottom = 'auto';
          topOffset += element.offsetHeight + 8;
          break;
          
        case 'top-left':
          element.style.top = `${topLeftOffset}px`;
          element.style.left = '20px';
          if (!isAnimating) element.style.transform = 'none';
          element.style.right = 'auto';
          element.style.bottom = 'auto';
          topLeftOffset += element.offsetHeight + 8;
          break;
          
        case 'top-right':
          element.style.top = `${topRightOffset}px`;
          element.style.right = '20px';
          if (!isAnimating) element.style.transform = 'none';
          element.style.left = 'auto';
          element.style.bottom = 'auto';
          topRightOffset += element.offsetHeight + 8;
          break;
          
        case 'bottom':
          element.style.bottom = `${bottomOffset}px`;
          element.style.left = '50%';
          if (!isAnimating) element.style.transform = 'translateX(-50%)';
          element.style.right = 'auto';
          element.style.top = 'auto';
          bottomOffset += element.offsetHeight + 8;
          break;
          
        case 'center':
        default:
          element.style.top = '50%';
          element.style.left = '50%';
          if (!isAnimating) element.style.transform = `translate(-50%, calc(-50% + ${centerOffset}px))`;
          element.style.right = 'auto';
          element.style.bottom = 'auto';
          centerOffset += (element.offsetHeight + 8) * (notifications.indexOf(this.notifications.get(element.getAttribute('data-notification-id'))) % 2 === 0 ? 1 : -1);
          break;
      }
    });
  }

  /**
   * Remove notification
   * @param {string} id - Notification ID
   */
  async remove(id) {
    const notification = this.notifications.get(id);
    if (!notification) return;

    await this.animateOut(notification.element);
    
    if (notification.element.parentNode) {
      notification.element.remove();
    }
    
    this.notifications.delete(id);
    this.updatePositions();
    
    // Process queue if there are waiting notifications
    this.processQueue();
  }

  /**
   * Update notification
   * @param {string} id - Notification ID
   * @param {Object} updates - Updates to apply
   */
  update(id, updates) {
    const notification = this.notifications.get(id);
    if (!notification) return;

    // Update notification object
    Object.assign(notification, updates);

    // Update element content if message changed
    if (updates.message) {
      const contentDiv = notification.element.querySelector('div > div');
      if (contentDiv) {
        contentDiv.textContent = updates.message;
      }
    }

    // Update type styles if type changed
    if (updates.type) {
      const typeStyles = this.getTypeStyles(updates.type);
      Object.assign(notification.element.style, typeStyles);
    }
  }

  /**
   * Remove all notifications
   */
  clear() {
    const promises = Array.from(this.notifications.keys()).map(id => this.remove(id));
    return Promise.all(promises);
  }

  /**
   * Remove notifications by type
   * @param {string} type - Notification type to remove
   */
  clearByType(type) {
    const toRemove = Array.from(this.notifications.values())
      .filter(n => n.type === type)
      .map(n => n.id);
    
    return Promise.all(toRemove.map(id => this.remove(id)));
  }

  /**
   * Get notification by ID
   * @param {string} id - Notification ID
   * @returns {Object|null} Notification object
   */
  get(id) {
    return this.notifications.get(id) || null;
  }

  /**
   * Check if notification exists
   * @param {string} id - Notification ID
   * @returns {boolean} True if exists
   */
  has(id) {
    return this.notifications.has(id);
  }

  /**
   * Get all active notifications
   * @returns {Array} Array of notification objects
   */
  getAll() {
    return Array.from(this.notifications.values());
  }

  /**
   * Generate unique ID
   * @returns {string} Unique ID
   */
  generateId() {
    return `notification_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Delay utility
   * @param {number} ms - Milliseconds to delay
   * @returns {Promise} Promise that resolves after delay
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Destroy notification system
   */
  destroy() {
    this.clear();
    this.queue = [];
    this.notifications.clear();
  }
}
