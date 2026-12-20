import { Redirect } from 'expo-router';
import { Text, View } from '../lib/themed-native';

/** A bare `austa:///` deep link must resolve to the app's actual home route. */
export default function RootIndexRoute() {
  // Render the same branded surface during the single redirect frame (no white Inbox flash).
  return <View style={{ flex: 1, backgroundColor: '#F4F6F8', padding: 18, paddingTop: 24 }}>
    <Text style={{ color: '#D92D20', fontSize: 21, fontWeight: '900' }}>A-Usta.Az</Text>
    <Redirect href="/(drawer)/(tabs)" />
  </View>;
}
