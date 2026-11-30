package de.mangoclient.gui;

import com.mojang.blaze3d.platform.InputConstants;
import de.mangoclient.MangoClient;
import de.mangoclient.config.MangoConfig;
import de.mangoclient.module.HudModule;
import de.mangoclient.module.Module;
import de.mangoclient.module.ModuleManager;
import de.mangoclient.setting.BoolSetting;
import de.mangoclient.setting.ChoiceSetting;
import de.mangoclient.setting.ClientSettings;
import de.mangoclient.setting.Setting;
import de.mangoclient.setting.SliderSetting;
import de.mangoclient.util.Anim;
import de.mangoclient.util.Render2D;
import de.mangoclient.util.Theme;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.CharacterEvent;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Mod-Menue: Icon-Leiste links, Tabs + Suche oben, zweispaltige Modul-Karten,
 * "..." oeffnet die Einstellungen eines Moduls, Design-Seite fuer die Akzentfarbe.
 */
public class ModMenuScreen extends MangoScreen {
	public enum View { MODS, MODULE, DESIGN }

	// Layout (virtuelle Pixel)
	public static final int W = 470, H = 262;
	public static final int RAIL_W = 46;
	public static final int MX = RAIL_W + 6, MW = W - MX;
	public static final int HEADER_H = 32;
	public static final int CX = MX + 8, CY = HEADER_H + 6, CW = MW - 16, CH = H - CY - 26;
	public static final int CARD_GAP = 6, CARD_W = (CW - CARD_GAP) / 2, CARD_H = 40;
	public static final int ROW_H = 26;

	private static final String[] TABS = {"ALLE", "HUD", "UTILITY"};
	private static final ItemStack HUD_ICON = new ItemStack(Items.PAPER);
	private static final ItemStack DESIGN_ICON = new ItemStack(Items.BEACON);

	private static int lastTab = 0;

	private View view = View.MODS;
	private int tab = lastTab;
	private final StringBuilder search = new StringBuilder();
	private boolean searchFocused;
	private Module selected;
	private long viewChangedAt = System.currentTimeMillis();

	private float scrollTarget;
	private final Anim scrollAnim = new Anim(0f);
	private SliderSetting draggingSlider;
	private int draggingSliderX;

	public ModMenuScreen(Screen parent) {
		super("Mango Client", parent);
	}

	public ModMenuScreen(Screen parent, View view) {
		this(parent);
		this.view = view;
	}

	@Override protected int vw() { return W; }
	@Override protected int vh() { return H; }

	private void changeView(View v) {
		view = v;
		viewChangedAt = System.currentTimeMillis();
		scrollTarget = 0;
		scrollAnim.set(0);
		searchFocused = false;
	}

	public List<Module> visibleModules() {
		List<Module> list = new ArrayList<>();
		String q = search.toString().toLowerCase(Locale.ROOT);
		for (Module m : ModuleManager.all()) {
			if (tab == 1 && m.category() != Module.Category.HUD) continue;
			if (tab == 2 && m.category() != Module.Category.UTILITY) continue;
			if (!q.isEmpty() && !m.name().toLowerCase(Locale.ROOT).contains(q)
					&& !m.description().toLowerCase(Locale.ROOT).contains(q)) continue;
			list.add(m);
		}
		return list;
	}

	// =====================================================================
	// Zeichnen
	// =====================================================================

