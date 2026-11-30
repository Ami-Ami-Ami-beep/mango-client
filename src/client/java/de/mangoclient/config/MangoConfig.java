package de.mangoclient.config;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import de.mangoclient.module.HudModule;
import de.mangoclient.module.Module;
import de.mangoclient.module.ModuleManager;
import de.mangoclient.setting.ClientSettings;
import de.mangoclient.setting.Setting;
import net.fabricmc.loader.api.FabricLoader;

import java.io.Reader;
import java.io.Writer;
import java.nio.file.Files;
import java.nio.file.Path;

/** Speichert alles in config/mangoclient.json: Design, Module (an/aus, Position, Einstellungen). */
public final class MangoConfig {
	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
	private static final Path FILE = FabricLoader.getInstance().getConfigDir().resolve("mangoclient.json");

	private MangoConfig() {}

	public static void load() {
		if (!Files.exists(FILE)) return;
		try (Reader reader = Files.newBufferedReader(FILE)) {
			JsonObject root = JsonParser.parseReader(reader).getAsJsonObject();

			if (root.has("client")) {
				JsonObject client = root.getAsJsonObject("client");
				for (Setting<?> s : ClientSettings.ALL) {
					if (client.has(s.name())) s.load(client.get(s.name()));
				}
			}

			if (!root.has("modules")) return;
			JsonObject modules = root.getAsJsonObject("modules");
			for (Module module : ModuleManager.all()) {
				if (!modules.has(module.id())) continue;
				JsonObject m = modules.getAsJsonObject(module.id());
				if (m.has("enabled")) module.setEnabledSilently(m.get("enabled").getAsBoolean());
				if (module instanceof HudModule hud && m.has("x") && m.has("y")) {
					int x = m.get("x").getAsInt(), y = m.get("y").getAsInt();
					if (x >= 0 && y >= 0) hud.setPosition(x, y);
				}
				if (m.has("settings")) {
					JsonObject settings = m.getAsJsonObject("settings");
					for (Setting<?> s : module.settings()) {
						JsonElement e = settings.get(s.name());
						if (e != null) s.load(e);
					}
				}
			}
		} catch (Exception e) {
			System.err.println("[Mango Client] Config konnte nicht geladen werden: " + e.getMessage());
		}
	}

	public static void save() {
		JsonObject root = new JsonObject();

		JsonObject client = new JsonObject();
		for (Setting<?> s : ClientSettings.ALL) client.add(s.name(), s.save());
		root.add("client", client);

		JsonObject modules = new JsonObject();
		for (Module module : ModuleManager.all()) {
			JsonObject m = new JsonObject();
			m.addProperty("enabled", module.isEnabled());
			if (module instanceof HudModule hud) {
				m.addProperty("x", hud.x());
				m.addProperty("y", hud.y());
			}
			JsonObject settings = new JsonObject();
			for (Setting<?> s : module.settings()) settings.add(s.name(), s.save());
			m.add("settings", settings);
			modules.add(module.id(), m);
		}
		root.add("modules", modules);

		try {
			Files.createDirectories(FILE.getParent());
			try (Writer writer = Files.newBufferedWriter(FILE)) {
				GSON.toJson(root, writer);
			}
		} catch (Exception e) {
			System.err.println("[Mango Client] Config konnte nicht gespeichert werden: " + e.getMessage());
		}
	}
}
