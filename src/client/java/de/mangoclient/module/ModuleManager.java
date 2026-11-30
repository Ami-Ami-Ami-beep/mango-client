package de.mangoclient.module;

import de.mangoclient.gui.HudEditorScreen;
import de.mangoclient.module.hud.ArmorModule;
import de.mangoclient.module.hud.DirectionModule;
import de.mangoclient.module.hud.KeystrokesModule;
import de.mangoclient.module.hud.PotionModule;
import de.mangoclient.module.hud.SimpleHudModules;
import de.mangoclient.module.util.FullbrightModule;
import de.mangoclient.module.util.ToggleSprintModule;
import de.mangoclient.module.util.ZoomModule;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public final class ModuleManager {
	private static final List<Module> MODULES = new ArrayList<>();

	// HUD
	public static final SimpleHudModules.Fps FPS = add(new SimpleHudModules.Fps());
	public static final SimpleHudModules.Cps CPS = add(new SimpleHudModules.Cps());
	public static final SimpleHudModules.Ping PING = add(new SimpleHudModules.Ping());
	public static final SimpleHudModules.Coords COORDS = add(new SimpleHudModules.Coords());
	public static final KeystrokesModule KEYSTROKES = add(new KeystrokesModule());
	public static final ArmorModule ARMOR = add(new ArmorModule());
	public static final DirectionModule DIRECTION = add(new DirectionModule());
	public static final PotionModule POTIONS = add(new PotionModule());
	public static final SimpleHudModules.Clock CLOCK = add(new SimpleHudModules.Clock());
	public static final SimpleHudModules.Speed SPEED = add(new SimpleHudModules.Speed());
	public static final SimpleHudModules.Reach REACH = add(new SimpleHudModules.Reach());
	public static final SimpleHudModules.Combo COMBO = add(new SimpleHudModules.Combo());
	public static final SimpleHudModules.Days DAYS = add(new SimpleHudModules.Days());
	public static final SimpleHudModules.Uptime UPTIME = add(new SimpleHudModules.Uptime());
	public static final SimpleHudModules.Server SERVER = add(new SimpleHudModules.Server());
	// Utility
	public static final ZoomModule ZOOM = add(new ZoomModule());
	public static final FullbrightModule FULLBRIGHT = add(new FullbrightModule());
	public static final ToggleSprintModule TOGGLE_SPRINT = add(new ToggleSprintModule());

	private ModuleManager() {}

	private static <T extends Module> T add(T module) {
		MODULES.add(module);
		return module;
	}

	public static List<Module> all() {
		return Collections.unmodifiableList(MODULES);
	}

	public static List<HudModule> huds() {
		List<HudModule> list = new ArrayList<>();
		for (Module m : MODULES) {
			if (m instanceof HudModule hud) list.add(hud);
		}
		return list;
	}

	public static void tick(Minecraft mc) {
		for (Module module : MODULES) {
			if (module.isEnabled()) module.onTick(mc);
		}
	}

	public static void renderHud(GuiGraphicsExtractor g, Minecraft mc) {
		if (mc.player == null || mc.gui.screen() instanceof HudEditorScreen) return;
		for (HudModule hud : huds()) {
			if (hud.isEnabled()) hud.render(g, mc, false);
		}
	}
}