	@Override
	protected void drawContent(GuiGraphicsExtractor g, float mx, float my) {
		drawRail(g, mx, my);

		// Haupt-Panel (Glas)
		Render2D.roundRect(g, MX, 0, MW, H, 5, Theme.PANEL);
		Render2D.outline(g, MX, 0, MW, H, 0x20FFFFFF);

		switch (view) {
			case MODS -> drawMods(g, mx, my);
			case MODULE -> drawModule(g, mx, my);
			case DESIGN -> drawDesign(g, mx, my);
		}

		// Fusszeile
		Render2D.fill(g, MX + 8, H - 22, MW - 16, 1, Theme.LINE);
		Render2D.scaledText(g, font, "MANGO CLIENT  v1.0", MX + 10, H - 14, 0.75f, Theme.TEXT_MUTED, false);
		long active = ModuleManager.all().stream().filter(Module::isEnabled).count();
		String status = active + " / " + ModuleManager.all().size() + " Module aktiv";
		int sw = (int) (font.width(status) * 0.75f);
		Render2D.roundRect(g, W - 10 - sw - 9, H - 14, 6, 6, 3, Theme.accent());
		Render2D.scaledText(g, font, status, W - 10 - sw, H - 14, 0.75f, Theme.TEXT_DIM, false);
	}

	private void drawRail(GuiGraphicsExtractor g, float mx, float my) {
		Render2D.roundRect(g, 0, 0, RAIL_W, H, 5, Theme.PANEL);
		Render2D.outline(g, 0, 0, RAIL_W, H, 0x20FFFFFF);
		String[] labels = {"MODS", "HUD", "DESIGN"};
		for (int i = 0; i < 3; i++) {
			int y = 6 + i * 44;
			boolean active = (i == 0 && (view == View.MODS || view == View.MODULE)) || (i == 2 && view == View.DESIGN);
			float h = hover("rail" + i, inside(mx, my, 3, y, RAIL_W - 6, 40));
			float a = anim("railActive" + i, active ? 1f : 0f).update(active ? 1f : 0f, 14f);
			Render2D.roundRect(g, 3, y, RAIL_W - 6, 40, 4, Render2D.mix(Render2D.alpha(0x30FFFFFF, h),
					Theme.accent(0.18f), a));
			if (a > 0.01f) Render2D.roundRect(g, 3, y + 8, 2, 24, 1, Theme.accent(a));
			int iconY = y + 6 - Math.round(h * 2);
			if (i == 0) {
				g.blit(RenderPipelines.GUI_TEXTURED, MangoClient.ICON, RAIL_W / 2 - 8, iconY, 0f, 0f, 16, 16, 16, 16);
			} else if (Render2D.globalAlpha > 0.6f) {
				g.item(i == 1 ? HUD_ICON : DESIGN_ICON, RAIL_W / 2 - 8, iconY);
			}
			float lw = font.width(labels[i]) * 0.6f;
			Render2D.scaledText(g, font, labels[i], RAIL_W / 2f - lw / 2f, y + 28, 0.6f,
					Render2D.mix(Theme.TEXT_DIM, Theme.TEXT, Math.max(a, h)), false);
		}
	}

	// ---------------- MODS ----------------

