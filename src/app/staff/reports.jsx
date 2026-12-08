import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

export default function StaffReports() {
  const router = useRouter();
  const { user, staffBookings, staffTickets } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  if (!user?.isStaff) return null;

  const activeBookings = staffBookings.filter((booking) => booking.status === 'ACTIVE').length;
  const cancelledBookings = staffBookings.filter((booking) => booking.status === 'CANCELLED').length;
  const customers = new Set(staffBookings.map((booking) => booking.userId)).size;
  const seatsBooked = staffBookings
    .filter((booking) => booking.status === 'ACTIVE')
    .reduce((total, booking) => total + booking.seats.length, 0);

  const metrics = [
    ['TOTAL BOOKINGS', staffBookings.length],
    ['ACTIVE BOOKINGS', activeBookings],
    ['CANCELLED BOOKINGS', cancelledBookings],
    ['TICKETS ISSUED', staffTickets.length],
    ['ACTIVE SEATS BOOKED', seatsBooked],
    ['CUSTOMERS WITH BOOKINGS', customers],
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to staff dashboard"
          onPress={() => router.back()}
          style={styles.back}
        >
          <ArrowLeft size={24} color={colors.accent} />
        </Pressable>
        <Text style={styles.heading}>REPORTS</Text>
        <Text style={styles.subtitle}>Live counts from bookings and tickets.</Text>

        {metrics.map(([label, value]) => (
          <View key={label} style={styles.metric}>
            <Text style={styles.metricLabel}>{label}</Text>
            <Text style={styles.metricValue}>{value}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (c) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bg },
  content: { padding: 20, paddingBottom: 40 },
  back: { alignSelf: 'flex-start', marginBottom: 20 },
  heading: { color: c.text, fontSize: 26, fontWeight: '900', letterSpacing: 2 },
  subtitle: { color: c.textMuted, marginTop: 8, marginBottom: 24 },
  metric: {
    backgroundColor: c.card, borderLeftWidth: 4, borderLeftColor: c.accent,
    borderRadius: 7, padding: 17, marginBottom: 11,
  },
  metricLabel: { color: c.textMuted, fontSize: 10, fontWeight: 'bold', letterSpacing: 1.2 },
  metricValue: { color: c.text, fontSize: 25, fontWeight: '900', marginTop: 7 },
});
