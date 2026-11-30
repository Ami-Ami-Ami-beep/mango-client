package de.mangoclient.setting;

import com.google.gson.JsonElement;
import com.google.gson.JsonPrimitive;
import de.mangoclient.util.Anim;

public class BoolSetting extends Setting<Boolean> {
	public final Anim anim;

	public BoolSetting(String name, boolean defaultValue) {
		super(name, defaultValue);
		this.anim = new Anim(defaultValue ? 1f : 0f);
	}

	public boolean on() {
		return value;
	}

	public void toggle() {
		value = !value;
	}

	@Override
	public JsonElement save() {
		return new JsonPrimitive(value);
	}

	@Override
	public void load(JsonElement json) {
		if (json.isJsonPrimitive()) value = json.getAsBoolean();
	}
}
