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
