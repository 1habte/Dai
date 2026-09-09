module.exports = {
  expo: {
    name: "RUNNR Pro",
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
        backgroundColor: "#FFFFFF",
        foregroundImage: "./assets/android-icon-foreground.png",
        monochromeImage: "./assets/android-icon-monochrome.png",
      },
      predictiveBackGestureEnabled: false,
      package: "com.habcciko.runnrrunner",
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
          photosPermission: "RUNNR Pro uses your photos to let you share pictures in chat with the customer.",
        },
      ],
      [
        "expo-audio",
        {
          microphonePermission: "RUNNR Pro uses your microphone to let you send voice messages in chat.",
        },
      ],
      [
        "expo-splash-screen",
        {
          // See apps/customer/app.config.js for why this is a real
          // (invisible) image rather than omitted entirely.
          image: "./assets/splash_blank.png",
          backgroundColor: "#031B35",
        },
      ],
    ],
  },
};
