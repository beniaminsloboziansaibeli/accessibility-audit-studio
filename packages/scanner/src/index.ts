/** @bfsg/scanner — axe-core scanning on desktop and mobile, with screenshots (T03). */
export { AXE_TAGS, MAX_SNIPPET, runAxe } from './axe.js';
export type { AxeNodeFinding, AxeRun } from './axe.js';
export { addCurrentProductToCart } from './cart.js';
export { closeCookieBanner, KNOWN_BANNER_BUTTONS } from './cookie-banner.js';
export type { BannerResult } from './cookie-banner.js';
export { contextOptions, DEVICES, parseDevices } from './devices.js';
export { CHECKS_VERSION, DEFAULT_USER_AGENT_SUFFIX, scanPages } from './scan.js';
export type { DeviceScan, ScannedFinding, ScanOptions, ScanPage } from './scan.js';
export { captureElement } from './screenshot.js';
export { NavigationThrottle } from './throttle.js';
