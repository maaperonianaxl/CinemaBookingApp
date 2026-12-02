import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { BarChart3, Film, Ticket, User } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { movies } from '../../data/movies';
import { formatDate, getStatus } from '../../utils/dates';

const getMovieTitle = (id) => movies.find((movie) => movie.id === id)?.title || id;

export default function StaffDashboard() {
  const router = useRouter();
  const { user, staffBookings, staffTickets } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  if (!user?.isStaff) return null;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>CINEMA STAFF</Text>
            <Text style={styles.subtitle}>OPERATIONS OVERVIEW</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open your account"
            style={styles.profileButton}
            onPress={() => router.push('/profile')}
          >
            <User size={20} color={colors.accent} />
          </Pressable>
        </View>

        <View style={styles.actions}>
          <Pressable style={styles.actionButton} onPress={() => router.push('/movies')}>
            <Film size={19} color={colors.accent} />
            <Text style={styles.actionText}>MOVIES, SHOWTIMES & SEATS</Text>
          </Pressable>
          <Pressable style={styles.actionButton} onPress={() => router.push('/staff/reports')}>
            <BarChart3 size={19} color={colors.accent} />
            <Text style={styles.actionText}>REPORTS</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>ALL BOOKINGS</Text>
        {staffBookings.length === 0 ? (
          <Text style={styles.empty}>No bookings yet.</Text>
        ) : staffBookings.map((booking) => (
          <View key={booking.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.movieTitle}>{getMovieTitle(booking.movieId)}</Text>
              <Text style={styles.status}>{getStatus(booking)}</Text>
            </View>
            <Text style={styles.detail}>
              {formatDate(booking.date)} - {booking.time}
            </Text>
            <Text style={styles.detail}>Seats: {booking.seats.join(', ')}</Text>
            <Text style={styles.recordId}>Booking {booking.id}</Text>
          </View>
        ))}

        <Text style={styles.sectionTitle}>ALL TICKETS</Text>
        {staffTickets.length === 0 ? (
          <Text style={styles.empty}>No tickets yet.</Text>
        ) : staffTickets.map((ticket) => (
          <View key={ticket.id} style={styles.ticketCard}>
            <Ticket size={19} color={colors.accent} />
            <View style={styles.ticketInfo}>
              <Text style={styles.movieTitle}>{getMovieTitle(ticket.movieId)}</Text>
              <Text style={styles.detail}>
                {formatDate(ticket.date)} - {ticket.time} - Seat {ticket.seat}
              </Text>
            </View>
            <Text style={styles.ticketCode}>{ticket.code}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (c) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bg },
  content: { padding: 20, paddingBottom: 40 },
  header: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 26,
  },
  logo: { color: c.accent, fontSize: 23, fontWeight: '900', letterSpacing: 2 },
  subtitle: { color: c.textMuted, fontSize: 10, letterSpacing: 1.5, marginTop: 5 },
  profileButton: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: c.card,
    borderWidth: 1, borderColor: c.accent, alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { gap: 10, marginBottom: 30 },
  actionButton: {
    minHeight: 52, paddingHorizontal: 15, backgroundColor: c.card,
    borderWidth: 1, borderColor: c.border, borderRadius: 8,
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  actionText: { color: c.text, fontSize: 12, fontWeight: 'bold', letterSpacing: 1 },
  sectionTitle: {
    color: c.accent, fontSize: 16, fontWeight: '900',
    letterSpacing: 1.5, marginBottom: 12, marginTop: 8,
  },
  empty: { color: c.textMuted, textAlign: 'center', padding: 18 },
  card: { backgroundColor: c.card, borderRadius: 8, padding: 15, marginBottom: 10 },
  cardHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', gap: 10, marginBottom: 8,
  },
  movieTitle: { color: c.text, fontSize: 14, fontWeight: 'bold', flexShrink: 1 },
  status: { color: c.accent, fontSize: 10, fontWeight: 'bold' },
  detail: { color: c.textMuted, fontSize: 12, marginTop: 4 },
  recordId: { color: c.textDim, fontSize: 9, marginTop: 10 },
  ticketCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: c.card, borderRadius: 8, padding: 14, marginBottom: 9,
  },
  ticketInfo: { flex: 1 },
  ticketCode: { color: c.accent, fontSize: 11, fontWeight: '900' },
});