	private void drawMods(GuiGraphicsExtractor g, float mx, float my) {
		// Tabs mit gleitender Markierung
		int tx = MX + 10;
		int[] tabX = new int[TABS.length];
		int[] tabW = new int[TABS.length];
		for (int i = 0; i < TABS.length; i++) {
			tabX[i] = tx;
			tabW[i] = font.width(TABS[i]) + 16;
			tx += tabW[i] + 4;
		}
		float ix = anim("tabX", tabX[tab]).update(tabX[tab], 16f);
		float iw = anim("tabW", tabW[tab]).update(tabW[tab], 16f);
		Render2D.roundRect(g, Math.round(ix), 8, Math.round(iw), 18, 3, Theme.accent(0.25f));
		Render2D.outline(g, Math.round(ix), 8, Math.round(iw), 18, Theme.accent());
		for (int i = 0; i < TABS.length; i++) {
			float h = hover("tab" + i, inside(mx, my, tabX[i], 8, tabW[i], 18));
			if (i != tab) Render2D.outline(g, tabX[i], 8, tabW[i], 18, Render2D.alpha(0x40FFFFFF, 0.5f + h * 0.5f));
			Render2D.text(g, font, TABS[i], tabX[i] + 8, 13, i == tab ? Theme.TEXT : Render2D.mix(Theme.TEXT_DIM, Theme.TEXT, h), false);
		}

		// Suchfeld
		int sx = W - 10 - 130, sy = 8;
		float sf = anim("searchFocus", 0f).update(searchFocused ? 1f : 0f, 16f);
		Render2D.roundRect(g, sx, sy, 130, 18, 3, 0x60000000);
		Render2D.outline(g, sx, sy, 130, 18, Render2D.mix(0x40FFFFFF, Theme.accent(), sf));
		drawSearchIcon(g, sx + 6, sy + 5, Render2D.mix(Theme.TEXT_MUTED, Theme.accent(), sf));
		if (search.isEmpty() && !searchFocused) {
			Render2D.text(g, font, "Suchen...", sx + 18, sy + 5, Theme.TEXT_MUTED, false);
		} else {
			String shown = search.toString();
			while (font.width(shown) > 104 && !shown.isEmpty()) shown = shown.substring(1);
			boolean caret = searchFocused && (System.currentTimeMillis() / 500) % 2 == 0;
			Render2D.text(g, font, shown + (caret ? "_" : ""), sx + 18, sy + 5, Theme.TEXT, false);
		}

		Render2D.fill(g, MX + 8, HEADER_H, MW - 16, 1, Theme.LINE);

		// Karten
		List<Module> modules = visibleModules();
		int rows = (modules.size() + 1) / 2;
		int contentH = rows * (CARD_H + CARD_GAP) - CARD_GAP;
		float maxScroll = Math.max(0, contentH - CH);
		scrollTarget = Math.max(0, Math.min(maxScroll, scrollTarget));
		float scroll = scrollAnim.update(scrollTarget, 18f);

		if (modules.isEmpty()) {
			Render2D.centeredText(g, font, "Keine Module gefunden", MX + MW / 2, CY + 60, Theme.TEXT_MUTED, false);
		}

		g.enableScissor(CX - 2, CY, CX + CW + 2, CY + CH);
		boolean mouseInContent = inside(mx, my, CX, CY, CW, CH);
		float baseAlpha = Render2D.globalAlpha;
		for (int i = 0; i < modules.size(); i++) {
			int cx = CX + (i % 2) * (CARD_W + CARD_GAP);
			int cy = Math.round(CY + (i / 2) * (CARD_H + CARD_GAP) - scroll);
			if (cy > CY + CH || cy + CARD_H < CY) continue;
			float t = Anim.progress(viewChangedAt, i * 28L, 240);
			Render2D.globalAlpha = baseAlpha * t;
			int oy = Math.round((1f - t) * 8);
			drawCard(g, modules.get(i), cx, cy + oy, mx, my, mouseInContent, t);
		}
		Render2D.globalAlpha = baseAlpha;
		g.disableScissor();

		drawScrollbar(g, contentH, scroll, maxScroll);
	}

	private void drawSearchIcon(GuiGraphicsExtractor g, int x, int y, int color) {
		Render2D.outline(g, x, y, 6, 6, color);
		Render2D.fill(g, x + 5, y + 5, 2, 1, color);
		Render2D.fill(g, x + 6, y + 6, 2, 2, color);
	}

	private void drawScrollbar(GuiGraphicsExtractor g, int contentH, float scroll, float maxScroll) {
		if (maxScroll <= 0) return;
		int trackX = W - 6;
		int barH = Math.max(20, Math.round(CH * (CH / (float) contentH)));
		int barY = CY + Math.round((CH - barH) * (scroll / maxScroll));
		Render2D.roundRect(g, trackX, CY, 2, CH, 1, 0x20FFFFFF);
		Render2D.roundRect(g, trackX, barY, 2, barH, 1, Theme.accent(0.8f));
	}

