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
import { AppProvider, ThemeContext, useApp } from './src/state';
import { FONTS, POP_COLORS, THEME } from './src/themes';
import { goToWebsite } from './src/ui';
import { DEMO_USER } from './src/mockData';
import AuthFlow from './src/auth/AuthFlow';
import ProfileScreen from './src/screens/ProfileScreen';
import BottomTabs from './src/navs/BottomTabs';

const isWeb = Platform.OS === 'web';
// On the web, ?demo=1 skips the login screens
const skipLogin = isWeb && !!new URLSearchParams(window.location.search).get('demo');

function MainApp() {
  const [profile, setProfile] = useState(false);
  return (
    <View style={{ flex: 1 }}>
      <BottomTabs onProfile={() => setProfile(true)} />
      {profile && (
        <View style={StyleSheet.absoluteFill}>
          <ProfileScreen onClose={() => setProfile(false)} />
        </View>
      )}
    </View>
  );
}

// Fallback display name for accounts that never finished onboarding
const nameFromEmail = (email) => {
  const name = (email || '').split('@')[0].replace(/[^a-z]/gi, '') || 'Friend';
  return name.charAt(0).toUpperCase() + name.slice(1);
};

function Root() {
  const { user, setUser, onboarding } = useApp();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : 'skip');

  // Signed in (just now, or remembered from last time): load the account into the app
  useEffect(() => {
    if (!user && !onboarding && me) setUser({ name: me.name || nameFromEmail(me.email), email: me.email });
  }, [user, onboarding, me, setUser]);

  if (user) return <MainApp />;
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
  // The user's pop color lives here so it survives signing out and back in while the app is open
  const [pop, setPop] = useState(POP_COLORS[0].color);
  const theme = { ...THEME, pop, setPop };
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
            <ThemeContext.Provider value={theme}>
              <AppProvider initialUser={skipLogin ? DEMO_USER : null}>
                <Root />
              </AppProvider>
            </ThemeContext.Provider>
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
