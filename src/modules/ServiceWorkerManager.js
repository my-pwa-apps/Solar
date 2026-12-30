/**
 * ServiceWorkerManager - Handles service worker registration, updates, and messaging
 * Manages PWA caching and offline functionality
 */
import { DEBUG } from './utils.js';

export class ServiceWorkerManager {
    constructor() {
        this.registration = null;
        this._listenersBound = false;
        this._reloadTriggered = false;
    }

    /**
     * Reload exactly once.
     *
     * Several controller changes during one page lifetime should not trigger
     * duplicate reloads. Only controllerchange proves this page is controlled
     * by the new worker; a skipWaiting acknowledgement can arrive earlier.
     */
    _reloadOnce() {
        if (this._reloadTriggered) return;
        this._reloadTriggered = true;
        window.location.reload();
    }

    /**
     * Initialize service worker if supported
     */
    async init() {
        if (!('serviceWorker' in navigator)) {
            this.setOfflineStatus('offlineCacheUnsupported');
            return;
        }

        // Handle case where load event already fired
        if (document.readyState === 'complete') {
            await this.register();
        } else {
            window.addEventListener('load', async () => {
                await this.register();
            });
        }
    }

    /**
     * Register service worker
     */
    async register() {
        this.setOfflineStatus('offlineCacheChecking');
        if (!this._listenersBound) {
            this._listenersBound = true;
            this.setupControllerChangeListener();
            this.setupMessageListener();
            document.getElementById('offline-cache-retry')?.addEventListener('click', () => this.retryOfflineCache());
        }
        try {
            this.registration = await navigator.serviceWorker.register('./sw.js', {
                scope: './'
            });
            
            if (DEBUG && DEBUG.enabled) console.log('Service Worker registered successfully:', this.registration.scope);
            
            this.setupUpdateListener();
            (this.registration.waiting || this.registration.active)?.postMessage({ type: 'GET_OFFLINE_STATUS' });
            this.cacheXRAssets();
            
        } catch (error) {
            console.warn('Service Worker registration failed:', error);
            this.setOfflineStatus('offlineCacheFailed');
            navigator.serviceWorker.controller?.postMessage({ type: 'GET_OFFLINE_STATUS' });
        }
    }

    /** Keep VR controller models offline, but only on headsets. */
    async cacheXRAssets() {
        const supported = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
        if (!supported) return;
        const ready = await navigator.serviceWorker.ready;
        ready.active?.postMessage({ type: 'CACHE_XR_ASSETS' });
    }

    setOfflineStatus(key) {
        const status = document.getElementById('offline-cache-status');
        if (status) {
            status.dataset.i18n = key;
            status.textContent = window.t?.(key) || key;
        }
        document.getElementById('offline-cache-retry')?.classList.toggle('hidden',
            key !== 'offlineCacheFailed' && key !== 'offlineCachePartial');
    }

    async retryOfflineCache() {
        this.setOfflineStatus('offlineCacheChecking');
        const worker = this.registration?.waiting || this.registration?.active || navigator.serviceWorker.controller;
        if (worker) worker.postMessage({ type: 'RETRY_OFFLINE_CACHE' });
        else await this.register();
    }

    /**
     * Setup update detection
     */
    setupUpdateListener() {
        if (!this.registration) return;
        // register() resolves to the same registration object for a given scope,
        // so a retry would otherwise stack a second 'updatefound' handler.
        if (this._updateListenerTarget !== this.registration) {
            this._updateListenerTarget = this.registration;
            this.registration.addEventListener('updatefound', () => {
                const newWorker = this.registration.installing;
                if (!newWorker) return;
                if (DEBUG && DEBUG.enabled) console.log('Service Worker update found');

                const onStateChange = () => {
                    if (newWorker.state === 'installed') newWorker.postMessage({ type: 'GET_OFFLINE_STATUS' });
                    if (newWorker.state === 'redundant') this.setOfflineStatus('offlineCacheFailed');
                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                        this.showUpdateNotification();
                    }
                };
                newWorker.addEventListener('statechange', onStateChange);
                onStateChange();
            });
        }
        // The worker may have finished installing before register() or before
        // this page attached its updatefound listener.
        if (this.registration.waiting) this.showUpdateNotification();
    }

    /**
     * Setup controller change listener
     */
    setupControllerChangeListener() {
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (DEBUG && DEBUG.enabled) console.log('New Service Worker activated');
            this._reloadOnce();
        });
    }

    /**
     * Setup message listener for SW communication
     */
    setupMessageListener() {
        navigator.serviceWorker.addEventListener('message', (event) => {
            const msg = event.data;
            if (!msg || !msg.type) return;
            
            switch (msg.type) {
                case 'SW_INSTALLED':
                    if (DEBUG && DEBUG.enabled) console.log('[SW] Installed version', msg.version);
                    this.setOfflineStatus(msg.optionalMissing ? 'offlineCachePartial' : 'offlineCacheReady');
                    break;
                case 'SW_CACHE_STATUS':
                    this.setOfflineStatus(msg.requiredMissing ? 'offlineCacheFailed'
                        : msg.optionalMissing ? 'offlineCachePartial' : 'offlineCacheReady');
                    break;
                case 'SW_INSTALL_FAILED':
                    console.warn('[SW] Offline installation failed:', msg.message);
                    this.setOfflineStatus('offlineCacheFailed');
                    break;
                case 'SW_ACTIVATED':
                    if (DEBUG && DEBUG.enabled) console.log('[SW] Activated version', msg.version);
                    break;
                case 'SW_SKIP_WAITING_COMPLETE':
                    if (DEBUG && DEBUG.enabled) console.log('[SW] Skip waiting requested; awaiting controller change');
                    break;
                case 'SW_CACHE_WRITE_FAILED':
                    // Report storage degradation even when debug logging is disabled.
                    console.warn('[SW] Cache write failed; online response was still served:', msg);
                    this.setOfflineStatus('offlineCachePartial');
                    break;
                case 'SW_CACHE_READ_FAILED':
                    console.warn('[SW] Cache read failed; falling back to network:', msg);
                    this.setOfflineStatus('offlineCacheFailed');
                    break;
            }
        });
    }

    /**
     * Show update notification UI
     */
    showUpdateNotification() {
        const notification = document.getElementById('update-notification');
        if (!notification) return;
        
        // Guard against stacking listeners from repeated calls
        if (this._updateNotificationShown) return;
        this._updateNotificationShown = true;
        
        notification.classList.remove('hidden');
        notification.setAttribute('aria-hidden', 'false');

        const reloadButton = document.getElementById('update-reload');
        const dismissButton = document.getElementById('update-dismiss');
        const cleanup = () => {
            reloadButton?.removeEventListener('click', onReload);
            dismissButton?.removeEventListener('click', onDismiss);
        };
        const onReload = () => {
            cleanup();
            const waiting = this.registration?.waiting;
            if (waiting) {
                waiting.postMessage({ type: 'SKIP_WAITING' });
            } else {
                window.location.reload();
            }
        };
        const onDismiss = () => {
            cleanup();
            notification.classList.add('hidden');
            notification.setAttribute('aria-hidden', 'true');
            this._updateNotificationShown = false; // Allow showing again for future updates
        };
        reloadButton?.addEventListener('click', onReload);
        dismissButton?.addEventListener('click', onDismiss);
    }
}

// Create singleton instance
export const serviceWorkerManager = new ServiceWorkerManager();

