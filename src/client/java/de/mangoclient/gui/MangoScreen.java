package de.mangoclient.gui;

import com.mojang.blaze3d.platform.InputConstants;
import de.mangoclient.setting.ClientSettings;
import de.mangoclient.util.Anim;
import de.mangoclient.util.Render2D;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.HashMap;
import java.util.Map;

/**
 * Basis fuer alle Mango-Bildschirme: zeichnet in einem festen virtuellen Raster (vw x vh),
 * das passend skaliert und zentriert wird. Blendet beim Oeffnen weich ein.
 */
public abstract class MangoScreen extends Screen {
	protected final Screen parent;
	protected final long openedAt = System.currentTimeMillis();
	private final Map<String, Anim> anims = new HashMap<>();

	protected float scale = 1f;
	protected float originX;
	protected float originY;

	protected MangoScreen(String title, Screen parent) {
		super(Component.literal(title));
		this.parent = parent;
	}

	/** Virtuelle Breite/Hoehe des Inhalts. */
	protected abstract int vw();
	protected abstract int vh();

	/** Inhalt zeichnen; mx/my sind schon in virtuellen Koordinaten. */
	protected abstract void drawContent(GuiGraphicsExtractor g, float mx, float my);

	protected boolean onClick(float mx, float my) { return false; }
	protected boolean onDrag(float mx, float my) { return false; }
	protected boolean onRelease(float mx, float my) { return false; }
	protected boolean onScroll(float mx, float my, double amount) { return false; }

	@Override
	public boolean isPauseScreen() {
		return false;
	}

	@Override
	public void extractBackground(GuiGraphicsExtractor g, int mouseX, int mouseY, float partialTick) {
		float open = Anim.progress(openedAt, 0, 250);
		if (minecraft.level != null) {
			if (ClientSettings.BLUR.on()) extractBlurredBackground(g);
			g.fill(0, 0, width, height, Render2D.alpha(0x70000000, open));
		} else {
			super.extractBackground(g, mouseX, mouseY, partialTick);
		}
	}

	public float vx(double screenX) { return (float) ((screenX - originX) / scale); }
	public float vy(double screenY) { return (float) ((screenY - originY) / scale); }
	public double screenX(float x) { return originX + x * scale; }
	public double screenY(float y) { return originY + y * scale; }

	@Override
	public void extractRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float partialTick) {
		super.extractRenderState(g, mouseX, mouseY, partialTick);
		float open = Anim.progress(openedAt, 0, 260);
		float fit = Math.min(1.25f, Math.min((width - 12f) / vw(), (height - 12f) / vh()));
		scale = fit * (0.96f + 0.04f * open);
		originX = (width - vw() * scale) / 2f;
		originY = (height - vh() * scale) / 2f + (1f - open) * 10f;

		Render2D.globalAlpha = open;
		g.pose().pushMatrix();
		g.pose().translate(originX, originY);
		g.pose().scale(scale, scale);
		try {
			drawContent(g, vx(mouseX), vy(mouseY));
		} finally {
			g.pose().popMatrix();
			Render2D.globalAlpha = 1f;
		}
	}

	@Override
	public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
		if (event.button() == InputConstants.MOUSE_BUTTON_LEFT && onClick(vx(event.x()), vy(event.y()))) return true;
		return super.mouseClicked(event, doubleClick);
	}

	@Override
	public boolean mouseDragged(MouseButtonEvent event, double dragX, double dragY) {
		if (event.button() == InputConstants.MOUSE_BUTTON_LEFT && onDrag(vx(event.x()), vy(event.y()))) return true;
		return super.mouseDragged(event, dragX, dragY);
	}

	@Override
	public boolean mouseReleased(MouseButtonEvent event) {
		if (onRelease(vx(event.x()), vy(event.y()))) return true;
		return super.mouseReleased(event);
	}

	@Override
	public boolean mouseScrolled(double mouseX, double mouseY, double scrollX, double scrollY) {
		if (onScroll(vx(mouseX), vy(mouseY), scrollY)) return true;
		return super.mouseScrolled(mouseX, mouseY, scrollX, scrollY);
	}

	@Override
	public void onClose() {
		minecraft.gui.setScreen(parent);
	}

	// ---------- Helfer ----------

	protected static boolean inside(float x, float y, int rx, int ry, int rw, int rh) {
		return x >= rx && x < rx + rw && y >= ry && y < ry + rh;
	}

	/** Hover-Animation 0..1 pro Schluessel. */
	protected float hover(String key, boolean hovered) {
		return anims.computeIfAbsent(key, k -> new Anim(0f)).update(hovered ? 1f : 0f, 16f);
	}

	protected Anim anim(String key, float start) {
		return anims.computeIfAbsent(key, k -> new Anim(start));
	}

	protected void click() {
		AbstractWidget.playButtonClickSound(minecraft.getSoundManager());
	}
}