	private void drawCard(GuiGraphicsExtractor g, Module m, int x, int y, float mx, float my, boolean mouseInContent, float appear) {
		boolean hovered = mouseInContent && inside(mx, my, x, y, CARD_W, CARD_H);
		float on = m.toggleAnim.update(m.isEnabled() ? 1f : 0f, 14f);
		float h = m.hoverAnim.update(hovered ? 1f : 0f, 16f);

		Render2D.roundRect(g, x, y, CARD_W, CARD_H, 4, Render2D.mix(Theme.CARD, Theme.CARD_HOVER, h));
		Render2D.outline(g, x, y, CARD_W, CARD_H, Render2D.mix(Render2D.alpha(0x30FFFFFF, 0.7f + h * 0.3f), Theme.accent(), on));
		// Akzent-Leiste links, faehrt beim Einschalten aus der Mitte auf
		int barH = Math.round((CARD_H - 12) * on);
		if (barH > 0) Render2D.fill(g, x + 1, y + CARD_H / 2 - barH / 2, 2, barH, Theme.accent());

		// Icon
		Render2D.roundRect(g, x + 7, y + 7, 26, 26, 4, Render2D.mix(0x40000000, Theme.accent(0.45f), on));
		if (appear > 0.6f && Render2D.globalAlpha > 0.6f) g.item(m.icon(), x + 12, y + 12 - Math.round(h));

		// Name + Beschreibung
		int textW = CARD_W - 40 - 26;
		Render2D.text(g, font, Render2D.ellipsize(font, m.name().toUpperCase(Locale.ROOT), textW), x + 40, y + 9, Theme.TEXT, true);
		Render2D.text(g, font, Render2D.ellipsize(font, m.description(), textW), x + 40, y + 22,
				Theme.TEXT_DIM, false);
		if (on > 0.01f) Render2D.scaledText(g, font, "AN", x + CARD_W - 40, y + 4, 0.6f, Theme.accent(on), false);

		// "..."-Knopf
		int dx = x + CARD_W - 22, dy = y + 12;
		boolean dotsHover = hovered && inside(mx, my, dx, dy, 16, 16);
		float dh = hover("dots" + m.id(), dotsHover);
		Render2D.roundRect(g, dx, dy, 16, 16, 3, Render2D.alpha(0x40FFFFFF, dh));
		int dotColor = Render2D.mix(Theme.TEXT_DIM, Theme.TEXT, Math.max(dh, h));
		for (int i = 0; i < 3; i++) Render2D.fill(g, dx + 3 + i * 4, dy + 7, 2, 2, dotColor);
	}

	// ---------------- MODUL-EINSTELLUNGEN ----------------

	private List<Setting<?>> moduleRows() {
		return selected.settings();
	}

	private void drawBackButton(GuiGraphicsExtractor g, float mx, float my) {
		float h = hover("back", inside(mx, my, MX + 10, 8, 62, 18));
		Render2D.roundRect(g, MX + 10, 8, 62, 18, 3, Render2D.alpha(0x30FFFFFF, 0.4f + h * 0.6f));
		Render2D.outline(g, MX + 10, 8, 62, 18, Render2D.mix(0x40FFFFFF, Theme.accent(), h));
		Render2D.text(g, font, "< ZURÜCK", MX + 16 - Math.round(h * 2), 13, Theme.TEXT, false);
	}

