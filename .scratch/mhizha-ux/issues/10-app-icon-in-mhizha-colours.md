# App icon in Mhizha colours

Label: wayfinder:prototype
Type: prototype
Status: resolved

## Question

Recolour the current launcher drawing in Mhizha's colours, with a gradient allowed: the launcher icon, the Android adaptive foreground and background, the monochrome icon and a splash screen, light and dark. Does the in-app house mark stay as it is, or change to match the launcher? Prototype the options side by side.

## Answer

Prototype: branch `prototype/app-icon`, `assets/PROTOTYPE-app-icon.html` (four options side by side; the owner chose the chevron, without the gradient).

1. **One mark everywhere: the chevron.** The launcher drawing (the chevron from the template) is Mhizha's logo. The in-app house mark goes: the `Mark` beside "Mhizha" on Home and the Welcome screens becomes the chevron. The owner was told the chevron comes from Expo's starter template and chose to keep it (2026-12-05).
2. **One colour, no gradient.** Only the existing tokens: `brand` #C2410C (light) and #FB923C (dark), on `page` #F6F7F7 and #0A0A0A. No new colours, no shading, no shadow.
3. **Launcher and adaptive icon:** a white chevron on a flat #C2410C plate, so it reads on light and dark home screens (white on #C2410C is about 5.2:1). Adaptive background is the flat #C2410C; the foreground is the white chevron inside the safe zone.
4. **Themed icon and notification icon:** one one-colour chevron file, used as the Android monochrome icon and the reminder notification's small icon (its colour stays #C2410C).
5. **Splash:** the chevron alone, `brand` on `page`: #C2410C on #F6F7F7 in light, #FB923C on #0A0A0A in dark. No words, no plate.
6. **In the app:** the chevron mark in `brand`, at the mark size used today, with the same rounded line style as the other icons.
7. The Expo template images in `assets/` (icon, adaptive foreground, background, monochrome, splash, favicon) are all replaced; the old blue drawing and its guide lines go.
