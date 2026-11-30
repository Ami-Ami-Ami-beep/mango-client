package de.mangoclient.module.hud;

import de.mangoclient.module.HudModule;
import de.mangoclient.setting.BoolSetting;
import de.mangoclient.util.Anim;
import de.mangoclient.util.CpsTracker;
import de.mangoclient.util.Render2D;
import de.mangoclient.util.Theme;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.world.item.Items;

public class KeystrokesModule extends HudModule {
	private static final int KEY = 20;
	private static final int GAP = 2;
	private static final int WIDTH = KEY * 3 + GAP * 2;
	private static final int MOUSE_W = (WIDTH - GAP) / 2;
	private static final int SPACE_H = 9;

	private final BoolSetting mouse = add(new BoolSetting("Maustasten zeigen", true));
	private final BoolSetting cps = add(new BoolSetting("CPS in Maustasten", true));
	private final BoolSetting space = add(new BoolSetting("Leertaste zeigen", true));

	private final Anim w = new Anim(0), a = new Anim(0), s = new Anim(0), d = new Anim(0);
	private final Anim lmb = new Anim(0), rmb = new Anim(0), jump = new Anim(0);

	public KeystrokesModule() {
		super("keystrokes", "Keystrokes", "Zeigt WASD, Maus und Leertaste", Items.OAK_SIGN, 4, 78);
	}

	@Override
	protected int contentWidth(Minecraft mc) {
		return WIDTH;
	}

	@Override
	protected int contentHeight(Minecraft mc) {
		int h = KEY * 2 + GAP;
		if (mouse.on()) h += GAP + KEY;
		if (space.on()) h += GAP + SPACE_H;
		return h;
	}

	@Override
	protected void draw(GuiGraphicsExtractor g, Minecraft mc, boolean editor) {
		var o = mc.options;
		key(g, mc, o.keyUp, w, "W", KEY + GAP, 0, KEY);
		int y = KEY + GAP;
		key(g, mc, o.keyLeft, a, "A", 0, y, KEY);
		key(g, mc, o.keyDown, s, "S", KEY + GAP, y, KEY);
		key(g, mc, o.keyRight, d, "D", (KEY + GAP) * 2, y, KEY);
		y += KEY + GAP;

		if (mouse.on()) {
			key(g, mc, o.keyAttack, lmb, cps.on() ? CpsTracker.left() + " CPS" : "LMB", 0, y, MOUSE_W);
			key(g, mc, o.keyUse, rmb, cps.on() ? CpsTracker.right() + " CPS" : "RMB", MOUSE_W + GAP, y, WIDTH - MOUSE_W - GAP);
			y += KEY + GAP;
		}
		if (space.on()) {
			float p = jump.update(o.keyJump.isDown() ? 1f : 0f, 18f);
			Render2D.roundRect(g, 0, y, WIDTH, SPACE_H, 3, Render2D.mix(Theme.KEY_BG, Theme.accent(), p));
			Render2D.fill(g, WIDTH / 2 - 10, y + 4, 20, 1, Render2D.mix(Theme.accent(), Theme.DARK, p));
		}
	}

	private void key(GuiGraphicsExtractor g, Minecraft mc, KeyMapping mapping, Anim anim, String label, int x, int y, int w) {
		float p = anim.update(mapping.isDown() ? 1f : 0f, 18f);
		int bg = background.on() ? Theme.KEY_BG : 0x30000000;
		Render2D.roundRect(g, x, y, w, KEY, 3, Render2D.mix(bg, Theme.accent(), p));
		int color = Render2D.mix(Theme.TEXT, Theme.DARK, p);
		int textX = x + (w - mc.font.width(label)) / 2;
		int textY = y + (KEY - mc.font.lineHeight) / 2 + 1;
		Render2D.text(g, mc.font, label, textX, textY, color, shadow.on() && p < 0.5f);
	}
}
