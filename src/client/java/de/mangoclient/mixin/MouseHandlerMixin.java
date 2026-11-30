package de.mangoclient.mixin;

import de.mangoclient.module.ModuleManager;
import de.mangoclient.util.CpsTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.MouseHandler;
import net.minecraft.client.input.MouseButtonInfo;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Zaehlt Klicks fuer CPS und faengt das Mausrad beim Zoomen ab. */
@Mixin(MouseHandler.class)
public class MouseHandlerMixin {
	@Inject(method = "onButton", at = @At("HEAD"))
	private void mangoclient$countClick(long window, MouseButtonInfo info, int action, CallbackInfo ci) {
		// action 1 = gedrueckt
		if (action == 1 && Minecraft.getInstance().gui.screen() == null) {
			CpsTracker.click(info.button());
		}
	}

	@Inject(method = "onScroll", at = @At("HEAD"), cancellable = true)
	private void mangoclient$zoomScroll(long window, double xOffset, double yOffset, CallbackInfo ci) {
		if (ModuleManager.ZOOM.onScroll(yOffset)) {
			ci.cancel();
		}
	}
}
