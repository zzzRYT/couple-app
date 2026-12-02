import { existsSync, readFileSync } from 'node:fs';
import { APP_IDENTITY, EAS_PROJECT, IOS_WIDGETS_SIGNED, appVariant } from './src/shared/config/identity.ts';
import { productionTarget, supabaseBuildValues } from './src/shared/config/supabase.ts';
import { SPLASH } from './src/shared/config/splash.ts';

// APP_VARIANT comes from the EAS build profile (eas.json). Development and preview builds use the separate .dev
// bundle id so the owner can register it with Apple before the production name check (G2).
const variant = appVariant(process.env.APP_VARIANT);
const dev = variant !== 'production';
if (!dev && process.env.EXPO_PUBLIC_DEV_EMAIL_LOGIN === 'true') {
  throw new Error('EXPO_PUBLIC_DEV_EMAIL_LOGIN must not be set for production builds');
}

// Hot Updater's native default channel (docs/ota.md): an OTA bundle reaches only builds on its channel and fingerprint.
// HOT_UPDATER_CHANNEL points a local Release build at a test channel; store builds always use their variant's channel.
const otaChannel = process.env.HOT_UPDATER_CHANNEL || variant;
if (process.env.EAS_BUILD === 'true' && process.env.HOT_UPDATER_CHANNEL) {
  throw new Error('HOT_UPDATER_CHANNEL is for local test builds; EAS builds use the channel of their variant');
}
if (process.env.EAS_BUILD === 'true' && variant !== 'development' && !process.env.EXPO_PUBLIC_HOT_UPDATER_API_KEY) {
  throw new Error('EXPO_PUBLIC_HOT_UPDATER_API_KEY must be set in the EAS environment for preview and production builds');
}
// The App Store binary refuses to start without Aroom-prod's values (src/shared/config/supabase.ts), so its build stops first.
if (process.env.EAS_BUILD === 'true' && variant === 'production' && !productionTarget(supabaseBuildValues(process.env))) {
  throw new Error('EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in the EAS production environment must be Aroom-prod\'s');
}

const iosBundleId = dev ? APP_IDENTITY.devIosBundleId : APP_IDENTITY.iosBundleId;

// GA4 through Firebase (docs/analytics.md). EAS hands the variant's plist in the GOOGLE_SERVICE_INFO_PLIST file variable; a local build
// uses an untracked GoogleService-Info.dev.plist (or GoogleService-Info.plist for production). Without one (CI, local builds that skip
// analytics) the app plugin stays out and the binary sends nothing to GA. Its BUNDLE_ID picks the GA property, so another variant's plist stops the build.
const googleServicesFile = process.env.GOOGLE_SERVICE_INFO_PLIST || (dev ? './GoogleService-Info.dev.plist' : './GoogleService-Info.plist');
const hasGoogleServices = existsSync(googleServicesFile);
if (process.env.EAS_BUILD === 'true' && variant !== 'development' && !hasGoogleServices) {
  throw new Error('GOOGLE_SERVICE_INFO_PLIST must be set in the EAS environment to the Firebase plist of this variant for preview and production builds');
}
if (hasGoogleServices) {
  const plistBundleId = /<key>BUNDLE_ID<\/key>\s*<string>([^<]*)<\/string>/.exec(readFileSync(googleServicesFile, 'utf8'))?.[1];
  if (plistBundleId !== iosBundleId) throw new Error(`GoogleService-Info.plist is for ${plistBundleId ?? 'no bundle'}, but this build is ${iosBundleId}`);
}
const widgets = IOS_WIDGETS_SIGNED || process.env.IOS_WIDGETS === 'true';
const widgetDefinitions = 'src/entities/widget/config/definitions.ts';
const homeFamilies = ['systemMedium', 'systemLarge'];
const ddayFamilies = ['systemSmall', ...homeFamilies, 'accessoryCircular', 'accessoryRectangular', 'accessoryInline'];
const listFamilies = ['systemSmall', ...homeFamilies, 'accessoryCircular'];
// Listed before expo-widgets: mods run last-added first, and this one needs the extension target that plugin creates.
const widgetPlugins = [
  './plugins/withWidgetResources.js',
  ['expo-widgets', {
    bundleIdentifier: `${iosBundleId}${APP_IDENTITY.widgetBundleIdSuffix}`,
    groupIdentifier: dev ? APP_IDENTITY.devAppGroupId : APP_IDENTITY.appGroupId,
    // The names are Localizable.strings keys: SwiftUI looks these literals up in the extension bundle.
    widgets: [
      { name: 'DDayWidget', displayName: 'widget.gallery.dday.name', description: 'widget.gallery.dday.desc', ios: { supportedFamilies: ddayFamilies, contentMarginsDisabled: true, initialLayout: widgetDefinitions } },
      { name: 'ListWidget', displayName: 'widget.gallery.list.name', description: 'widget.gallery.list.desc', ios: { supportedFamilies: listFamilies, contentMarginsDisabled: true, initialLayout: widgetDefinitions } },
    ],
  }],
];

