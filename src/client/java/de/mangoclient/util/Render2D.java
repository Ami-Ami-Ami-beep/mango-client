package de.mangoclient.util;

import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.util.FormattedCharSequence;

/**
 * Zeichen-Helfer: abgerundete Rechtecke, Farben mischen, Text.
 * {@link #globalAlpha} blendet alles gleichzeitig ein/aus (fuer Animationen).
 */
public final class Render2D {
	public static float globalAlpha = 1f;

	private Render2D() {}

	private static int fade(int color) {
		return globalAlpha >= 1f ? color : alpha(color, globalAlpha);
	}

	public static void fill(GuiGraphicsExtractor g, int x, int y, int w, int h, int color) {
		if (w > 0 && h > 0) g.fill(x, y, x + w, y + h, fade(color));
	}

	/** Gefuelltes Rechteck mit abgerundeten Ecken. */
	public static void roundRect(GuiGraphicsExtractor g, int x, int y, int w, int h, int r, int color) {
		if (w <= 0 || h <= 0) return;
		color = fade(color);
		if ((color >>> 24) == 0) return;
		r = Math.min(r, Math.min(w, h) / 2);
		if (r <= 0) {
			g.fill(x, y, x + w, y + h, color);
			return;
		}
		g.fill(x, y + r, x + w, y + h - r, color);
		for (int i = 0; i < r; i++) {
			double dy = r - i - 0.5;
			int inset = (int) Math.round(r - Math.sqrt(Math.max(0, r * r - dy * dy)));
			g.fill(x + inset, y + i, x + w - inset, y + i + 1, color);
			g.fill(x + inset, y + h - i - 1, x + w - inset, y + h - i, color);
		}
	}

	/** Abgerundetes Rechteck mit 1px Rand (Rand wird nicht durch die Fuellung abgedeckt). */
	public static void roundRectBordered(GuiGraphicsExtractor g, int x, int y, int w, int h, int r, int fill, int border) {
		outline(g, x, y, w, h, border);
		roundRect(g, x + 1, y + 1, w - 2, h - 2, Math.max(0, r - 1), fill);
	}

	/** 1px Rahmen. */
	public static void outline(GuiGraphicsExtractor g, int x, int y, int w, int h, int color) {
		color = fade(color);
		g.fill(x + 1, y, x + w - 1, y + 1, color);
		g.fill(x + 1, y + h - 1, x + w - 1, y + h, color);
		g.fill(x, y + 1, x + 1, y + h - 1, color);
		g.fill(x + w - 1, y + 1, x + w, y + h - 1, color);
	}

	public static void text(GuiGraphicsExtractor g, Font font, String s, int x, int y, int color, boolean shadow) {
		int c = fade(color);
		if ((c >>> 24) < 8) return;
		g.text(font, s, x, y, c, shadow);
	}

	public static void text(GuiGraphicsExtractor g, Font font, FormattedCharSequence s, int x, int y, int color) {
		int c = fade(color);
		if ((c >>> 24) < 8) return;
		g.text(font, s, x, y, c, false);
	}

	public static void centeredText(GuiGraphicsExtractor g, Font font, String s, int cx, int y, int color, boolean shadow) {
		text(g, font, s, cx - font.width(s) / 2, y, color, shadow);
	}

	/** Text kleiner/groesser zeichnen. */
	public static void scaledText(GuiGraphicsExtractor g, Font font, String s, float x, float y, float scale, int color, boolean shadow) {
		g.pose().pushMatrix();
		g.pose().translate(x, y);
		g.pose().scale(scale, scale);
		text(g, font, s, 0, 0, color, shadow);
		g.pose().popMatrix();
	}

	/** Kuerzt Text mit "..." auf eine Breite. */
	public static String ellipsize(Font font, String s, int maxWidth) {
		if (font.width(s) <= maxWidth) return s;
		return font.plainSubstrByWidth(s, maxWidth - font.width("...")) + "...";
	}

	/** Mischt zwei ARGB-Farben, t = 0 ergibt a, t = 1 ergibt b. */
	public static int mix(int a, int b, float t) {
		t = Math.max(0f, Math.min(1f, t));
		int aa = a >>> 24, ar = (a >> 16) & 0xFF, ag = (a >> 8) & 0xFF, ab = a & 0xFF;
		int ba = b >>> 24, br = (b >> 16) & 0xFF, bg = (b >> 8) & 0xFF, bb = b & 0xFF;
		return ((int) (aa + (ba - aa) * t) << 24) | ((int) (ar + (br - ar) * t) << 16)
				| ((int) (ag + (bg - ag) * t) << 8) | (int) (ab + (bb - ab) * t);
	}

	/** Multipliziert die Deckkraft einer Farbe (0-1). */
	public static int alpha(int color, float alpha) {
		int a = (int) ((color >>> 24) * Math.max(0f, Math.min(1f, alpha)));
		return (a << 24) | (color & 0xFFFFFF);
	}
}
