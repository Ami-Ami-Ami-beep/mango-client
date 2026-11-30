package de.mangoclient.mixin;

import net.minecraft.client.Minecraft;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Fenstertitel: "Mango Client | Minecraft 26.3 ..." */
@Mixin(Minecraft.class)
public class MinecraftMixin {
	@Inject(method = "createTitle", at = @At("RETURN"), cancellable = true)
	private void mangoclient$title(CallbackInfoReturnable<String> cir) {
		cir.setReturnValue("Mango Client | " + cir.getReturnValue());
	}
}
