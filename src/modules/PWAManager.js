/**
 * PWAManager - Handles Progressive Web App functionality
 * Manages installation prompts, offline detection, shortcuts, and platform-specific behaviors
 */
import { DEBUG } from './utils.js';
import { safeGetItem, safeSetItem } from './storage.js';
import { focusTrap } from './FocusTrap.js';
const t = (key) => (window.t || ((key) => key))(key);

export class PWAManager {
    constructor() {
        this.deferredPrompt = null;
        this.installPromptShown = false;
        this.installPromptTimer = null;
        this.INSTALL_DELAY_MS = 30000; // 30s delay before auto showing prompt (desktop)
        this.INSTALL_DELAY_ANDROID_MS = 10000; // 10s delay for Android
        
        // Platform detection
        const ua = navigator.userAgent || navigator.vendor || window.opera;
        this.platform = {
            isIOS: /iPhone|iPad|iPod/i.test(ua) && !window.MSStream,
            isAndroid: /Android/i.test(ua),
            isWindows: /Windows NT/i.test(ua),
            isEdge: /Edg\//i.test(ua),
            isSafari: /^((?!chrome|android).)*safari/i.test(ua)
        };
    }

    /**
     * Initialize PWA functionality
     */
    init() {
        this.setupOfflineDetection();
        this.setupInstallPrompt();
        this.handleURLShortcuts();
        this.handlePWAMode();
    }

    /**
     * Check if running as installed PWA
     */
    isPWA() {
        return window.matchMedia('(display-mode: standalone)').matches ||
               window.navigator.standalone === true ||
               document.referrer.includes('android-app://');
    }

    /**
     * Setup offline/online detection
     */
    setupOfflineDetection() {
        const updateOnlineStatus = () => {
            const offlineIndicator = document.getElementById('offline-indicator');
            if (!offlineIndicator) return;
            
            if (!navigator.onLine) {
                offlineIndicator.classList.remove('hidden');
                offlineIndicator.setAttribute('aria-hidden', 'false');
            } else {
                offlineIndicator.classList.add('hidden');
                offlineIndicator.setAttribute('aria-hidden', 'true');
            }
        };
        
        window.addEventListener('online', updateOnlineStatus);
        window.addEventListener('offline', updateOnlineStatus);
        // Check initial status immediately if page already loaded, else wait for load
        if (document.readyState === 'complete') {
            updateOnlineStatus();
        } else {
            window.addEventListener('load', updateOnlineStatus);
        }
    }

    /**
     * Check if app is already installed via getInstalledRelatedApps API.
     * Detects Windows Store installs and PWA installs from Edge.
     */
    async isAppAlreadyInstalled() {
        if (!('getInstalledRelatedApps' in navigator)) return false;
        try {
            const relatedApps = await navigator.getInstalledRelatedApps();
            if (relatedApps.length > 0) {
                if (DEBUG && DEBUG.enabled) {
                    console.log('[PWA] Related apps found:', relatedApps.map(a => `${a.platform}:${a.id || a.url}`));
                }
                return true;
            }
        } catch (e) {
            if (DEBUG && DEBUG.enabled) console.warn('[PWA] getInstalledRelatedApps() failed:', e);
        }
        return false;
    }

    /**
     * Schedule the install prompt with platform-appropriate delay.
     * Called when we have a valid deferred prompt and want to show it.
     */
    scheduleInstallPrompt() {
        if (safeGetItem('installPromptDismissed')) return;
        const delay = this.platform.isAndroid ? this.INSTALL_DELAY_ANDROID_MS : this.INSTALL_DELAY_MS;
        if (DEBUG && DEBUG.enabled) console.log(`[PWA] Scheduling install prompt in ${delay}ms`);
        if (this.installPromptTimer) {
            clearTimeout(this.installPromptTimer);
        }
        this.installPromptTimer = window.setTimeout(() => {
            this.installPromptTimer = null;
            this.showInstallPrompt();
        }, delay);
    }

