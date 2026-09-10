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
          // See apps/customer/app.config.js for why this is a real
          // (invisible) image rather than omitted entirely.
          image: "./assets/splash_blank.png",
          backgroundColor: "#F22B1D",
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
