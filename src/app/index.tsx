import { StyleSheet, Text, View } from 'react-native';

/**
 * Ideiglenes kezdőképernyő.
 * TODO(2. feladat): a színeket design tokenekre cseréljük.
 * TODO(3. feladat): a szövegeket fordítási kulcsokra cseréljük.
 */
export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Aura</Text>
      <Text style={styles.subtitle}>Itt mindig meghallgatnak.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F5F3FF',
  },
  title: {
    fontSize: 40,
    fontWeight: '700',
    color: '#4C1D95',
  },
  subtitle: {
    fontSize: 16,
    color: '#6D28D9',
  },
});