    setInstallPromptVisibility(isVisible) {
        const promptElement = document.getElementById('install-prompt');
        if (!promptElement) return null;

        promptElement.classList.toggle('hidden', !isVisible);
        promptElement.setAttribute('aria-hidden', isVisible ? 'false' : 'true');

        if (isVisible) {
            requestAnimationFrame(() => {
                if (!promptElement.classList.contains('hidden')) focusTrap.open(promptElement);
            });
        } else {
            focusTrap.close(promptElement);
        }

        return promptElement;
    }

    /**
     * Process a beforeinstallprompt event (whether captured early or via listener).
     */
    async processInstallPromptEvent(e) {
        if (DEBUG && DEBUG.enabled) console.log('[PWA] Processing beforeinstallprompt event');
        this.deferredPrompt = e;

        if (this.isPWA()) {
            if (DEBUG && DEBUG.enabled) console.log('[PWA] Already running as installed PWA, skipping prompt');
            return;
        }

        // On Windows, check if app is already installed from the Windows Store
        if (this.platform.isWindows || this.platform.isEdge) {
            const alreadyInstalled = await this.isAppAlreadyInstalled();
            if (alreadyInstalled) {
                if (DEBUG && DEBUG.enabled) console.log('[PWA] App already installed (Windows Store/Edge PWA), skipping prompt');
                return;
            }
        }

        this.scheduleInstallPrompt();
    }

    /**
     * Setup install prompt handling.
     * Picks up early-captured event from index.html and listens for future events.
     */
    setupInstallPrompt() {
        // A first-run tutorial must not be covered by the install prompt.
        if (!safeGetItem('space_voyage_onboarding_complete') && document.getElementById('onboarding-overlay')
            && document.documentElement.dataset.onboarding !== 'done') {
            document.documentElement.dataset.onboarding = 'pending';
        }

        // Check if beforeinstallprompt was captured by the early inline script
        // (fires before module scripts finish loading, especially on slow connections)
        if (window.__deferredInstallPrompt) {
            if (DEBUG && DEBUG.enabled) console.log('[PWA] Using early-captured beforeinstallprompt event');
            this.processInstallPromptEvent(window.__deferredInstallPrompt);
            window.__deferredInstallPrompt = null;
        }

        // Listen for future events (e.g. if user re-visits after dismissing)
        window.addEventListener('beforeinstallprompt', (e) => {
            if (DEBUG && DEBUG.enabled) console.log('[PWA] beforeinstallprompt fired (listener)');
            e.preventDefault();
            this.processInstallPromptEvent(e);
        });

        // Handle iOS manually (beforeinstallprompt never fires on iOS)
        if (this.platform.isIOS && !this.isPWA() && !safeGetItem('installPromptDismissed')) {
            setTimeout(() => this.showIOSInstructions(), this.INSTALL_DELAY_MS);
        }

        // Track installation
        window.addEventListener('appinstalled', () => {
            if (DEBUG && DEBUG.enabled) console.log('[PWA] App was installed successfully');
            this.setInstallPromptVisibility(false);
            this.deferredPrompt = null;
            this.installPromptShown = false;
            if (this.installPromptTimer) {
                clearTimeout(this.installPromptTimer);
                this.installPromptTimer = null;
            }
        });

        // Expose public function
        window.showInstallPromotion = () => this.showInstallPrompt();
    }

