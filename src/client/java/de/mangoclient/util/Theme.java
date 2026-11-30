package de.mangoclient.util;

import de.mangoclient.setting.ClientSettings;

/** Farbschema (ARGB). Die Akzentfarbe kommt aus den Design-Einstellungen. */
public final class Theme {
	public static final int TEXT = 0xFFF4F4F6;
	public static final int TEXT_DIM = 0xFFB4B4BE;
	public static final int TEXT_MUTED = 0xFF7C7C88;
	public static final int DARK = 0xFF141419;

	/** Glas-Panels wie im Mod-Menue */
	public static final int PANEL = 0xB0141418;
	public static final int PANEL_LIGHT = 0x40FFFFFF;
	public static final int CARD = 0x7A1C1C22;
	public static final int CARD_HOVER = 0x9A2A2A32;
	public static final int LINE = 0x30FFFFFF;
	public static final int SWITCH_OFF = 0xFF4A4A56;

	public static final int HUD_BG = 0x80101014;
	public static final int KEY_BG = 0x80101014;

	private Theme() {}

	public static int accent() {
		return ClientSettings.ACCENTS[ClientSettings.ACCENT.index()];
	}

	public static int accentLight() {
		return Render2D.mix(accent(), 0xFFFFFFFF, 0.3f);
	}

	public static int accentDark() {
		return Render2D.mix(accent(), 0xFF000000, 0.25f);
	}

	/** Akzentfarbe mit Deckkraft 0..1 */
	public static int accent(float alpha) {
		return Render2D.alpha(accent(), alpha);
	}
}
