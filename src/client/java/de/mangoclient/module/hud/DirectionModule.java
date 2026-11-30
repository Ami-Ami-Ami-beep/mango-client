package de.mangoclient.module.hud;

import de.mangoclient.module.HudModule;
import de.mangoclient.util.Render2D;
import de.mangoclient.util.Theme;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.world.item.Items;

/** Kompass-Leiste, die deine Blickrichtung zeigt. */
public class DirectionModule extends HudModule {
	private static final int W = 140;
	private static final int H = 20;
	private static final float PX_PER_DEG = 1.1f;
	private static final String[] NAMES = {"N", "NO", "O", "SO", "S", "SW", "W", "NW"};

	public DirectionModule() {
		super("direction", "Kompass", "Kompass-Leiste mit deiner Blickrichtung", Items.COMPASS, 200, 4, false);
	}

	@Override
	protected int contentWidth(Minecraft mc) {
		return W;
	}

	@Override
	protected int contentHeight(Minecraft mc) {
		return H;
	}

	@Override
	protected void draw(GuiGraphicsExtractor g, Minecraft mc, boolean editor) {
		box(g, W, H);
		float heading = mc.player == null ? 0f : ((mc.player.getYRot() + 180f) % 360f + 360f) % 360f;

		g.enableScissor(2, 0, W - 2, H);
		for (int deg = 0; deg < 360; deg += 15) {
			float diff = deg - heading;
			if (diff > 180) diff -= 360;
			if (diff < -180) diff += 360;
			int x = Math.round(W / 2f + diff * PX_PER_DEG);
			if (x < -10 || x > W + 10) continue;
			float fade = 1f - Math.min(1f, Math.abs(diff) / 70f);
			if (deg % 45 == 0) {
				String n = NAMES[deg / 45];
				int color = deg % 90 == 0 ? Theme.TEXT : Theme.TEXT_DIM;
				Render2D.text(g, mc.font, n, x - mc.font.width(n) / 2, 4, Render2D.alpha(color, 0.3f + 0.7f * fade), shadow.on());
			} else {
				Render2D.fill(g, x, 7, 1, 5, Render2D.alpha(0xFFFFFFFF, 0.2f + 0.4f * fade));
			}
		}
		g.disableScissor();

		// Markierung in der Mitte + Gradzahl
		Render2D.fill(g, W / 2, H - 4, 1, 3, Theme.accent());
		String deg = Math.round(heading) % 360 + "°";
		Render2D.scaledText(g, mc.font, deg, W / 2f - mc.font.width(deg) * 0.3f, H - 6.5f, 0.6f, Theme.accent(), false);
	}
}
