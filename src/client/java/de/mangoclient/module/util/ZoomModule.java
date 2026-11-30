package de.mangoclient.module.util;

import de.mangoclient.module.Module;
import de.mangoclient.setting.BoolSetting;
import de.mangoclient.setting.SliderSetting;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.world.item.Items;

/** Zoom solange die Zoom-Taste (Standard: C) gedrueckt ist. Mausrad aendert die Staerke. */
public class ZoomModule extends Module {
	private static final double MIN_ZOOM = 1.5;
	private static final double MAX_ZOOM = 50.0;

	private final SliderSetting strength = add(new SliderSetting("Zoom-Stärke", 4.0, 2.0, 10.0, 0.5, "x"));
	private final BoolSetting smooth = add(new BoolSetting("Weiche Kamera", true));
	private final BoolSetting scroll = add(new BoolSetting("Mausrad ändert Zoom", true));

	private KeyMapping key;
	private double target = 4.0;
	private double current = 1.0;
	private boolean wasZooming;
	private boolean smoothCameraBefore;

	public ZoomModule() {
		super("zoom", "Zoom", "Taste C halten zum Heranzoomen", Category.UTILITY, Items.SPYGLASS, true);
	}

	public void setKey(KeyMapping key) {
		this.key = key;
	}

	public boolean isZooming() {
		return isEnabled() && key != null && key.isDown() && Minecraft.getInstance().gui.screen() == null;
	}

	@Override
	public void onTick(Minecraft mc) {
		boolean zooming = isZooming();
		if (zooming && !wasZooming) {
			target = strength.getD();
			smoothCameraBefore = mc.options.smoothCamera;
			if (smooth.on()) mc.options.smoothCamera = true;
		} else if (!zooming && wasZooming) {
			mc.options.smoothCamera = smoothCameraBefore;
		}
		wasZooming = zooming;
	}

	@Override
	protected void onDisable() {
		if (wasZooming) {
			Minecraft.getInstance().options.smoothCamera = smoothCameraBefore;
			wasZooming = false;
		}
	}

	/** Wird vom Mausrad aufgerufen. Gibt true zurueck, wenn das Scrollen verbraucht wurde. */
	public boolean onScroll(double amount) {
		if (!isZooming() || !scroll.on() || amount == 0) return false;
		target = amount > 0 ? target * 1.2 : target / 1.2;
		target = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, target));
		return true;
	}

	/** Teilt das Sichtfeld weich durch den aktuellen Zoom-Faktor. */
	public float applyZoom(float fov) {
		double goal = isZooming() ? target : 1.0;
		current += (goal - current) * 0.25;
		if (Math.abs(current - goal) < 0.01) current = goal;
		return (float) (fov / current);
	}
}