	private void drawModule(GuiGraphicsExtractor g, float mx, float my) {
		drawBackButton(g, mx, my);
		if (Render2D.globalAlpha > 0.6f) g.item(selected.icon(), MX + 82, 9);
		Render2D.text(g, font, selected.name().toUpperCase(Locale.ROOT), MX + 102, 13, Theme.TEXT, true);

		// "Standard"-Knopf
		int rx = W - 10 - 64;
		float rh = hover("reset", inside(mx, my, rx, 8, 64, 18));
		Render2D.roundRect(g, rx, 8, 64, 18, 3, Render2D.alpha(0x30FFFFFF, 0.4f + rh * 0.6f));
		Render2D.centeredText(g, font, "STANDARD", rx + 32, 13, Render2D.mix(Theme.TEXT_DIM, Theme.TEXT, rh), false);

		Render2D.fill(g, MX + 8, HEADER_H, MW - 16, 1, Theme.LINE);

		List<Setting<?>> rows = moduleRows();
		int total = 1 + rows.size() + (selected instanceof HudModule ? 1 : 0);
		int contentH = total * (ROW_H + 4) + 18;
		float maxScroll = Math.max(0, contentH - CH);
		scrollTarget = Math.max(0, Math.min(maxScroll, scrollTarget));
		float scroll = scrollAnim.update(scrollTarget, 18f);

		g.enableScissor(CX - 2, CY, CX + CW + 2, CY + CH);
		float base = Render2D.globalAlpha;
		int y = Math.round(CY - scroll);

		// Beschreibung
		Render2D.text(g, font, selected.description(), CX + 2, y + 2, Theme.TEXT_DIM, false);
		y += 16;

		int index = 0;
		Render2D.globalAlpha = base * Anim.progress(viewChangedAt, 0, 220);
		drawRow(g, y, "Aktiviert", mx, my);
		drawSwitch(g, CX + CW - 34, y + 7, selected.toggleAnim.update(selected.isEnabled() ? 1f : 0f, 14f));
		y += ROW_H + 4;
		for (Setting<?> s : rows) {
			index++;
			float t = Anim.progress(viewChangedAt, index * 30L, 220);
			Render2D.globalAlpha = base * t;
			int oy = Math.round((1 - t) * 6);
			drawRow(g, y + oy, s.name(), mx, my);
			drawControl(g, s, y + oy, mx, my);
			y += ROW_H + 4;
		}
		if (selected instanceof HudModule) {
			index++;
			Render2D.globalAlpha = base * Anim.progress(viewChangedAt, index * 30L, 220);
			float bh = hover("editorBtn", inside(mx, my, CX, y, CW, ROW_H));
			Render2D.roundRect(g, CX, y, CW, ROW_H, 4, Render2D.mix(Theme.accent(0.75f), Theme.accentLight(), bh));
			Render2D.centeredText(g, font, "IM HUD-EDITOR VERSCHIEBEN", CX + CW / 2, y + 9, Theme.DARK, false);
		}
		Render2D.globalAlpha = base;
		g.disableScissor();
		drawScrollbar(g, contentH, scroll, maxScroll);
	}

	private void drawRow(GuiGraphicsExtractor g, int y, String label, float mx, float my) {
		float h = hover("row" + label, inside(mx, my, CX, y, CW, ROW_H));
		Render2D.roundRect(g, CX, y, CW, ROW_H, 4, Render2D.mix(Theme.CARD, Theme.CARD_HOVER, h));
		Render2D.outline(g, CX, y, CW, ROW_H, 0x1CFFFFFF);
		Render2D.text(g, font, label, CX + 10, y + 9, Theme.TEXT, false);
	}

	private void drawSwitch(GuiGraphicsExtractor g, int x, int y, float on) {
		Render2D.roundRect(g, x, y, 24, 12, 6, Render2D.mix(Theme.SWITCH_OFF, Theme.accent(), on));
		int knob = x + 2 + Math.round(12 * on);
		Render2D.roundRect(g, knob, y + 2, 8, 8, 4, Theme.TEXT);
	}

