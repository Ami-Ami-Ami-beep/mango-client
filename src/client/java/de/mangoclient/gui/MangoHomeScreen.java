package de.mangoclient.gui;

import de.mangoclient.MangoClient;
import de.mangoclient.util.Anim;
import de.mangoclient.util.Render2D;
import de.mangoclient.util.Theme;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

/** Startseite (Rechts-Shift): grosses Mango-Logo, "MOD MENU"-Knopf und Schnellzugriffe. */
public class MangoHomeScreen extends MangoScreen {
	private static final int W = 320, H = 170;
	private static final int BTN_X = 60, BTN_Y = 84, BTN_W = 200, BTN_H = 22;
	private static final int ICON_Y = 116, ICON = 26, ICON_GAP = 8;

	private static final ItemStack[] ICONS = {new ItemStack(Items.PAPER), new ItemStack(Items.BEACON), new ItemStack(Items.SPYGLASS)};
	private static final String[] ICON_NAMES = {"HUD bearbeiten", "Design", "Zurück zum Spiel"};

	public MangoHomeScreen(Screen parent) {
		super("Mango Client", parent);
	}

	@Override protected int vw() { return W; }
	@Override protected int vh() { return H; }

	private int iconX(int i) {
		int total = ICONS.length * ICON + (ICONS.length - 1) * ICON_GAP;
		return W / 2 - total / 2 + i * (ICON + ICON_GAP);
	}

	@Override
	protected void drawContent(GuiGraphicsExtractor g, float mx, float my) {
		float base = Render2D.globalAlpha;

		// Logo: MANGO [Mango] CLIENT, gleitet von oben herein, Mango wippt leicht
		float t = Anim.progress(openedAt, 0, 380);
		Render2D.globalAlpha = base * t;
		float logoY = 18 - (1 - t) * 14;
		float bob = (float) Math.sin(System.currentTimeMillis() / 600.0) * 1.5f;
		float textScale = 3f;
		float leftW = font.width("MANGO") * textScale;
		float rightW = font.width("CLIENT") * textScale;
		int iconSize = 40;
		float total = leftW + 10 + iconSize + 10 + rightW;
		float lx = W / 2f - total / 2f;
		Render2D.scaledText(g, font, "MANGO", lx, logoY + 8, textScale, Theme.accent(), true);
		g.blit(RenderPipelines.GUI_TEXTURED, MangoClient.ICON, Math.round(lx + leftW + 10), Math.round(logoY + bob), 0f, 0f,
				iconSize, iconSize, iconSize, iconSize);
		Render2D.scaledText(g, font, "CLIENT", lx + leftW + 10 + iconSize + 10, logoY + 8, textScale, Theme.TEXT, true);

		// MOD MENU
		float bt = Anim.progress(openedAt, 120, 300);
		Render2D.globalAlpha = base * bt;
		int by = BTN_Y + Math.round((1 - bt) * 8);
		float h = hover("modmenu", inside(mx, my, BTN_X, BTN_Y, BTN_W, BTN_H));
		Render2D.roundRect(g, BTN_X, by, BTN_W, BTN_H, 3, Render2D.mix(0xA0141418, Theme.accent(0.55f), h));
		Render2D.outline(g, BTN_X, by, BTN_W, BTN_H, Render2D.mix(0x70FFFFFF, Theme.accent(), h));
		Render2D.centeredText(g, font, "MOD MENU", W / 2, by + 7, Theme.TEXT, true);

		// Schnellzugriffe
		for (int i = 0; i < ICONS.length; i++) {
			float it = Anim.progress(openedAt, 200 + i * 60L, 280);
			Render2D.globalAlpha = base * it;
			int x = iconX(i);
			int y = ICON_Y + Math.round((1 - it) * 8);
			boolean hov = inside(mx, my, x, ICON_Y, ICON, ICON);
			float ih = hover("icon" + i, hov);
			Render2D.roundRect(g, x, y, ICON, ICON, 3, Render2D.mix(0xA0141418, Theme.accent(0.55f), ih));
			Render2D.outline(g, x, y, ICON, ICON, Render2D.mix(0x70FFFFFF, Theme.accent(), ih));
			if (it > 0.6f && base > 0.6f) g.item(ICONS[i], x + 5, y + 5 - Math.round(ih * 2));
			if (ih > 0.02f) {
				Render2D.globalAlpha = base * ih;
				Render2D.centeredText(g, font, ICON_NAMES[i], x + ICON / 2, y + ICON + 6, Theme.TEXT, true);
			}
		}
		Render2D.globalAlpha = base;
	}

	@Override
	protected boolean onClick(float mx, float my) {
		if (inside(mx, my, BTN_X, BTN_Y, BTN_W, BTN_H)) {
			click();
			minecraft.gui.setScreen(new ModMenuScreen(this));
			return true;
		}
		for (int i = 0; i < ICONS.length; i++) {
			if (inside(mx, my, iconX(i), ICON_Y, ICON, ICON)) {
				click();
				switch (i) {
					case 0 -> minecraft.gui.setScreen(new HudEditorScreen(this));
					case 1 -> minecraft.gui.setScreen(new ModMenuScreen(this, ModMenuScreen.View.DESIGN));
					default -> minecraft.gui.setScreen(null);
				}
				return true;
			}
		}
		return false;
	}

	@Override
	public boolean keyPressed(KeyEvent event) {
		if (KeyMappingHelper.isActiveAndMatches(MangoClient.menuKey(), event)) {
			minecraft.gui.setScreen(new ModMenuScreen(this));
			return true;
		}
		return super.keyPressed(event);
	}
}
