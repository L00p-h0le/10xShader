# Shaders

One folder per shader family. Each holds the custom component(s) and a `*Hero.tsx` wrapper with a `variant` prop.

- `pigment-bloom/` — pigment drops blooming into still water (fluid solve). Variants: `clear`, `dark`.

Prototypes still being judged live in `../prototypes/` (one `custom/*.ts` each, switched with `/?shader=<id>` in the dev server). A prototype that is kept moves into its own folder here.
