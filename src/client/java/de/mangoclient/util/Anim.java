package de.mangoclient.util;

import de.mangoclient.setting.ClientSettings;

/** Weiche Animation, unabhaengig von den FPS. Springt sofort, wenn Animationen ausgeschaltet sind. */
public final class Anim {
	private float value;
	private long last = System.nanoTime();

	public Anim(float start) {
		this.value = start;
	}

	/** Bewegt den Wert Richtung Ziel. speed = wie schnell (8-18 fuehlt sich gut an). */
	public float update(float target, float speed) {
		long now = System.nanoTime();
		float dt = Math.min(0.1f, (now - last) / 1_000_000_000f);
		last = now;
		if (!ClientSettings.ANIMATIONS.on()) {
			value = target;
			return value;
		}
		value += (target - value) * Math.min(1f, dt * speed);
		if (Math.abs(target - value) < 0.002f) value = target;
		return value;
	}

	public float get() {
		return value;
	}

	public void set(float v) {
		value = v;
	}

	/** Weiches Abbremsen am Ende (0..1 -> 0..1). */
	public static float easeOut(float t) {
		t = Math.max(0f, Math.min(1f, t));
		float inv = 1f - t;
		return 1f - inv * inv * inv;
	}

	/** Fortschritt 0..1 einer zeitbasierten Animation (z.B. fuer gestaffeltes Einblenden). */
	public static float progress(long startMillis, long delayMillis, long durationMillis) {
		if (!ClientSettings.ANIMATIONS.on()) return 1f;
		long t = System.currentTimeMillis() - startMillis - delayMillis;
		return easeOut(t / (float) durationMillis);
	}
}
