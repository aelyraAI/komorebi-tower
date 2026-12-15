import { describe, it, expect, vi } from 'vitest';
import { AudioManager, sliderToGain } from '../../src/platform/AudioManager';
import { PlatformBridge, detectRuntimePlatform } from '../../src/platform/PlatformBridge';

describe('AudioManager (Task 9)', () => {
  it('maps 0..1 sliders to squared gain with true silence at 0', () => {
    expect(sliderToGain(0)).toBe(0);
    expect(sliderToGain(-0.5)).toBe(0);
    expect(sliderToGain(0.5)).toBeCloseTo(0.25, 4);
    expect(sliderToGain(1)).toBe(1);
    expect(sliderToGain(2)).toBe(1);
  });

  it('tracks BGM day/night phase crossfade mode and volume controls safely in Node', () => {
    const audio = new AudioManager();
    expect(audio.getBgmMode()).toBe('day');

    audio.setPhase('morning');
    expect(audio.getBgmMode()).toBe('day');

    audio.setPhase('night');
    expect(audio.getBgmMode()).toBe('night');

    audio.setBgmVolume(0.4);
    audio.setSfxVolume(0.9);
    audio.setMuted(true);

    expect(audio.getBgmVolume()).toBe(0.4);
    expect(audio.getSfxVolume()).toBe(0.9);
    expect(audio.isMuted()).toBe(true);

    // Safe no-op in headless/Node environment without AudioContext
    expect(() => audio.playSfx('coin')).not.toThrow();
    expect(() =>
      audio.handleFxEvents([
        { id: 'fx1', type: 'coin', floor: 1, slotX: 0, value: 120 },
        { id: 'fx2', type: 'star', floor: 2, slotX: 1 },
      ]),
    ).not.toThrow();

    audio.dispose();
  });
});

describe('PlatformBridge (Task 10)', () => {
  it('detects Android Capacitor, PC Desktop, and Web runtimes', () => {
    expect(
      detectRuntimePlatform({
        capacitor: { isNativePlatform: () => true, getPlatform: () => 'android' },
      }),
    ).toBe('android_capacitor');

    expect(detectRuntimePlatform({ isTauri: true })).toBe('pc_desktop');
    expect(detectRuntimePlatform({ isElectron: true })).toBe('pc_desktop');
    expect(detectRuntimePlatform({ userAgent: 'Mozilla/5.0' })).toBe('web');
  });

  it('disables rewarded ads on PC Desktop and Web and resolves false safely', async () => {
    const pcBridge = new PlatformBridge({ isTauri: true });
    expect(pcBridge.isDesktop()).toBe(true);
    expect(pcBridge.isAndroid()).toBe(false);
    expect(pcBridge.isRewardedAdAvailable()).toBe(false);
    await expect(pcBridge.showOptionalRewardedAd()).resolves.toBe(false);

    const androidBridge = new PlatformBridge({
      capacitor: { isNativePlatform: () => true, getPlatform: () => 'android' },
    });
    expect(androidBridge.isAndroid()).toBe(true);
    expect(androidBridge.isRewardedAdAvailable()).toBe(true);
    // Without AdMob plugin injected in offline test, resolves false without throwing
    await expect(androidBridge.showOptionalRewardedAd()).resolves.toBe(false);
  });

  it('invokes and unsubscribes Android back button handlers cleanly', () => {
    const bridge = new PlatformBridge({
      capacitor: { isNativePlatform: () => true, getPlatform: () => 'android' },
    });
    const spy = vi.fn();
    const unsubscribe = bridge.onBackPressed(spy);

    bridge.triggerBackPressed();
    expect(spy).toHaveBeenCalledTimes(1);

    unsubscribe();
    bridge.triggerBackPressed();
    expect(spy).toHaveBeenCalledTimes(1);
    bridge.dispose();
  });
});
