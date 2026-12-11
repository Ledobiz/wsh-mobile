import { usePreventScreenCapture, useScreenshotListener } from 'expo-screen-capture';
import { Platform } from 'react-native';

function useNativeProtection(onScreenshot: () => void) {
  // Android blacks out screenshots and recordings; iOS hides the video while the screen is captured.
  usePreventScreenCapture();
  useScreenshotListener(onScreenshot);
}

function useNoProtection(_onScreenshot: () => void) {}

/**
 * Blocks screenshots and screen recording while a lesson is on screen.
 * Browsers can't do this, so the web preview skips it. Platform.OS never changes, so the hook order is stable.
 */
export const useLessonProtection = Platform.OS === 'web' ? useNoProtection : useNativeProtection;
