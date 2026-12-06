import { useEffect, useRef } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

interface AndroidNativeBridgeOptions {
  currentView: 'portal' | 'register' | 'admin' | 'staff' | 'shop';
  isAuthModalOpen: boolean;
  onCloseAuthModal: () => void;
  onNavigateToPortal: () => void;
  onNotifyExitPrompt: () => void;
}

export function useAndroidNativeBridge({
  currentView,
  isAuthModalOpen,
  onCloseAuthModal,
  onNavigateToPortal,
  onNotifyExitPrompt,
}: AndroidNativeBridgeOptions) {
  const lastBackPressRef = useRef<number>(0);

  // One-time native platform setup: class flag, teal status bar, splash screen
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    document.documentElement.classList.add('android-native');

    const initNativeChrome = async () => {
      try {
        await StatusBar.setOverlaysWebView({ overlay: false });
        await StatusBar.setBackgroundColor({ color: '#0f766e' });
        await StatusBar.setStyle({ style: Style.Dark });
      } catch {
        // Ignore if StatusBar plugin is unavailable in current runtime
      }

      try {
        await SplashScreen.hide({ fadeOutDuration: 220 });
      } catch {
        // Ignore if SplashScreen already auto-hid
      }
    };

    void initNativeChrome();

    return () => {
      document.documentElement.classList.remove('android-native');
    };
  }, []);

  // Android hardware Back button handling
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    let listenerHandle: { remove: () => Promise<void> } | null = null;

    const setupBackListener = async () => {
      try {
        listenerHandle = await CapApp.addListener('backButton', () => {
          // 1. Close Unified Auth modal if open
          if (isAuthModalOpen) {
            onCloseAuthModal();
            return;
          }

          // 2. Close any open in-app modal/dialog that exposes a close trigger
          const openModalCloseBtn = document.querySelector<HTMLButtonElement>(
            '[data-android-modal-close="true"]'
          );
          if (openModalCloseBtn) {
            openModalCloseBtn.click();
            return;
          }

          // 3. Step back from Admin / Staff / Shop dashboards to Customer Portal
          if (currentView !== 'portal') {
            onNavigateToPortal();
            return;
          }

          // 4. Double-tap back to exit cleanly on the home screen
          const now = Date.now();
          if (now - lastBackPressRef.current < 2200) {
            void CapApp.exitApp();
          } else {
            lastBackPressRef.current = now;
            onNotifyExitPrompt();
          }
        });
      } catch {
        // Ignore when not running inside Capacitor shell
      }
    };

    void setupBackListener();

    return () => {
      if (listenerHandle) {
        void listenerHandle.remove();
      }
    };
  }, [
    currentView,
    isAuthModalOpen,
    onCloseAuthModal,
    onNavigateToPortal,
    onNotifyExitPrompt,
  ]);
}
