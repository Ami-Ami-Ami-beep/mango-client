package de.mangoclient.module.hud;

import de.mangoclient.module.HudModule;
import de.mangoclient.util.Render2D;
import de.mangoclient.util.Theme;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.item.Items;

import java.util.ArrayList;
import java.util.List;

/** Zeigt aktive Trank-Effekte mit Restzeit. */
public class PotionModule extends HudModule {
	private static final String[] ROMAN = {"", " II", " III", " IV", " V", " VI", " VII", " VIII", " IX", " X"};

	public PotionModule() {
		super("potions", "Trank-Effekte", "Aktive Effekte und ihre Restzeit", Items.POTION, 200, 40, false);
	}

	private List<String[]> lines(Minecraft mc, boolean editor) {
		List<String[]> list = new ArrayList<>();
		if (mc.player != null) {
			for (MobEffectInstance e : mc.player.getActiveEffects()) {
				String name = e.getEffect().value().getDisplayName().getString();
				int amp = e.getAmplifier();
				name += amp < ROMAN.length ? ROMAN[amp] : " " + (amp + 1);
				String time;
				if (e.isInfiniteDuration()) {
					time = "∞";
				} else {
					int sec = e.getDuration() / 20;
					time = String.format("%d:%02d", sec / 60, sec % 60);
				}
				list.add(new String[] {name, time});
			}
		}
		if (list.isEmpty() && editor) {
			list.add(new String[] {"Schnelligkeit II", "1:30"});
			list.add(new String[] {"Stärke", "0:45"});
		}
		return list;
	}

	@Override
	protected boolean visible(Minecraft mc) {
		return mc.player != null && !mc.player.getActiveEffects().isEmpty();
	}

	@Override
	protected int contentWidth(Minecraft mc) {
		int w = 60;
		for (String[] l : lines(mc, true)) w = Math.max(w, mc.font.width(l[0]) + 8 + mc.font.width(l[1]));
		return w + PAD_X * 2;
	}

	@Override
	protected int contentHeight(Minecraft mc) {
		return Math.max(1, lines(mc, true).size()) * 11 + PAD_Y * 2 - 2;
	}

	@Override
	protected void draw(GuiGraphicsExtractor g, Minecraft mc, boolean editor) {
		int w = contentWidth(mc);
		box(g, w, contentHeight(mc));
		int y = PAD_Y + 1;
		for (String[] l : lines(mc, editor)) {
			Render2D.text(g, mc.font, l[0], PAD_X, y, Theme.TEXT, shadow.on());
			Render2D.text(g, mc.font, l[1], w - PAD_X - mc.font.width(l[1]), y, Theme.accent(), shadow.on());
			y += 11;
		}
	}
}
