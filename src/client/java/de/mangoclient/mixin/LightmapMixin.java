package de.mangoclient.mixin;

import de.mangoclient.module.ModuleManager;
import net.minecraft.client.renderer.LightmapRenderStateExtractor;
import net.minecraft.client.renderer.state.LightmapRenderState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Fullbright: volle Helligkeit wie mit Nachtsicht, ohne den Trank. */
@Mixin(LightmapRenderStateExtractor.class)
public class LightmapMixin {
	@Inject(method = "extract", at = @At("RETURN"))
	private void mangoclient$fullbright(LightmapRenderState state, float partialTick, CallbackInfo ci) {
		if (ModuleManager.FULLBRIGHT.isEnabled()) {
			state.brightness = 1.0f;
			state.nightVisionEffectIntensity = 1.0f;
			state.needsUpdate = true;
		}
	}
}
