module.exports = {
  expo: {
    name: "Dai Pro",
    slug: "runnr-runner",
    version: "1.0.0",
    scheme: "runnrrunner",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    ios: {
      supportsTablet: true,
    },
    android: {
      adaptiveIcon: {
        backgroundColor: "#F22B1D",
        foregroundImage: "./assets/android-icon-foreground.png",
        monochromeImage: "./assets/android-icon-monochrome.png",
      },
      predictiveBackGestureEnabled: false,
      package: "com.habcciko.dairunner",
    },
    web: {
      favicon: "./assets/favicon.png",
    },
    experiments: {
      typedRoutes: true,
    },
    plugins: [
      "expo-font",
      "expo-notifications",
      [
        "expo-image-picker",
        {
          photosPermission: "Dai Pro uses your photos to let you share pictures in chat with the customer.",
        },
      ],
      [
        "expo-audio",
        {
          microphonePermission: "Dai Pro uses your microphone to let you send voice messages in chat.",
        },
      ],
      [
        "expo-splash-screen",
        {
          // The full "Dai Pro" lockup as one flattened image, not just the
          // wordmark — this native splash is what the OS paints the
          // instant the app launches, before the JS bundle even starts
          // loading. It used to be a blank placeholder (BootSplash painted
          // everything once JS was ready), then just the wordmark with
          // "Pro" animating in separately in JS — both of which read as a
          // two-stage splash. This is pixel-equivalent to what BootSplash
          // now renders statically, so the handoff is invisible.
          image: "./assets/dai_wordmark_pro_white.png",
          imageWidth: 298,
          backgroundColor: "#F22B1D",
          // Android's SplashScreen API fits the icon into its own square
          // envelope and crops whatever doesn't fit, regardless of
          // resizeMode — this wide "Dai Pro" lockup comes out visibly cut
          // off there. iOS has no such constraint and renders it correctly,
          // so only Android gets a fully transparent placeholder image
          // instead — just the background color shows — and BootSplash
          // paints the full lockup the instant JS mounts. Omitting the
          // image outright isn't an option: the plugin's Android styles
          // generator unconditionally references the generated drawable,
          // so a missing one fails the release build at
          // processReleaseResources with "resource drawable/
          // splashscreen_logo not found".
          android: {
            image: "./assets/splash-blank.png",
            imageWidth: 1,
          },
        },
      ],
      [
        "expo-location",
        {
          locationWhenInUsePermission:
            "Dai Pro uses your location to show you on the map and share your position with customers on active jobs.",
        },
      ],
      // Omitted entirely (rather than included with an undefined token)
      // until RNMAPBOX_MAPS_DOWNLOAD_TOKEN is actually set — with the
      // plugin present but no token, Gradle can't resolve the native
      // Mapbox dependency and the whole Android build fails, not just
      // map features. See apps/customer/app.config.js for the same pattern.
      process.env.RNMAPBOX_MAPS_DOWNLOAD_TOKEN && [
        "@rnmapbox/maps",
        {
          RNMapboxMapsDownloadToken: process.env.RNMAPBOX_MAPS_DOWNLOAD_TOKEN,
        },
      ],
    ].filter(Boolean),
  },
};