export default {
  expo: {
    name: dev ? `${APP_IDENTITY.name} (${variant})` : APP_IDENTITY.name,
    slug: APP_IDENTITY.slug,
    icon: './assets/icon/icon.png',
    orientation: 'portrait',
    userInterfaceStyle: 'automatic',
    owner: EAS_PROJECT.owner,
    scheme: dev ? ['aroom-dev', 'aroom'] : 'aroom',
    version: '1.0.1',
    ios: { bundleIdentifier: iosBundleId, ...(hasGoogleServices ? { googleServicesFile } : {}), icon: { light: './assets/icon/icon.png', dark: './assets/icon/icon-dark.png', tinted: './assets/icon/icon-tinted.png' }, usesAppleSignIn: true, associatedDomains: ['applinks:aroom.jinjinstar.com', 'webcredentials:aroom.jinjinstar.com'], infoPlist: { ITSAppUsesNonExemptEncryption: false } },
    android: { package: dev ? APP_IDENTITY.devAndroidApplicationId : APP_IDENTITY.androidApplicationId, adaptiveIcon: { foregroundImage: './assets/icon/adaptive-icon-foreground.png', backgroundColor: '#FBF1E3', monochromeImage: './assets/icon/adaptive-icon-monochrome.png' }, intentFilters: [{ action: 'VIEW', autoVerify: true, data: [{ scheme: 'https', host: 'aroom.jinjinstar.com', pathPrefix: '/i/' }], category: ['BROWSABLE', 'DEFAULT'] }] },
    plugins: [
      'expo-router',
      'expo-apple-authentication',
      // V0-12 launch screen; src/_app/splash/BrandSplash.tsx takes over with the same image, size and ground.
      ['expo-splash-screen', { image: SPLASH.image, imageWidth: SPLASH.imageWidth, resizeMode: 'contain', backgroundColor: SPLASH.background.light, dark: { backgroundColor: SPLASH.background.dark } }],
      ['@hot-updater/expo', { channel: otaChannel }],
      // RNFB 27 ships Firebase to iOS through Swift Package Manager only, which needs dynamic frameworks; `static` fails pod install.
      ['expo-build-properties', { ios: { useFrameworks: 'dynamic' } }],
      ...(hasGoogleServices ? ['@react-native-firebase/app'] : []),
      // Links FirebaseAnalyticsCore instead of FirebaseAnalytics: no AdSupport, no IDFA, no App Tracking Transparency prompt.
      ['@react-native-firebase/analytics', { ios: { withoutAdIdSupport: true } }],
      ...(widgets ? widgetPlugins : []),
    ],
    extra: { eas: { projectId: EAS_PROJECT.projectId }, appVariant: variant },
  },
};