	private void drawControl(GuiGraphicsExtractor g, Setting<?> s, int y, float mx, float my) {
		int right = CX + CW - 10;
		if (s instanceof BoolSetting b) {
			drawSwitch(g, right - 24, y + 7, b.anim.update(b.on() ? 1f : 0f, 14f));
		} else if (s instanceof SliderSetting sl) {
			int trackW = 120, tx = right - 44 - trackW;
			float p = anim("slider" + s.name(), (float) sl.progress()).update((float) sl.progress(), 20f);
			Render2D.roundRect(g, tx, y + 12, trackW, 3, 1, 0x40FFFFFF);
			Render2D.roundRect(g, tx, y + 12, Math.round(trackW * p), 3, 1, Theme.accent());
			int kx = tx + Math.round(trackW * p) - 4;
			boolean kh = draggingSlider == sl || inside(mx, my, tx - 4, y + 4, trackW + 8, 18);
			float khv = hover("knob" + s.name(), kh);
			Render2D.roundRect(g, kx - Math.round(khv), y + 9 - Math.round(khv), 8 + Math.round(khv * 2), 8 + Math.round(khv * 2), 5, Theme.TEXT);
			String v = sl.display();
			Render2D.text(g, font, v, right - font.width(v), y + 9, Theme.accent(), false);
		} else if (s instanceof ChoiceSetting c) {
			String v = c.current();
			int boxW = Math.max(70, font.width(v) + 30);
			int bx = right - boxW;
			Render2D.roundRect(g, bx, y + 5, boxW, 16, 3, 0x40000000);
			Render2D.outline(g, bx, y + 5, boxW, 16, 0x30FFFFFF);
			float lh = hover("chL" + s.name(), inside(mx, my, bx, y + 5, 14, 16));
			float rh = hover("chR" + s.name(), inside(mx, my, bx + boxW - 14, y + 5, 14, 16));
			Render2D.text(g, font, "<", bx + 5, y + 9, Render2D.mix(Theme.TEXT_DIM, Theme.accent(), lh), false);
			Render2D.text(g, font, ">", bx + boxW - 10, y + 9, Render2D.mix(Theme.TEXT_DIM, Theme.accent(), rh), false);
			Render2D.centeredText(g, font, v, bx + boxW / 2, y + 9, Theme.TEXT, false);
		}
	}

	// ---------------- DESIGN ----------------

	private void drawDesign(GuiGraphicsExtractor g, float mx, float my) {
		Render2D.text(g, font, "DESIGN", MX + 12, 13, Theme.TEXT, true);
		Render2D.fill(g, MX + 8, HEADER_H, MW - 16, 1, Theme.LINE);

		float base = Render2D.globalAlpha;
		int y = CY + 2;

		Render2D.globalAlpha = base * Anim.progress(viewChangedAt, 0, 220);
		Render2D.text(g, font, "AKZENTFARBE", CX + 2, y, Theme.accent(), false);
		Render2D.text(g, font, "Wähle die Farbe für den ganzen Client", CX + 2, y + 11, Theme.TEXT_DIM, false);
		y += 26;
		for (int i = 0; i < ClientSettings.ACCENTS.length; i++) {
			int sx = CX + 2 + i * 28;
			float t = Anim.progress(viewChangedAt, 40L + i * 25L, 220);
			Render2D.globalAlpha = base * t;
			boolean sel = ClientSettings.ACCENT.index() == i;
			float h = hover("sw" + i, inside(mx, my, sx, y, 22, 22));
			int grow = Math.round(h * 1.5f);
			if (sel) Render2D.roundRect(g, sx - 2 - grow, y - 2 - grow, 26 + grow * 2, 26 + grow * 2, 5, Theme.TEXT);
			Render2D.roundRect(g, sx - grow, y - grow, 22 + grow * 2, 22 + grow * 2, 4, ClientSettings.ACCENTS[i]);
			if (sel) {
				// Haken
				Render2D.fill(g, sx + 6, y + 11, 2, 2, Theme.DARK);
				Render2D.fill(g, sx + 8, y + 13, 2, 2, Theme.DARK);
				Render2D.fill(g, sx + 10, y + 11, 2, 2, Theme.DARK);
				Render2D.fill(g, sx + 12, y + 9, 2, 2, Theme.DARK);
				Render2D.fill(g, sx + 14, y + 7, 2, 2, Theme.DARK);
			}
		}
		Render2D.globalAlpha = base;
		y += 28;
		Render2D.text(g, font, "Aktuell: " + ClientSettings.ACCENT.current(), CX + 2, y, Theme.TEXT_DIM, false);
		y += 18;

		Render2D.globalAlpha = base * Anim.progress(viewChangedAt, 200, 220);
		Render2D.text(g, font, "VERHALTEN", CX + 2, y, Theme.accent(), false);
		y += 13;
		drawRow(g, y, "Animationen", mx, my);
		drawSwitch(g, CX + CW - 34, y + 7, ClientSettings.ANIMATIONS.anim.update(ClientSettings.ANIMATIONS.on() ? 1f : 0f, 14f));
		y += ROW_H + 4;
		drawRow(g, y, "Hintergrund-Unschärfe", mx, my);
		drawSwitch(g, CX + CW - 34, y + 7, ClientSettings.BLUR.anim.update(ClientSettings.BLUR.on() ? 1f : 0f, 14f));
		y += ROW_H + 8;
		float bh = hover("designEditor", inside(mx, my, CX, y, CW, ROW_H));
		Render2D.roundRect(g, CX, y, CW, ROW_H, 4, Render2D.mix(Theme.accent(0.75f), Theme.accentLight(), bh));
		Render2D.centeredText(g, font, "HUD-EDITOR ÖFFNEN", CX + CW / 2, y + 9, Theme.DARK, false);
		Render2D.globalAlpha = base;
	}

