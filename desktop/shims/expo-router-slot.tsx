/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Replacement for expo-router's `ui/Slot` module.
 *
 * expo-router's dev-only shim throws whenever a child of `<Slot>` carries a style
 * ARRAY — which `<Link asChild><Pressable style={[...]}>` does in this app — even
 * though the app is perfectly valid React Native. Production builds skip the
 * throw, which would make dev and release behave differently.
 *
 * Our Radix Slot replacement (shims/radix-slot.tsx) already flattens style arrays
 * correctly, so this module simply re-exports it under the name expo-router
 * expects.
 */
import { Slot as NativeSafeSlot } from './radix-slot';

export const Slot = NativeSafeSlot;
export default Slot;