    /**
     * Show install prompt UI
     */
    showInstallPrompt() {
        if (this._deferUntilOnboarded()) return;

        // For iOS display instructions
        if (this.platform.isIOS) {
            this.showIOSInstructions();
            return;
        }
        
        if (this.installPromptShown || this.isPWA()) return;
        
        // Must have a deferred prompt event to trigger native install
        if (!this.deferredPrompt) return;
        
        const promptElement = this.setInstallPromptVisibility(true);
        if (!promptElement) return;
        
        this.installPromptShown = true;
        
        // Accept button
        const acceptBtn = document.getElementById('install-accept');
        if (acceptBtn) {
            acceptBtn.dataset.i18n = 'installButton';
            acceptBtn.textContent = window.t?.('installButton') || 'Install';
            
            acceptBtn.addEventListener('click', async () => {
                this.setInstallPromptVisibility(false);
                if (this.deferredPrompt) {
                    this.deferredPrompt.prompt();
                    const { outcome } = await this.deferredPrompt.userChoice;
                    if (DEBUG && DEBUG.enabled) console.log('[PWA] UserChoice:', outcome);
                    this.deferredPrompt = null;
                    this.installPromptShown = false;
                }
            }, { once: true });
        }
        
        // Dismiss button
        document.getElementById('install-dismiss')?.addEventListener('click', () => {
            this.setInstallPromptVisibility(false);
            safeSetItem('installPromptDismissed', 'true');
            this.installPromptShown = false;
        }, { once: true });
    }

    _deferUntilOnboarded() {
        if (document.documentElement.dataset.onboarding !== 'pending') return false;
        if (!this._awaitingOnboarding) {
            this._awaitingOnboarding = true;
            window.addEventListener('onboarding-closed', () => {
                this._awaitingOnboarding = false;
                this.scheduleInstallPrompt();
            }, { once: true });
        }
        return true;
    }

    /**
     * Show iOS-specific instructions
     */
    showIOSInstructions() {
        if (this.installPromptShown || this.isPWA() || this._deferUntilOnboarded()) return;
        
        this.installPromptShown = true;
        const promptElement = this.setInstallPromptVisibility(true);
        if (!promptElement) return;
        
        const iconDiv = promptElement.querySelector('.install-icon');
        if (iconDiv) iconDiv.textContent = '🧭';
        
        const title = document.getElementById('install-title');
        if (title) {
            title.dataset.i18n = 'iosInstallTitle';
            title.textContent = t('iosInstallTitle');
        }
        
        const msgP = promptElement.querySelector('p');
        if (msgP) {
            msgP.dataset.i18n = 'iosInstallMessage';
            msgP.textContent = t('iosInstallMessage');
        }
        
        const buttons = promptElement.querySelector('.install-buttons');
        if (buttons) {
            const dismiss = document.getElementById('install-dismiss');
            const accept = document.getElementById('install-accept');
            if (accept) accept.style.display = 'none';
            if (dismiss) {
                dismiss.dataset.i18n = 'gotIt';
                dismiss.textContent = t('gotIt');
                dismiss.addEventListener('click', () => {
                    this.setInstallPromptVisibility(false);
                    safeSetItem('installPromptDismissed', 'true');
                    this.installPromptShown = false;
                }, { once: true });
            }
        }
    }

    /**
     * Handle URL parameters for shortcuts
     */
    handleURLShortcuts() {
        const params = new URLSearchParams(window.location.search);
        
        if (params.has('planet')) {
            const planet = params.get('planet');
            if (DEBUG && DEBUG.enabled) console.log(`Shortcut: Navigating to ${planet}`);
            window.startupPlanet = planet;
        }
        
        if (params.has('vr') && params.get('vr') === 'true') {
            if (DEBUG && DEBUG.enabled) console.log('Shortcut: VR mode requested');
            window.startupVR = true;
        }
    }

    /**
     * Handle PWA mode setup
     */
    handlePWAMode() {
        if (this.isPWA()) {
            if (DEBUG && DEBUG.enabled) console.log('Running as installed PWA');
            document.body.classList.add('pwa-mode');
            
            // Hide install prompt if somehow visible
            const installPrompt = document.getElementById('install-prompt');
            if (installPrompt) {
                installPrompt.classList.add('hidden');
                installPrompt.setAttribute('aria-hidden', 'true');
            }
        }
    }

    /**
     * Get platform information
     */
    getPlatformInfo() {
        return this.platform;
    }
}

// Create singleton instance
export const pwaManager = new PWAManager();