	// =====================================================================
	// Eingabe
	// =====================================================================

	@Override
	protected boolean onClick(float mx, float my) {
		// Icon-Leiste
		for (int i = 0; i < 3; i++) {
			if (inside(mx, my, 3, 6 + i * 44, RAIL_W - 6, 40)) {
				click();
				if (i == 0) changeView(View.MODS);
				else if (i == 1) openEditor();
				else changeView(View.DESIGN);
				return true;
			}
		}
		return switch (view) {
			case MODS -> clickMods(mx, my);
			case MODULE -> clickModule(mx, my);
			case DESIGN -> clickDesign(mx, my);
		};
	}

	private void openEditor() {
		MangoConfig.save();
		minecraft.gui.setScreen(new HudEditorScreen(this));
	}

	private boolean clickMods(float mx, float my) {
		int tx = MX + 10;
		for (int i = 0; i < TABS.length; i++) {
			int tw = font.width(TABS[i]) + 16;
			if (inside(mx, my, tx, 8, tw, 18)) {
				if (tab != i) {
					click();
					tab = i;
					lastTab = i;
					viewChangedAt = System.currentTimeMillis();
					scrollTarget = 0;
				}
				return true;
			}
			tx += tw + 4;
		}
		searchFocused = inside(mx, my, W - 10 - 130, 8, 130, 18);
		if (searchFocused) return true;

		if (!inside(mx, my, CX, CY, CW, CH)) return false;
		List<Module> modules = visibleModules();
		float scroll = scrollAnim.get();
		for (int i = 0; i < modules.size(); i++) {
			int cx = CX + (i % 2) * (CARD_W + CARD_GAP);
			int cy = Math.round(CY + (i / 2) * (CARD_H + CARD_GAP) - scroll);
			if (!inside(mx, my, cx, cy, CARD_W, CARD_H)) continue;
			Module m = modules.get(i);
			click();
			if (inside(mx, my, cx + CARD_W - 22, cy + 12, 16, 16)) {
				selected = m;
				changeView(View.MODULE);
			} else {
				m.toggle();
				MangoConfig.save();
			}
			return true;
		}
		return false;
	}

