import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useConvexAuth, useQuery } from 'convex/react';
import { ConvexAuthProvider } from '@convex-dev/auth/react';
import { api } from './convex/_generated/api';
import { authStorage, convex } from './src/convex';
import { useFonts, Fredoka_500Medium, Fredoka_600SemiBold } from '@expo-google-fonts/fredoka';
import { Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import { AppProvider, useApp } from './src/state';
import { FONTS, THEME } from './src/themes';
import { goToWebsite, PortalHost } from './src/ui';
import { DEMO_USER } from './src/mockData';
import AuthFlow from './src/auth/AuthFlow';
import ProfileScreen from './src/screens/ProfileScreen';
import BottomTabs from './src/navs/BottomTabs';
import { FocusProvider } from './src/focus';
import { LevelUpHost, ProgressProvider, useFriendsScreen, useProgressScreen } from './src/progress';
import FriendsScreen from './src/screens/FriendsScreen';
import ProgressScreen from './src/screens/ProgressScreen';
import { WellbeingProvider, WellbeingScreens } from './src/wellbeing';
import { NudgeProvider } from './src/nudges';
import { CheerHost } from './src/cheers';

const isWeb = Platform.OS === 'web';
// On the web, ?demo=1 skips the login screens
const skipLogin = isWeb && !!new URLSearchParams(window.location.search).get('demo');

// Your progress and Friends open over everything, like Profile
function PanelHost() {
  const progress = useProgressScreen();
  const friends = useFriendsScreen();
  if (!progress.open && !friends.open) return null;
  return (
    <View style={StyleSheet.absoluteFill}>
      {progress.open ? <ProgressScreen onClose={progress.hide} /> : <FriendsScreen onClose={friends.hide} />}
    </View>
  );
}

function MainApp() {
  const [profile, setProfile] = useState(false);
  return (
    // XP and level-ups for every action, and "Take a minute" / "Need to talk?" over any tab.
    // These wrap the PortalHost so sheets and full-screen panels can reach them too.
    <ProgressProvider>
      <WellbeingProvider>
        {/* Sheets and toasts open inside the PortalHost, so they stay within the phone frame on a computer */}
        <PortalHost>
          {/* A focus session keeps running while you switch tabs */}
          <FocusProvider>
            {/* Scroll check-ins slide down over any tab */}
            <NudgeProvider>
              <BottomTabs onProfile={() => setProfile(true)} />
              {profile && (
                <View style={StyleSheet.absoluteFill}>
                  <ProfileScreen onClose={() => setProfile(false)} />
                </View>
              )}
              <PanelHost />
            </NudgeProvider>
          </FocusProvider>
          <WellbeingScreens />
          <CheerHost />
          <LevelUpHost />
        </PortalHost>
      </WellbeingProvider>
    </ProgressProvider>
  );
}

// Fallback display name for accounts that never finished onboarding
const nameFromEmail = (email) => {
  const name = (email || '').split('@')[0].replace(/[^a-z]/gi, '') || 'Friend';
  return name.charAt(0).toUpperCase() + name.slice(1);
};

function Root() {
  const { user, setUser, onboarding, settings } = useApp();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : 'skip');

  // Signed in (just now, or remembered from last time): load the account into the app
  useEffect(() => {
    if (!user && !onboarding && me) setUser({ name: me.name || nameFromEmail(me.email), email: me.email });
  }, [user, onboarding, me, setUser]);

  // Wait for the account's saved settings, so the pop color and goal don't flash the defaults
  if (user && settings) return <MainApp />;
  if (user) return null;
  // Still checking for a remembered login
  if (!onboarding && (isLoading || (isAuthenticated && me === undefined))) return null;
  return <AuthFlow />;
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Fredoka_500Medium,
    Fredoka_600SemiBold,
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });
  // Show the phone frame only on wider screens; on a phone's browser the app fills the screen
  const { width } = useWindowDimensions();
  const framed = isWeb && width > 500;

  return (
    <ConvexAuthProvider
      client={convex}
      storage={authStorage}
      api={{
        refreshSession: api.auth.refreshSession,
        signOut: api.auth.signOut,
        isAuthenticated: api.auth.isAuthenticated,
      }}
    >
    <SafeAreaProvider>
      <View style={[styles.outer, framed && { backgroundColor: THEME.mint }]}>
        {framed && (
          <Pressable
            onPress={goToWebsite}
            accessibilityRole="link"
            style={({ hovered }) => [styles.siteLink, hovered && { backgroundColor: THEME.primary }]}
          >
            <Text style={styles.siteLinkText}>← Back to the BalanceMe website</Text>
          </Pressable>
        )}
        <View style={[styles.phone, framed && styles.frame]}>
          {fontsLoaded && (
            <AppProvider initialUser={skipLogin ? DEMO_USER : null}>
              <Root />
            </AppProvider>
          )}
          <StatusBar style="dark" />
        </View>
      </View>
    </SafeAreaProvider>
    </ConvexAuthProvider>
  );
}

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    backgroundColor: THEME.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phone: {
    flex: 1,
    width: '100%',
    overflow: 'hidden',
    backgroundColor: THEME.bg,
  },
  siteLink: { marginBottom: 12, paddingHorizontal: 18, paddingVertical: 9, borderRadius: 999, backgroundColor: THEME.text },
  siteLinkText: { color: '#ffffff', fontFamily: FONTS.bold, fontSize: 14 },
  // On a computer the app shows inside a phone-sized frame
  frame: { maxWidth: 420, maxHeight: 860, borderRadius: 32, borderWidth: 1, borderColor: 'rgba(22, 64, 61, 0.12)' },
});
