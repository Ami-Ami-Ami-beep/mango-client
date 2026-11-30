package de.mangoclient.module;

import de.mangoclient.setting.Setting;
import de.mangoclient.util.Anim;
import net.minecraft.client.Minecraft;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Basis fuer alle Mango-Client-Module. */
public abstract class Module {
	public enum Category {
		HUD("HUD"),
		UTILITY("Utility");

		public final String label;

		Category(String label) {
			this.label = label;
		}
	}

	private final String id;
	private final String name;
	private final String description;
	private final Category category;
	private final Item iconItem;
	private ItemStack icon;
	private boolean enabled;
	private final List<Setting<?>> settings = new ArrayList<>();

	/** Animationen fuer das Menue */
	public final Anim toggleAnim;
	public final Anim hoverAnim = new Anim(0f);

	protected Module(String id, String name, String description, Category category, Item icon, boolean enabledByDefault) {
		this.id = id;
		this.name = name;
		this.description = description;
		this.category = category;
		this.iconItem = icon;
		this.enabled = enabledByDefault;
		this.toggleAnim = new Anim(enabledByDefault ? 1f : 0f);
	}

	public String id() { return id; }
	public String name() { return name; }
	public String description() { return description; }
	public Category category() { return category; }
	public boolean isEnabled() { return enabled; }

	public ItemStack icon() {
		if (icon == null) icon = new ItemStack(iconItem);
		return icon;
	}

	public List<Setting<?>> settings() {
		return Collections.unmodifiableList(settings);
	}

	protected <S extends Setting<?>> S add(S setting) {
		settings.add(setting);
		return setting;
	}

	public void toggle() {
		setEnabled(!enabled);
	}

	public void setEnabled(boolean value) {
		if (enabled == value) return;
		enabled = value;
		if (value) onEnable(); else onDisable();
	}

	/** Fuer das Laden der Config, ohne onEnable/onDisable auszuloesen. */
	public void setEnabledSilently(boolean value) {
		enabled = value;
		toggleAnim.set(value ? 1f : 0f);
	}

	protected void onEnable() {}
	protected void onDisable() {}
	public void onTick(Minecraft mc) {}
}
