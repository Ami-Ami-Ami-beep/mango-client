package de.mangoclient.util;

import net.minecraft.client.Minecraft;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

/** Merkt sich Reichweite und Combo deiner Treffer. */
public final class CombatTracker {
	private static double lastReach;
	private static long lastHitTime;
	private static int combo;
	private static int lastHurtTime;

	private CombatTracker() {}

	/** Wird beim Angriff aufgerufen (MultiPlayerGameModeMixin). */
	public static void onAttack(Player player, Entity target) {
		Vec3 eye = player.getEyePosition();
		AABB box = target.getBoundingBox();
		double cx = Math.max(box.minX, Math.min(eye.x, box.maxX));
		double cy = Math.max(box.minY, Math.min(eye.y, box.maxY));
		double cz = Math.max(box.minZ, Math.min(eye.z, box.maxZ));
		lastReach = eye.distanceTo(new Vec3(cx, cy, cz));
		if (target instanceof LivingEntity) {
			if (System.currentTimeMillis() - lastHitTime > 3000) combo = 0;
			combo++;
		}
		lastHitTime = System.currentTimeMillis();
	}

	/** Jeden Tick: Combo zuruecksetzen, wenn du getroffen wirst oder zu lange nichts triffst. */
	public static void tick(Minecraft mc) {
		if (mc.player == null) {
			combo = 0;
			return;
		}
		int hurt = mc.player.hurtTime;
		if (hurt > lastHurtTime) combo = 0;
		lastHurtTime = hurt;
		if (System.currentTimeMillis() - lastHitTime > 3000) combo = 0;
	}

	public static double lastReach() { return lastReach; }
	public static long lastHitTime() { return lastHitTime; }
	public static int combo() { return combo; }
}
