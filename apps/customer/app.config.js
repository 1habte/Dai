module.exports = {
  expo: {
    name: "RUNNR",
    slug: "runnr-customer",
    version: "1.0.0",
    scheme: "runnr",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    ios: {
      supportsTablet: true,
    },
    android: {
      adaptiveIcon: {
        backgroundColor: "#FFFFFF",
        foregroundImage: "./assets/android-icon-foreground.png",
        monochromeImage: "./assets/android-icon-monochrome.png",
      },
      predictiveBackGestureEnabled: false,
      package: "com.habcciko.runnrcustomer",
    },
    web: {
      favicon: "./assets/favicon.png",
    },
    experiments: {
      typedRoutes: true,
    },
    extra: {
      eas: {
        projectId: "66f37cf4-db42-4e23-b971-6dd60d9d599e",
      },
    },
    plugins: [
      "expo-font",
      "expo-notifications",
      [
        "expo-image-picker",
        {
          photosPermission: "RUNNR uses your photos to let you share pictures in chat with your envoy.",
        },
      ],
      [
        "expo-audio",
        {
          microphonePermission: "RUNNR uses your microphone to let you send voice messages in chat.",
        },
      ],
      [
        "expo-splash-screen",
        {
          // Fully transparent, not omitted — the plugin's Android resource
          // generation still emits XML referencing a "splashscreen_logo"
          // drawable even with no image configured, but never creates the
          // actual file, which fails resource linking at build time
          // ("resource drawable/splashscreen_logo ... not found"). A real
          // (invisible) image keeps that generation valid while still
          // rendering as a blank screen in BootSplash's own background
          // color, so the big mark appears with no visible logo before it.
          image: "./assets/splash_blank.png",
          backgroundColor: "#FDF8F0",
        },
      ],
      [
        "expo-build-properties",
        {
          android: {
            usesCleartextTraffic: true,
          },
        },
      ],
      [
        "expo-location",
        {
          locationWhenInUsePermission:
            "RUNNR uses your location to fill in your pickup or drop-off address automatically.",
        },
      ],
      // Omitted entirely (rather than included with an undefined token)
      // until RNMAPBOX_MAPS_DOWNLOAD_TOKEN is actually set — with the
      // plugin present but no token, Gradle can't resolve the native
      // Mapbox dependency and the whole Android build fails, not just
      // map features.
      process.env.RNMAPBOX_MAPS_DOWNLOAD_TOKEN && [
        "@rnmapbox/maps",
        {
          // Only needed to download the native Mapbox SDK at build time —
          // never the same as the public runtime token used in-app. Read
          // from an env var (not committed) since this repo is public.
          RNMapboxMapsDownloadToken: process.env.RNMAPBOX_MAPS_DOWNLOAD_TOKEN,
        },
      ],
    ].filter(Boolean),
  },
};
