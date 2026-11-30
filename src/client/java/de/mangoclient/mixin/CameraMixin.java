package de.mangoclient.mixin;

import de.mangoclient.module.ModuleManager;
import net.minecraft.client.Camera;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Zoom: verkleinert das Sichtfeld. */
@Mixin(Camera.class)
public class CameraMixin {
	@Inject(method = "calculateFov", at = @At("RETURN"), cancellable = true)
	private void mangoclient$zoom(float partialTick, CallbackInfoReturnable<Float> cir) {
		cir.setReturnValue(ModuleManager.ZOOM.applyZoom(cir.getReturnValueF()));
	}
}
