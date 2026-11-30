package de.mangoclient.test;

import com.mojang.blaze3d.platform.InputConstants;
import de.mangoclient.gui.HudEditorScreen;
import de.mangoclient.gui.MangoHomeScreen;
import de.mangoclient.gui.MangoScreen;
import de.mangoclient.gui.ModMenuScreen;
import de.mangoclient.module.ModuleManager;
import de.mangoclient.setting.ClientSettings;
import de.mangoclient.util.CpsTracker;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.minecraft.client.gui.screens.PauseScreen;

/** Klickt sich durch alle Mango-Bildschirme (mit echten Maustasten) und macht Screenshots. */
public class MangoClientGameTest implements FabricClientGameTest {
	private static final int LEFT = InputConstants.MOUSE_BUTTON_LEFT;

	private static void log(String msg) {
		System.out.println("[MANGO-TEST] " + msg);
	}

	/** Klickt auf eine virtuelle Koordinate des aktuellen Mango-Bildschirms. */
	private static void clickV(ClientGameTestContext ctx, float vx, float vy) {
		double[] p = ctx.computeOnClient(mc -> {
			MangoScreen s = (MangoScreen) mc.gui.screen();
			return new double[] {s.screenX(vx), s.screenY(vy)};
		});
		clickGui(ctx, p[0], p[1]);
	}

	private static void clickGui(ClientGameTestContext ctx, double x, double y) {
		int scale = ctx.computeOnClient(mc -> mc.getWindow().getGuiScale());
		ctx.getInput().setCursorPos(x * scale, y * scale);
		ctx.getInput().pressMouse(LEFT);
		ctx.waitTicks(8);
	}

	private static String screen(ClientGameTestContext ctx) {
		return ctx.computeOnClient(mc -> mc.gui.screen() == null ? "keiner" : mc.gui.screen().getClass().getSimpleName());
	}

	@Override
	public void runTest(ClientGameTestContext ctx) {
		try (TestSingleplayerContext world = ctx.worldBuilder().create()) {
			ctx.getInput().resizeWindow(1920, 1009);
			world.getConnection().waitForChunksRender();
			ctx.runOnClient(mc -> {
				ModuleManager.DIRECTION.setEnabled(true);
				ModuleManager.CLOCK.setEnabled(true);
				ModuleManager.SPEED.setEnabled(true);
			});
			ctx.waitTicks(20);

			ctx.getInput().pressMouse(LEFT);
			ctx.waitTicks(2);
			log("Linksklick zaehlt links=" + CpsTracker.left() + " rechts=" + CpsTracker.right());
			ctx.takeScreenshot("01-hud");

			// Startseite
			ctx.getInput().pressKey(InputConstants.KEY_RSHIFT);
			ctx.waitTicks(20);
			log("Nach Rechts-Shift: " + screen(ctx));
			ctx.takeScreenshot("02-home");

			// MOD MENU
			clickV(ctx, 160, 95);
			ctx.waitTicks(15);
			log("Nach MOD MENU: " + screen(ctx));
			ctx.takeScreenshot("03-modmenu");

			// Erste Karte umschalten
			boolean before = ModuleManager.FPS.isEnabled();
			clickV(ctx, ModMenuScreen.CX + 60, ModMenuScreen.CY + 20);
			log("Karte schaltet FPS um: " + (before != ModuleManager.FPS.isEnabled()));
			clickV(ctx, ModMenuScreen.CX + 60, ModMenuScreen.CY + 20);

			// "..." der CPS-Karte
			int cpsX = ModMenuScreen.CX + ModMenuScreen.CARD_W + ModMenuScreen.CARD_GAP;
			clickV(ctx, cpsX + ModMenuScreen.CARD_W - 14, ModMenuScreen.CY + 20);
			ctx.waitTicks(10);
			ctx.takeScreenshot("04-settings");
			clickV(ctx, ModMenuScreen.MX + 30, 16); // zurueck

			// Suche
			ctx.getInput().typeChars("zoo");
			ctx.waitTicks(10);
			int found = ctx.computeOnClient(mc -> ((ModMenuScreen) mc.gui.screen()).visibleModules().size());
			log("Suche 'zoo' findet " + found + " Modul(e)");
			ctx.takeScreenshot("05-search");
			for (int i = 0; i < 3; i++) ctx.getInput().pressKey(InputConstants.KEY_BACKSPACE);

			// Design
			clickV(ctx, ModMenuScreen.RAIL_W / 2f, 6 + 2 * 44 + 20);
			ctx.waitTicks(10);
			clickV(ctx, ModMenuScreen.CX + 2 + 1 * 28 + 10, ModMenuScreen.CY + 2 + 26 + 10);
			log("Akzentfarbe nach Klick: " + ClientSettings.ACCENT.current());
			ctx.waitTicks(10);
			ctx.takeScreenshot("06-design");
			ctx.runOnClient(mc -> ClientSettings.ACCENT.set(0));

			// HUD-Editor
			clickV(ctx, ModMenuScreen.RAIL_W / 2f, 6 + 44 + 20);
			ctx.waitTicks(10);
			log("HUD-Editor offen: " + ctx.computeOnClient(mc -> mc.gui.screen() instanceof HudEditorScreen));
			int sx = ModuleManager.CPS.x() + 5, sy = ModuleManager.CPS.y() + 5;
			int scale = ctx.computeOnClient(mc -> mc.getWindow().getGuiScale());
			ctx.getInput().setCursorPos(sx * scale, sy * scale);
			ctx.getInput().holdMouse(LEFT);
			ctx.waitTicks(2);
			ctx.getInput().setCursorPos((sx + 150) * scale, (sy + 60) * scale);
			ctx.waitTicks(2);
			ctx.takeScreenshot("07-editor");
			ctx.getInput().releaseMouse(LEFT);
			ctx.waitTicks(2);
			log("CPS verschoben nach: " + ModuleManager.CPS.x() + "," + ModuleManager.CPS.y());
			ctx.runOnClient(mc -> ModuleManager.CPS.resetPosition());

			// Pause-Menue mit Mango-Knopf
			ctx.setScreen(() -> null);
			ctx.waitTicks(5);
			ctx.getInput().pressKey(InputConstants.KEY_ESCAPE);
			ctx.waitTicks(15);
			log("Pause-Menue offen: " + ctx.computeOnClient(mc -> mc.gui.screen() instanceof PauseScreen));
			ctx.takeScreenshot("08-pause");
			clickGui(ctx, 18, 18);
			ctx.waitTicks(10);
			log("Mango-Knopf oeffnet: " + screen(ctx) + " (erwartet MangoHomeScreen: "
					+ ctx.computeOnClient(mc -> mc.gui.screen() instanceof MangoHomeScreen) + ")");

			ctx.setScreen(() -> null);
			ctx.waitTicks(5);
		}
	}
}
