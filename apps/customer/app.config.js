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
      [
        "expo-splash-screen",
        {
          // No image at all — a blank screen in the same color BootSplash
          // opens with, so the big mark simply appears the instant JS
          // mounts instead of a small native mark flashing first.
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
