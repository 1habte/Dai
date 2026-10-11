module.exports = {
  expo: {
    name: "Dai Pro",
    description: "Dai Pro — the runner app for Dai: On-Demand Errands. Accept jobs, deliver, get paid.",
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
      googleServicesFile: "./google-services.json",
    },
    web: {
      favicon: "./assets/favicon.png",
    },
    experiments: {
      typedRoutes: true,
    },
    extra: {
      eas: {
        projectId: "9a2be6e9-9c78-4e02-9af4-e53fa3ed143d",
      },
    },
    plugins: [
      "expo-font",
      "expo-notifications",
      "expo-localization",
      [
        "expo-image-picker",
        {
          photosPermission: "Dai Pro uses your photos to let you share pictures in chat with the customer.",
          cameraPermission: "Dai Pro uses your camera to photograph price tags and receipts.",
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
          // Cream background + the plain red "Dai" wordmark — matches the
          // customer app's splash exactly. "Pro" isn't part of this native
          // image (no flattened red "Dai Pro" asset exists), so it appears
          // a beat later once BootSplash mounts — a much smaller handoff
          // gap than the old red-bg/white-text scheme flipping entirely.
          image: "./assets/dai_logo_transparent.png",
          imageWidth: 190,
          backgroundColor: "#FDF8F0",
          // Android's SplashScreen API fits the icon into its own square
          // envelope and crops whatever doesn't fit, regardless of
          // resizeMode. iOS has no such constraint and renders this
          // correctly, so only Android gets a fully transparent placeholder
          // image instead — just the background color shows — and
          // BootSplash paints the full lockup the instant JS mounts.
          // Omitting the image outright isn't an option: the plugin's
          // Android styles generator unconditionally references the
          // generated drawable, so a missing one fails the release build at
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
