package de.mangoclient.setting;

import com.google.gson.JsonElement;
import com.google.gson.JsonPrimitive;

import java.util.Locale;

public class SliderSetting extends Setting<Double> {
	private final double min;
	private final double max;
	private final double step;
	private final String suffix;

	public SliderSetting(String name, double defaultValue, double min, double max, double step, String suffix) {
		super(name, defaultValue);
		this.min = min;
		this.max = max;
		this.step = step;
		this.suffix = suffix;
	}

	public double min() { return min; }
	public double max() { return max; }

	public double getD() {
		return value;
	}

	/** Position des Reglers 0..1 */
	public double progress() {
		return (value - min) / (max - min);
	}

	public void setProgress(double p) {
		p = Math.max(0, Math.min(1, p));
		double v = min + (max - min) * p;
		v = Math.round(v / step) * step;
		value = Math.max(min, Math.min(max, v));
	}

	public String display() {
		boolean whole = step >= 1 && Math.abs(value - Math.round(value)) < 1e-6;
		String num = whole ? String.valueOf(Math.round(value)) : String.format(Locale.GERMANY, "%.2f", value);
		return num + suffix;
	}

	@Override
	public JsonElement save() {
		return new JsonPrimitive(value);
	}

	@Override
	public void load(JsonElement json) {
		if (json.isJsonPrimitive()) value = Math.max(min, Math.min(max, json.getAsDouble()));
	}
}
