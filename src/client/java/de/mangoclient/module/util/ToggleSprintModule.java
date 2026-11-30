package de.mangoclient.module.util;

import de.mangoclient.module.Module;
import net.minecraft.client.Minecraft;
import net.minecraft.world.item.Items;

/** Haelt die Sprint-Taste dauerhaft gedrueckt. Minecraft prueft Hunger usw. wie gewohnt. */
public class ToggleSprintModule extends Module {
	public ToggleSprintModule() {
		super("togglesprint", "Toggle Sprint", "Sprintet automatisch, ohne Strg zu halten", Category.UTILITY, Items.LEATHER_BOOTS, false);
	}

	@Override
	public void onTick(Minecraft mc) {
		if (mc.player != null && mc.gui.screen() == null) {
			mc.options.keySprint.setDown(true);
		}
	}

	@Override
	protected void onDisable() {
		Minecraft.getInstance().options.keySprint.setDown(false);
	}
}
