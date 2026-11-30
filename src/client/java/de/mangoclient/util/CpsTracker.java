package de.mangoclient.util;

import com.mojang.blaze3d.platform.InputConstants;

import java.util.ArrayDeque;
import java.util.Deque;

/** Zaehlt Mausklicks der letzten Sekunde. Achtung: ab Minecraft 26.x ist links = 1, rechts = 3. */
public final class CpsTracker {
	private static final Deque<Long> LEFT = new ArrayDeque<>();
	private static final Deque<Long> RIGHT = new ArrayDeque<>();

	private CpsTracker() {}

	public static synchronized void click(int button) {
		if (button == InputConstants.MOUSE_BUTTON_LEFT) LEFT.addLast(System.currentTimeMillis());
		else if (button == InputConstants.MOUSE_BUTTON_RIGHT) RIGHT.addLast(System.currentTimeMillis());
	}

	public static synchronized int left() {
		return count(LEFT);
	}

	public static synchronized int right() {
		return count(RIGHT);
	}

	private static int count(Deque<Long> clicks) {
		long cutoff = System.currentTimeMillis() - 1000;
		while (!clicks.isEmpty() && clicks.peekFirst() < cutoff) clicks.removeFirst();
		return clicks.size();
	}
}
