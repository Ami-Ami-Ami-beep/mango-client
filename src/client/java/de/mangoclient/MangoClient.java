package de.mangoclient;

import com.mojang.blaze3d.platform.InputConstants;
import de.mangoclient.config.MangoConfig;
import de.mangoclient.gui.MangoButtonWidget;
import de.mangoclient.gui.MangoHomeScreen;
import de.mangoclient.module.ModuleManager;
import de.mangoclient.util.CombatTracker;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.screen.v1.ScreenEvents;
import net.fabricmc.fabric.api.client.screen.v1.Screens;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.resources.Identifier;

public class MangoClient implements ClientModInitializer {
	public static final String MOD_ID = "mangoclient";
	public static final Identifier ICON = Identifier.fromNamespaceAndPath(MOD_ID, "icon.png");

	private static KeyMapping menuKey;

	public static KeyMapping menuKey() {
		return menuKey;
	}

	@Override
	public void onInitializeClient() {
		KeyMapping.Category category = KeyMapping.Category.register(Identifier.fromNamespaceAndPath(MOD_ID, "main"));
		menuKey = KeyMappingHelper.registerKeyMapping(new KeyMapping(
				"key.mangoclient.menu", InputConstants.Type.KEYBOARD, InputConstants.KEY_RSHIFT, category));
		KeyMapping zoomKey = KeyMappingHelper.registerKeyMapping(new KeyMapping(
				"key.mangoclient.zoom", InputConstants.Type.KEYBOARD, InputConstants.KEY_C, category));
		ModuleManager.ZOOM.setKey(zoomKey);

		MangoConfig.load();

		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			while (menuKey.consumeClick()) {
				if (mc.gui.screen() == null) mc.gui.setScreen(new MangoHomeScreen(null));
			}
			CombatTracker.tick(mc);
			ModuleManager.tick(mc);
		});

		HudElementRegistry.addLast(Identifier.fromNamespaceAndPath(MOD_ID, "hud"),
				(graphics, deltaTracker) -> ModuleManager.renderHud(graphics, Minecraft.getInstance()));

		// Mango-Knopf im Pause-Menue und im Hauptmenue
		ScreenEvents.AFTER_INIT.register((mc, screen, width, height) -> {
			if (screen instanceof PauseScreen) {
				Screens.getWidgets(screen).add(new MangoButtonWidget(6, 6, false));
			} else if (screen instanceof TitleScreen) {
				Screens.getWidgets(screen).add(new MangoButtonWidget(6, 6, true));
			}
		});
	}
}
