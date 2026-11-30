package de.mangoclient.module.hud;

import de.mangoclient.module.HudModule;
import de.mangoclient.setting.BoolSetting;
import de.mangoclient.util.Render2D;
import de.mangoclient.util.Theme;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

public class ArmorModule extends HudModule {
	private static final EquipmentSlot[] SLOTS = {
			EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET, EquipmentSlot.MAINHAND
	};
	private static final String[] PLACEHOLDER = {"Helm", "Brust", "Hose", "Schuhe", "Hand"};
	private static final int ROW = 16;

	private final BoolSetting hand = add(new BoolSetting("Item in der Hand", true));
	private final BoolSetting percent = add(new BoolSetting("Haltbarkeit in %", false));

	public ArmorModule() {
		super("armor", "Rüstung", "Rüstung und Haltbarkeit anzeigen", Items.DIAMOND_CHESTPLATE, 4, 160);
	}

	private int rows() {
		return hand.on() ? 5 : 4;
	}

	@Override
	protected int contentWidth(Minecraft mc) {
		return 22 + mc.font.width("Schuhe") + PAD_X;
	}

	@Override
	protected int contentHeight(Minecraft mc) {
		return ROW * rows() + 4;
	}

	@Override
	protected boolean visible(Minecraft mc) {
		if (mc.player == null) return false;
		for (int i = 0; i < rows(); i++) {
			if (!mc.player.getItemBySlot(SLOTS[i]).isEmpty()) return true;
		}
		return false;
	}

	@Override
	protected void draw(GuiGraphicsExtractor g, Minecraft mc, boolean editor) {
		box(g, contentWidth(mc), contentHeight(mc));
		boolean placeholder = editor && !visible(mc);
		int y = 2;
		for (int i = 0; i < rows(); i++) {
			if (placeholder) {
				Render2D.roundRect(g, 4, y + 1, 14, 14, 3, 0x30FFFFFF);
				Render2D.text(g, mc.font, PLACEHOLDER[i], 22, y + 4, Theme.TEXT_DIM, shadow.on());
			} else {
				ItemStack stack = mc.player.getItemBySlot(SLOTS[i]);
				if (!stack.isEmpty()) {
					g.item(stack, 3, y);
					String text = "";
					int color = Theme.TEXT;
					if (stack.isDamageableItem()) {
						int left = stack.getMaxDamage() - stack.getDamageValue();
						float ratio = left / (float) stack.getMaxDamage();
						text = percent.on() ? Math.round(ratio * 100) + "%" : String.valueOf(left);
						color = ratio > 0.5f ? Theme.TEXT : ratio > 0.2f ? Theme.accent() : 0xFFFF5555;
					} else if (stack.getCount() > 1) {
						text = "x" + stack.getCount();
					}
					Render2D.text(g, mc.font, text, 22, y + 4, color, shadow.on());
				}
			}
			y += ROW;
		}
	}
}
