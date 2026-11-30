package de.mangoclient.gui;

import com.mojang.blaze3d.platform.InputConstants;
import de.mangoclient.config.MangoConfig;
import de.mangoclient.module.HudModule;
import de.mangoclient.module.ModuleManager;
import de.mangoclient.util.Anim;
import de.mangoclient.util.Render2D;
import de.mangoclient.util.Theme;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * HUD-Editor: Elemente mit der Maus verschieben (rasten an Raendern, Mitte und anderen Elementen ein).
 * Rechtsklick auf ein Element blendet es aus.
 */
public class HudEditorScreen extends Screen {
	private static final int SNAP = 4;
	private static final int MARGIN = 4;
	private static final int BTN_W = 84;
	private static final int BTN_H = 18;

	private final Screen parent;
	private final long openedAt = System.currentTimeMillis();
	private HudModule dragging;
	private int offsetX;
	private int offsetY;
	private Integer guideX;
	private Integer guideY;

	private final Anim resetHover = new Anim(0f);
	private final Anim doneHover = new Anim(0f);

	public HudEditorScreen(Screen parent) {
		super(Component.literal("HUD bearbeiten"));
		this.parent = parent;
	}

	@Override
	public boolean isPauseScreen() {
		return false;
	}

	@Override
	public void extractBackground(GuiGraphicsExtractor g, int mouseX, int mouseY, float partialTick) {
		float t = Anim.progress(openedAt, 0, 250);
		g.fill(0, 0, width, height, Render2D.alpha(0x50000000, t));
		// feines Raster
		int grid = Render2D.alpha(0x0CFFFFFF, t);
		for (int x = 0; x < width; x += 20) g.fill(x, 0, x + 1, height, grid);
		for (int y = 0; y < height; y += 20) g.fill(0, y, width, y + 1, grid);
	}

	private List<HudModule> huds() {
		List<HudModule> list = new ArrayList<>();
		for (HudModule hud : ModuleManager.huds()) {
			if (hud.isEnabled()) list.add(hud);
		}
		return list;
	}

	private int resetX() { return width / 2 - BTN_W - 3; }
	private int doneX() { return width / 2 + 3; }
	private int btnY() { return height - 92 + Math.round((1 - Anim.progress(openedAt, 0, 300)) * 20); }

	private static boolean inside(double x, double y, int rx, int ry, int rw, int rh) {
		return x >= rx && x < rx + rw && y >= ry && y < ry + rh;
	}

