module.exports = {
  expo: {
    name: "Dai",
    description: "Dai — On-Demand Errands. Request anything in Addis Ababa; a runner gets it done.",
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
        backgroundColor: "#F22B1D",
        foregroundImage: "./assets/android-icon-foreground.png",
        monochromeImage: "./assets/android-icon-monochrome.png",
      },
      predictiveBackGestureEnabled: false,
      package: "com.habcciko.daicustomer",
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
        projectId: "66f37cf4-db42-4e23-b971-6dd60d9d599e",
      },
    },
    plugins: [
      "expo-font",
      "expo-notifications",
      "expo-localization",
      "expo-web-browser",
      [
        "expo-image-picker",
        {
          photosPermission: "Dai uses your photos to let you share pictures in chat with your envoy.",
        },
      ],
      [
        "expo-audio",
        {
          microphonePermission: "Dai uses your microphone to let you send voice messages in chat.",
        },
      ],
      [
        "expo-splash-screen",
        {
          // The actual wordmark, not a blank placeholder — this native
          // splash is what the OS paints the instant the app launches,
          // before the JS bundle even starts loading, so it needs the real
          // logo to look instant rather than waiting for BootSplash (a JS
          // component) to mount before any branding shows up. imageWidth
          // 280 matches BootSplash's own sizing (screenWidth * 0.72 on a
          // ~390dp-wide phone) so there's no visible resize on handoff.
          image: "./assets/dai_boot_wordmark.png",
          imageWidth: 280,
          backgroundColor: "#FDF8F0",
          // Android's SplashScreen API fits the icon into its own square
          // envelope and crops whatever doesn't fit, regardless of
          // resizeMode — fine for a square mark, not for a wide wordmark
          // like this one, which comes out visibly cut off. iOS has no such
          // constraint and renders the wordmark correctly, so only Android
          // gets a fully transparent placeholder image instead — just the
          // background color shows — and BootSplash paints the full
          // wordmark the instant JS mounts. Omitting the image outright
          // isn't an option: the plugin's Android styles generator
          // unconditionally references the generated drawable, so a
          // missing one fails the release build at processReleaseResources
          // with "resource drawable/splashscreen_logo not found".
          android: {
            image: "./assets/splash-blank.png",
            imageWidth: 1,
          },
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
            "Dai uses your location to fill in your pickup or drop-off address automatically.",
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
