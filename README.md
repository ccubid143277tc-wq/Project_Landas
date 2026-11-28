# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

### Map imagery

The map uses MapTiler Satellite when a MapTiler API key is configured. Create or copy a key from the [MapTiler account](https://cloud.maptiler.com/account/keys/) and add it to the root `.env.local` file:

```env
EXPO_PUBLIC_MAPTILER_KEY=your_maptiler_key
```

Restart Expo after adding the key. It is included in the client app, so follow [MapTiler's API key security guidance](https://docs.maptiler.com/guides/developer/credentials/api-key/). Without a key, the map continues to use Esri World Imagery. Imagery dates vary by location and are not guaranteed to be current.

### Hiking

The hike screen uses foreground GPS to identify the current place and record route and distance. Before starting, hikers can optionally enter **From** and **To** details; these are trip notes and do not provide turn-by-turn navigation. While tracking, hikers can take photos that are pinned to their current GPS coordinates on the hike map. Route and photo pins stay in the active screen session and are not saved after leaving it. The native app displays the live marker and route on its map; the web preview uses a map placeholder. It checks existing location permission when opened; use **Locate** or **Start Hike** to request permission when needed. On web, place names use the MapTiler key; without it, the page displays GPS coordinates. Tracking pauses when the app is backgrounded.

### Trail hazard reports

Hikers and tour operators can attach up to three compressed photos, describe a hazard, and pin its location from the trail map or hike session. The form starts at the latest GPS position when available. Reports are saved on the current device and appear as category-colored markers with photo previews on the native map. The project does not currently have a reporting API or shared backend, so reports are not sent to other devices or operators.

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