	@Override
	public void extractRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float partialTick) {
		super.extractRenderState(g, mouseX, mouseY, partialTick);

		if (dragging != null) {
			Render2D.fill(g, width / 2, 0, 1, height, 0x30FFFFFF);
			Render2D.fill(g, 0, height / 2, width, 1, 0x30FFFFFF);
			if (guideX != null) Render2D.fill(g, guideX, 0, 1, height, Theme.accent());
			if (guideY != null) Render2D.fill(g, 0, guideY, width, 1, Theme.accent());
		}

		HudModule hovered = null;
		for (HudModule hud : huds()) {
			if (hud.contains(mouseX, mouseY, minecraft)) hovered = hud;
		}
		for (HudModule hud : huds()) {
			hud.render(g, minecraft, true);
			boolean active = hud == dragging || (dragging == null && hud == hovered);
			int w = hud.width(minecraft), h = hud.height(minecraft);
			Render2D.outline(g, hud.x() - 2, hud.y() - 2, w + 4, h + 4, active ? Theme.accent() : Theme.accent(0.4f));
			if (active) {
				String name = hud.name();
				int lw = font.width(name) + 8;
				int ly = hud.y() - 15 >= 0 ? hud.y() - 15 : hud.y() + h + 4;
				Render2D.roundRect(g, hud.x() - 2, ly, lw, 12, 3, Theme.accent());
				Render2D.text(g, font, name, hud.x() + 2, ly + 2, Theme.DARK, false);
			}
		}

		String hint = "Ziehen = Verschieben  •  Rechtsklick = Ausblenden  •  ESC = Fertig";
		int hw = font.width(hint) + 16;
		int hy = btnY() + BTN_H + 4;
		Render2D.roundRect(g, (width - hw) / 2, hy, hw, 16, 4, 0xC0141418);
		Render2D.text(g, font, hint, (width - hw) / 2 + 8, hy + 4, Theme.TEXT_DIM, false);

		drawButton(g, resetX(), btnY(), "Zurücksetzen", false,
				resetHover.update(inside(mouseX, mouseY, resetX(), btnY(), BTN_W, BTN_H) ? 1f : 0f, 14f));
		drawButton(g, doneX(), btnY(), "Fertig", true,
				doneHover.update(inside(mouseX, mouseY, doneX(), btnY(), BTN_W, BTN_H) ? 1f : 0f, 14f));
	}

	private void drawButton(GuiGraphicsExtractor g, int x, int y, String label, boolean primary, float hover) {
		int fill = primary ? Render2D.mix(Theme.accent(), Theme.accentLight(), hover)
				: Render2D.mix(0xC0141418, 0xE02A2A32, hover);
		Render2D.roundRect(g, x, y, BTN_W, BTN_H, 4, fill);
		if (!primary) Render2D.outline(g, x, y, BTN_W, BTN_H, 0x40FFFFFF);
		Render2D.centeredText(g, font, label, x + BTN_W / 2, y + 5, primary ? Theme.DARK : Theme.TEXT, false);
	}

	@Override
	public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
		double mx = event.x(), my = event.y();
		if (event.button() == InputConstants.MOUSE_BUTTON_RIGHT) {
			List<HudModule> list = huds();
			for (int i = list.size() - 1; i >= 0; i--) {
				if (list.get(i).contains(mx, my, minecraft)) {
					list.get(i).setEnabled(false);
					MangoConfig.save();
					return true;
				}
			}
			return super.mouseClicked(event, doubleClick);
		}
		if (event.button() != InputConstants.MOUSE_BUTTON_LEFT) return super.mouseClicked(event, doubleClick);

		if (inside(mx, my, resetX(), btnY(), BTN_W, BTN_H)) {
			for (HudModule hud : ModuleManager.huds()) hud.resetPosition();
			MangoConfig.save();
			return true;
		}
		if (inside(mx, my, doneX(), btnY(), BTN_W, BTN_H)) {
			onClose();
			return true;
		}

		List<HudModule> list = huds();
		for (int i = list.size() - 1; i >= 0; i--) {
			HudModule hud = list.get(i);
			if (hud.contains(mx, my, minecraft)) {
				dragging = hud;
				offsetX = (int) mx - hud.x();
				offsetY = (int) my - hud.y();
				return true;
			}
		}
		return super.mouseClicked(event, doubleClick);
	}

	@Override
	public boolean mouseDragged(MouseButtonEvent event, double dragX, double dragY) {
		if (dragging == null) return super.mouseDragged(event, dragX, dragY);
		int w = dragging.width(minecraft);
		int h = dragging.height(minecraft);
		int nx = (int) event.x() - offsetX;
		int ny = (int) event.y() - offsetY;
		guideX = null;
		guideY = null;

		// Einrastpunkte: {Kante relativ zum Element, Zielposition}
		List<int[]> xs = new ArrayList<>();
		List<int[]> ys = new ArrayList<>();
		xs.add(new int[] {0, MARGIN});
		xs.add(new int[] {w, width - MARGIN});
		xs.add(new int[] {w / 2, width / 2});
		ys.add(new int[] {0, MARGIN});
		ys.add(new int[] {h, height - MARGIN});
		ys.add(new int[] {h / 2, height / 2});
		for (HudModule other : huds()) {
			if (other == dragging) continue;
			int ox = other.x(), oy = other.y();
			int ow = other.width(minecraft), oh = other.height(minecraft);
			xs.add(new int[] {0, ox});
			xs.add(new int[] {w, ox + ow});
			xs.add(new int[] {0, ox + ow + 2});
			xs.add(new int[] {w, ox - 2});
			ys.add(new int[] {0, oy});
			ys.add(new int[] {h, oy + oh});
			ys.add(new int[] {0, oy + oh + 2});
			ys.add(new int[] {h, oy - 2});
		}
		int best = SNAP + 1;
		for (int[] s : xs) {
			int d = Math.abs(nx + s[0] - s[1]);
			if (d < best) {
				best = d;
				nx = s[1] - s[0];
				guideX = s[1];
			}
		}
		best = SNAP + 1;
		for (int[] s : ys) {
			int d = Math.abs(ny + s[0] - s[1]);
			if (d < best) {
				best = d;
				ny = s[1] - s[0];
				guideY = s[1];
			}
		}

		nx = Math.max(0, Math.min(width - w, nx));
		ny = Math.max(0, Math.min(height - h, ny));
		dragging.setPosition(nx, ny);
		return true;
	}

	@Override
	public boolean mouseReleased(MouseButtonEvent event) {
		if (dragging != null) {
			dragging = null;
			guideX = null;
			guideY = null;
			MangoConfig.save();
			return true;
		}
		return super.mouseReleased(event);
	}

	@Override
	public void onClose() {
		MangoConfig.save();
		minecraft.gui.setScreen(parent);
	}
}
