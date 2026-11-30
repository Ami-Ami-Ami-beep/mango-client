package de.mangoclient.setting;

import com.google.gson.JsonElement;
import com.google.gson.JsonPrimitive;

/** Auswahl aus festen Optionen, z.B. "m/s" oder "km/h". */
public class ChoiceSetting extends Setting<Integer> {
	private final String[] options;

	public ChoiceSetting(String name, int defaultIndex, String... options) {
		super(name, defaultIndex);
		this.options = options;
	}

	public int index() {
		return value;
	}

	public String current() {
		return options[value];
	}

	public void next() {
		value = (value + 1) % options.length;
	}

	public void previous() {
		value = (value - 1 + options.length) % options.length;
	}

	@Override
	public JsonElement save() {
		return new JsonPrimitive(value);
	}

	@Override
	public void load(JsonElement json) {
		if (json.isJsonPrimitive()) {
			int i = json.getAsInt();
			if (i >= 0 && i < options.length) value = i;
		}
	}
}
