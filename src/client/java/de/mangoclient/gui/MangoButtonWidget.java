package de.mangoclient.gui;

import de.mangoclient.MangoClient;
import de.mangoclient.util.Anim;
import de.mangoclient.util.Render2D;
import de.mangoclient.util.Theme;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.network.chat.Component;

/** Mango-Knopf fuer Pause-Menue (klein) und Hauptmenue (breit mit Text). Oeffnet die Mango-Startseite. */
public class MangoButtonWidget extends AbstractWidget {
	private final boolean wide;
	private final Anim hover = new Anim(0f);

	public MangoButtonWidget(int x, int y, boolean wide) {
		super(x, y, wide ? 118 : 24, 24, Component.literal("Mango Client"));
		this.wide = wide;
	}

	@Override
	protected void extractWidgetRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float partialTick) {
		float h = hover.update(isHovered() ? 1f : 0f, 16f);
		int x = getX(), y = getY();
		Render2D.roundRect(g, x, y, width, height, 4, Render2D.mix(0xB0141418, Theme.accent(0.55f), h));
		Render2D.outline(g, x, y, width, height, Render2D.mix(0x40FFFFFF, Theme.accent(), h));
		int bob = Math.round(h * -1.5f);
		g.blit(RenderPipelines.GUI_TEXTURED, MangoClient.ICON, x + 4, y + 4 + bob, 0f, 0f, 16, 16, 16, 16);
		if (wide) {
			var font = Minecraft.getInstance().font;
			Render2D.text(g, font, "Mango Client", x + 25, y + 5, Theme.accent(), true);
			Render2D.scaledText(g, font, "Rechts-Shift = Menü", x + 25, y + 15, 0.65f, Theme.TEXT_DIM, false);
		}
	}

	@Override
	public void onClick(MouseButtonEvent event, boolean doubleClick) {
		Minecraft mc = Minecraft.getInstance();
		mc.gui.setScreen(new MangoHomeScreen(mc.gui.screen()));
	}

	@Override
	protected void updateWidgetNarration(NarrationElementOutput output) {
	}
}
