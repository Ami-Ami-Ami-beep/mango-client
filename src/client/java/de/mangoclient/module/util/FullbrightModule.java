package de.mangoclient.module.util;

import de.mangoclient.module.Module;
import net.minecraft.world.item.Items;

/** Macht alles hell, auch in Hoehlen und nachts. Wirkt ueber LightmapMixin. */
public class FullbrightModule extends Module {
	public FullbrightModule() {
		super("fullbright", "Fullbright", "Entfernt Dunkelheit, auch in Höhlen und nachts", Category.UTILITY, Items.GLOWSTONE_DUST, false);
	}
}
