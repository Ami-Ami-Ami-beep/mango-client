package de.mangoclient.module;

import de.mangoclient.setting.BoolSetting;
import de.mangoclient.setting.SliderSetting;
import de.mangoclient.util.Render2D;
import de.mangoclient.util.Theme;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.world.item.Item;

/**
 * Ein Modul, das etwas auf dem Bildschirm anzeigt und im HUD-Editor verschoben werden kann.
 * Unterklassen zeichnen in lokalen Koordinaten ab (0,0); Position und Groesse macht diese Klasse.
 */
public abstract class HudModule extends Module {
	protected static final int PAD_X = 5;
	protected static final int PAD_Y = 4;

	protected final BoolSetting background = add(new BoolSetting("Hintergrund", true));
	protected final BoolSetting shadow = add(new BoolSetting("Textschatten", true));
	protected final SliderSetting scale = add(new SliderSetting("Größe", 1.0, 0.5, 2.0, 0.05, "x"));

	private final int defaultX;
	private final int defaultY;
	private int x;
	private int y;

	protected HudModule(String id, String name, String description, Item icon, int defaultX, int defaultY) {
		this(id, name, description, icon, defaultX, defaultY, true);
	}

	protected HudModule(String id, String name, String description, Item icon, int defaultX, int defaultY, boolean enabled) {
		super(id, name, description, Category.HUD, icon, enabled);
		this.defaultX = defaultX;
		this.defaultY = defaultY;
		this.x = defaultX;
		this.y = defaultY;
	}

	public int x() { return x; }
	public int y() { return y; }

	public void setPosition(int x, int y) {
		this.x = Math.max(0, x);
		this.y = Math.max(0, y);
	}

	public void resetPosition() {
		setPosition(defaultX, defaultY);
	}

	public float scaleFactor() {
		return (float) scale.getD();
	}

	public int width(Minecraft mc) {
		return (int) Math.ceil(contentWidth(mc) * scaleFactor());
	}

	public int height(Minecraft mc) {
		return (int) Math.ceil(contentHeight(mc) * scaleFactor());
	}

	protected abstract int contentWidth(Minecraft mc);
	protected abstract int contentHeight(Minecraft mc);

	/** Zeichnet den Inhalt ab (0,0). editor = im HUD-Editor (dann Beispielwerte zeigen, falls leer). */
	protected abstract void draw(GuiGraphicsExtractor g, Minecraft mc, boolean editor);

	/** false = im Spiel gerade nichts anzeigen (z.B. keine Effekte aktiv). */
	protected boolean visible(Minecraft mc) {
		return true;
	}

	public final void render(GuiGraphicsExtractor g, Minecraft mc, boolean editor) {
		if (!editor && !visible(mc)) return;
		g.pose().pushMatrix();
		g.pose().translate(x, y);
		g.pose().scale(scaleFactor(), scaleFactor());
		draw(g, mc, editor);
		g.pose().popMatrix();
	}

	public boolean contains(double mouseX, double mouseY, Minecraft mc) {
		return mouseX >= x && mouseX <= x + width(mc) && mouseY >= y && mouseY <= y + height(mc);
	}

	// ---------- Helfer ----------

	protected void box(GuiGraphicsExtractor g, int w, int h) {
		if (background.on()) Render2D.roundRect(g, 0, 0, w, h, 3, Theme.HUD_BG);
	}

	/** Info-Box: "Label  Wert" (Label in Akzentfarbe, Wert in Weiss). */
	protected void textBox(GuiGraphicsExtractor g, Minecraft mc, String label, String value) {
		box(g, textBoxWidth(mc, label, value), textBoxHeight(mc));
		int ty = PAD_Y + 1;
		Render2D.text(g, mc.font, label, PAD_X, ty, Theme.accent(), shadow.on());
		Render2D.text(g, mc.font, value, PAD_X + mc.font.width(label) + 4, ty, Theme.TEXT, shadow.on());
	}

	protected static int textBoxWidth(Minecraft mc, String label, String value) {
		return mc.font.width(label) + 4 + mc.font.width(value) + PAD_X * 2;
	}

	protected static int textBoxHeight(Minecraft mc) {
		return mc.font.lineHeight + PAD_Y * 2;
	}

	/** Einfaches HUD-Modul mit einer Zeile "Label Wert". */
	public abstract static class Simple extends HudModule {
		private final String label;

		protected Simple(String id, String name, String description, Item icon, String label, int x, int y, boolean enabled) {
			super(id, name, description, icon, x, y, enabled);
			this.label = label;
		}

		protected abstract String value(Minecraft mc);

		@Override
		protected int contentWidth(Minecraft mc) {
			return textBoxWidth(mc, label, value(mc));
		}

		@Override
		protected int contentHeight(Minecraft mc) {
			return textBoxHeight(mc);
		}

		@Override
		protected void draw(GuiGraphicsExtractor g, Minecraft mc, boolean editor) {
			textBox(g, mc, label, value(mc));
		}
	}
}