	private boolean clickModule(float mx, float my) {
		if (inside(mx, my, MX + 10, 8, 62, 18)) {
			click();
			changeView(View.MODS);
			return true;
		}
		if (inside(mx, my, W - 10 - 64, 8, 64, 18)) {
			click();
			for (Setting<?> s : selected.settings()) s.reset();
			MangoConfig.save();
			return true;
		}
		if (!inside(mx, my, CX, CY, CW, CH)) return false;

		int y = Math.round(CY - scrollAnim.get()) + 16;
		if (inside(mx, my, CX, y, CW, ROW_H)) {
			click();
			selected.toggle();
			MangoConfig.save();
			return true;
		}
		y += ROW_H + 4;
		int right = CX + CW - 10;
		for (Setting<?> s : selected.settings()) {
			if (inside(mx, my, CX, y, CW, ROW_H)) {
				if (s instanceof BoolSetting b) {
					click();
					b.toggle();
				} else if (s instanceof SliderSetting sl) {
					int tx = right - 44 - 120;
					if (inside(mx, my, tx - 6, y, 132, ROW_H)) {
						draggingSlider = sl;
						draggingSliderX = tx;
						sl.setProgress((mx - tx) / 120.0);
					}
				} else if (s instanceof ChoiceSetting c) {
					click();
					int boxW = Math.max(70, font.width(c.current()) + 30);
					if (mx < right - boxW + 14) c.previous(); else c.next();
				}
				MangoConfig.save();
				return true;
			}
			y += ROW_H + 4;
		}
		if (selected instanceof HudModule && inside(mx, my, CX, y, CW, ROW_H)) {
			click();
			openEditor();
			return true;
		}
		return false;
	}

	private boolean clickDesign(float mx, float my) {
		int y = CY + 2 + 26;
		for (int i = 0; i < ClientSettings.ACCENTS.length; i++) {
			if (inside(mx, my, CX + 2 + i * 28, y, 22, 22)) {
				click();
				ClientSettings.ACCENT.set(i);
				MangoConfig.save();
				return true;
			}
		}
		y += 28 + 18 + 13;
		if (inside(mx, my, CX, y, CW, ROW_H)) {
			click();
			ClientSettings.ANIMATIONS.toggle();
			MangoConfig.save();
			return true;
		}
		y += ROW_H + 4;
		if (inside(mx, my, CX, y, CW, ROW_H)) {
			click();
			ClientSettings.BLUR.toggle();
			MangoConfig.save();
			return true;
		}
		y += ROW_H + 8;
		if (inside(mx, my, CX, y, CW, ROW_H)) {
			click();
			openEditor();
			return true;
		}
		return false;
	}

	@Override
	protected boolean onDrag(float mx, float my) {
		if (draggingSlider != null) {
			draggingSlider.setProgress((mx - draggingSliderX) / 120.0);
			return true;
		}
		return false;
	}

	@Override
	protected boolean onRelease(float mx, float my) {
		if (draggingSlider != null) {
			draggingSlider = null;
			MangoConfig.save();
			return true;
		}
		return false;
	}

	@Override
	protected boolean onScroll(float mx, float my, double amount) {
		if (view == View.DESIGN) return false;
		scrollTarget -= (float) amount * 30f;
		return true;
	}

	@Override
	public boolean charTyped(CharacterEvent event) {
		if (view == View.MODS && event.isAllowedChatCharacter()) {
			searchFocused = true;
			search.append(event.codepointAsString());
			viewChangedAt = System.currentTimeMillis();
			scrollTarget = 0;
			return true;
		}
		return super.charTyped(event);
	}

	@Override
	public boolean keyPressed(KeyEvent event) {
		if (view == View.MODS && searchFocused) {
			if (event.input() == InputConstants.KEY_BACKSPACE) {
				if (!search.isEmpty()) {
					search.setLength(search.length() - 1);
					viewChangedAt = System.currentTimeMillis();
				}
				return true;
			}
			if (event.isEscape()) {
				searchFocused = false;
				return true;
			}
		}
		if (view != View.MODS && event.isEscape()) {
			changeView(View.MODS);
			return true;
		}
		if (!searchFocused && KeyMappingHelper.isActiveAndMatches(MangoClient.menuKey(), event)) {
			minecraft.gui.setScreen(null);
			return true;
		}
		return super.keyPressed(event);
	}

	@Override
	public void onClose() {
		MangoConfig.save();
		super.onClose();
	}
}
