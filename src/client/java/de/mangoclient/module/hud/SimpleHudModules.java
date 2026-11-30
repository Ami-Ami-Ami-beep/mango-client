package de.mangoclient.module.hud;

import de.mangoclient.module.HudModule;
import de.mangoclient.setting.BoolSetting;
import de.mangoclient.setting.ChoiceSetting;
import de.mangoclient.util.CombatTracker;
import de.mangoclient.util.CpsTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.world.item.Items;
import net.minecraft.world.phys.Vec3;

import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Alle einfachen HUD-Module, die eine Zeile "Label Wert" anzeigen. */
public final class SimpleHudModules {
	private SimpleHudModules() {}

	public static class Fps extends HudModule.Simple {
		public Fps() {
			super("fps", "FPS", "Zeigt deine Bilder pro Sekunde", Items.ENDER_EYE, "FPS", 4, 4, true);
		}

		@Override
		protected String value(Minecraft mc) {
			return String.valueOf(mc.getFps());
		}
	}

	public static class Cps extends HudModule.Simple {
		private final BoolSetting showRight = add(new BoolSetting("Rechtsklicks zeigen", true));

		public Cps() {
			super("cps", "CPS", "Deine Klicks pro Sekunde", Items.IRON_SWORD, "CPS", 4, 22, true);
		}

		@Override
		protected String value(Minecraft mc) {
			return showRight.on() ? CpsTracker.left() + " | " + CpsTracker.right() : String.valueOf(CpsTracker.left());
		}
	}

	public static class Ping extends HudModule.Simple {
		public Ping() {
			super("ping", "Ping", "Deine Verbindung zum Server", Items.REPEATER, "Ping", 4, 40, true);
		}

		@Override
		protected String value(Minecraft mc) {
			if (mc.player == null || mc.getConnection() == null) return "0 ms";
			PlayerInfo info = mc.getConnection().getPlayerInfo(mc.player.getUUID());
			return info == null ? "0 ms" : info.getLatency() + " ms";
		}
	}

	public static class Coords extends HudModule.Simple {
		private final BoolSetting direction = add(new BoolSetting("Richtung zeigen", true));

		public Coords() {
			super("coords", "Koordinaten", "Deine Position und Blickrichtung", Items.MAP, "XYZ", 4, 58, true);
		}

		@Override
		protected String value(Minecraft mc) {
			if (mc.player == null) return "0 0 0";
			String xyz = (int) Math.floor(mc.player.getX()) + " " + (int) Math.floor(mc.player.getY()) + " "
					+ (int) Math.floor(mc.player.getZ());
			if (!direction.on()) return xyz;
			String dir = switch (mc.player.getDirection()) {
				case NORTH -> "Nord";
				case EAST -> "Ost";
				case SOUTH -> "Süd";
				case WEST -> "West";
				default -> "";
			};
			return xyz + "  " + dir;
		}
	}

	public static class Clock extends HudModule.Simple {
		private final BoolSetting seconds = add(new BoolSetting("Sekunden zeigen", false));
		private final BoolSetting twelve = add(new BoolSetting("12-Stunden-Format", false));

		public Clock() {
			super("clock", "Uhrzeit", "Die echte Uhrzeit im Spiel", Items.CLOCK, "Uhr", 120, 4, false);
		}

		@Override
		protected String value(Minecraft mc) {
			String pattern = (twelve.on() ? "hh:mm" : "HH:mm") + (seconds.on() ? ":ss" : "") + (twelve.on() ? " a" : "");
			return LocalTime.now().format(DateTimeFormatter.ofPattern(pattern, Locale.US));
		}
	}

	public static class Speed extends HudModule.Simple {
		private final ChoiceSetting unit = add(new ChoiceSetting("Einheit", 0, "m/s", "km/h"));
		private Vec3 last;
		private double speed;

		public Speed() {
			super("speed", "Geschwindigkeit", "Wie schnell du gerade bist", Items.SUGAR, "Speed", 120, 22, false);
		}

		@Override
		public void onTick(Minecraft mc) {
			if (mc.player == null) {
				last = null;
				return;
			}
			Vec3 now = mc.player.position();
			if (last != null) {
				double dx = now.x - last.x, dz = now.z - last.z;
				double perSecond = Math.sqrt(dx * dx + dz * dz) * 20.0;
				speed = speed * 0.6 + perSecond * 0.4;
			}
			last = now;
		}

		@Override
		protected String value(Minecraft mc) {
			double v = unit.index() == 1 ? speed * 3.6 : speed;
			return String.format(Locale.GERMANY, "%.1f %s", v, unit.current());
		}
	}

	public static class Days extends HudModule.Simple {
		public Days() {
			super("days", "Tageszähler", "Wie viele Tage die Welt schon läuft", Items.SUNFLOWER, "Tag", 120, 58, false);
		}

		@Override
		protected String value(Minecraft mc) {
			if (mc.level == null) return "1";
			return String.valueOf(mc.level.getOverworldClockTime() / 24000L + 1);
		}
	}

	public static class Uptime extends HudModule.Simple {
		private static final long START = System.currentTimeMillis();

		public Uptime() {
			super("uptime", "Spielzeit", "Wie lange das Spiel schon offen ist", Items.EXPERIENCE_BOTTLE, "Zeit", 120, 76, false);
		}

		@Override
		protected String value(Minecraft mc) {
			long s = (System.currentTimeMillis() - START) / 1000;
			return String.format("%d:%02d:%02d", s / 3600, (s / 60) % 60, s % 60);
		}
	}

	public static class Reach extends HudModule.Simple {
		public Reach() {
			super("reach", "Reichweite", "Abstand deines letzten Treffers", Items.TARGET, "Reach", 120, 94, false);
		}

		@Override
		protected String value(Minecraft mc) {
			if (System.currentTimeMillis() - CombatTracker.lastHitTime() > 5000) return "-";
			return String.format(Locale.GERMANY, "%.2f m", CombatTracker.lastReach());
		}
	}

	public static class Combo extends HudModule.Simple {
		public Combo() {
			super("combo", "Combo", "Treffer hintereinander ohne getroffen zu werden", Items.DIAMOND_SWORD, "Combo", 120, 112, false);
		}

		@Override
		protected String value(Minecraft mc) {
			return String.valueOf(CombatTracker.combo());
		}
	}

	public static class Server extends HudModule.Simple {
		public Server() {
			super("server", "Server-IP", "Auf welchem Server du gerade bist", Items.NAME_TAG, "Server", 120, 130, false);
		}

		@Override
		protected String value(Minecraft mc) {
			if (mc.getCurrentServer() != null) return mc.getCurrentServer().ip;
			return "Einzelspieler";
		}
	}
}
