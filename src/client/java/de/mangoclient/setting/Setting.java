package de.mangoclient.setting;

import com.google.gson.JsonElement;

/** Eine einstellbare Option eines Moduls (wird im "..."-Menue angezeigt und gespeichert). */
public abstract class Setting<T> {
	private final String name;
	private final T defaultValue;
	protected T value;

	protected Setting(String name, T defaultValue) {
		this.name = name;
		this.defaultValue = defaultValue;
		this.value = defaultValue;
	}

	public String name() { return name; }
	public T get() { return value; }
	public void set(T value) { this.value = value; }
	public void reset() { this.value = defaultValue; }

	public abstract JsonElement save();
	public abstract void load(JsonElement json);
}
