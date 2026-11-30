package de.mangoclient.setting;

/** Globale Einstellungen des Clients (Design-Tab). */
public final class ClientSettings {
	/** Akzentfarben, orange-gelb zuerst. */
	public static final int[] ACCENTS = {
			0xFFFFA726, // Mango
			0xFFFFC21A, // Gelb
			0xFFFF7A1A, // Orange
			0xFFFFB38A, // Pfirsich
			0xFFFF5252, // Rot
			0xFFF0508C, // Pink
			0xFFA06CFF, // Lila
			0xFF4C8DFF, // Blau
			0xFF14C4C4, // Tuerkis
			0xFF34C46A, // Gruen
	};
	public static final String[] ACCENT_NAMES = {
			"Mango", "Gelb", "Orange", "Pfirsich", "Rot", "Pink", "Lila", "Blau", "Türkis", "Grün"
	};

	public static final ChoiceSetting ACCENT = new ChoiceSetting("Akzentfarbe", 0, ACCENT_NAMES);
	public static final BoolSetting ANIMATIONS = new BoolSetting("Animationen", true);
	public static final BoolSetting BLUR = new BoolSetting("Hintergrund-Unschärfe", true);

	public static final Setting<?>[] ALL = {ACCENT, ANIMATIONS, BLUR};

	private ClientSettings() {}
}
