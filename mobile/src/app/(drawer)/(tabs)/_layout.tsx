import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';
import { Feather, View } from '../../../lib/themed-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../../lib/app-settings';

const RED = '#D92D20';
const MUTED = '#87919E';

export const unstable_settings = { anchor: 'index' };

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  // Currency lives in AppSettingsContext. Tabs only need theme state; keeping
  // the navigation layout subscribed to currency changes can rebuild native
  // tab descriptors while an account/settings route is active.
  const dark = useAppTheme().colorScheme === 'dark';
  return <Tabs backBehavior="initialRoute" screenOptions={{
    lazy: true,
    headerShown: false,
    tabBarActiveTintColor: RED,
    tabBarInactiveTintColor: dark ? '#AAB5C0' : MUTED,
    tabBarLabelStyle: { fontSize: 9, fontWeight: '600', marginBottom: 2, flexShrink: 1, textAlign: 'center' },
    tabBarStyle: { minHeight: 61 + insets.bottom, paddingTop: 5, paddingBottom: Math.max(insets.bottom, 5), borderTopColor: dark ? '#34414E' : '#E8EBEF', backgroundColor: dark ? '#151D26' : '#FFFFFF' },
  }}>
    <Tabs.Screen name="index" options={{ title: 'Əsas', tabBarIcon: ({ color, size }) => <Feather name="home" color={String(color)} size={size} /> }} />
    <Tabs.Screen name="favorites" options={{ title: 'Seçilmişlər', tabBarIcon: ({ color, size }) => <Feather name="heart" color={String(color)} size={size} /> }} />
    <Tabs.Screen name="create" options={{ title: 'Yeni elan', tabBarIcon: () => <View style={[styles.createButton, { backgroundColor: RED }]}><Feather name="plus" size={26} color="#FFFFFF" /></View>, tabBarLabel: 'Yeni elan' }} />
    <Tabs.Screen name="messages" options={{ title: 'Mesajlar', tabBarIcon: ({ color, size }) => <Feather name="message-circle" color={String(color)} size={size} /> }} />
    <Tabs.Screen name="account" options={{ title: 'Hesab', tabBarIcon: ({ color, size }) => <Feather name="user" color={String(color)} size={size} /> }} />
  </Tabs>;
}

const styles = StyleSheet.create({ createButton: { width: 48, height: 48, borderRadius: 24, marginTop: -21, backgroundColor: RED, borderColor: '#F4F6F8', borderWidth: 4, alignItems: 'center', justifyContent: 'center' } });
