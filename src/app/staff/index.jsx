
import { useRouter } from 'expo-router';
import {
  BarChart3,
  CalendarCheck,
  ChevronRight,
  Film,
  Settings,
  Ticket,
  UserRound,
  Users,
} from 'lucide-react-native';
import { useMemo } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { movies } from '../../data/movies';
import { formatDate, getStatus } from '../../utils/dates';

const getMovieTitle = (id) =>
  movies.find((movie) => movie.id === id)?.title || id;

export default function StaffDashboard() {
  const router = useRouter();

  const { user, staffBookings, staffTickets } = useAuth();
  const { colors } = useTheme();

  const styles = useMemo(() => makeStyles(colors), [colors]);

  if (!user?.isStaff) return null;

  // Calculate dashboard statistics
  const totalBookings = staffBookings.length;

  const activeBookings = staffBookings.filter(
    (booking) => booking.status === 'ACTIVE'
  ).length;

  const cancelledBookings = staffBookings.filter(
    (booking) => booking.status === 'CANCELLED'
  ).length;

  const totalTickets = staffTickets.length;

  const totalCustomers = new Set(
    staffBookings.map((booking) => booking.userId)
  ).size;

  const activeSeats = staffBookings
    .filter((booking) => booking.status === 'ACTIVE')
    .reduce((total, booking) => total + booking.seats.length, 0);

  const activePercentage = totalBookings
    ? Math.round((activeBookings / totalBookings) * 100)
    : 0;

  // Dashboard statistic cards
  const statistics = [
    {
      label: 'TOTAL BOOKINGS',
      value: totalBookings,
      icon: Ticket,
    },
    {
      label: 'ACTIVE BOOKINGS',
      value: activeBookings,
      icon: CalendarCheck,
    },
    {
      label: 'TICKETS ISSUED',
      value: totalTickets,
      icon: Ticket,
    },
    {
      label: 'TOTAL CUSTOMERS',
      value: totalCustomers,
      icon: Users,
    },
  ];

  // Existing screens only. More management screens come in Stage 2.
  const quickActions = [
    {
      label: 'View Reports',
      description: 'Booking and ticket statistics',
      icon: BarChart3,
      route: '/staff/reports',
    },
    {
      label: 'Manage Movies',
      description: 'Browse the movie listings',
      icon: Film,
      route: '/movies',
    },
    {
      label: 'My Account',
      description: 'View and edit your profile',
      icon: UserRound,
      route: '/profile',
    },
    {
      label: 'Settings',
      description: 'Manage account preferences',
      icon: Settings,
      route: '/settings',
    },
  ];

  const recentBookings = staffBookings.slice(0, 4);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>MOVIE MASTERS</Text>
            <Text style={styles.headerSubtitle}>STAFF MANAGEMENT</Text>
          </View>

          <Pressable
            style={styles.profileButton}
            onPress={() => router.push('/profile')}
          >
            {user.avatar ? (
              <Image
                source={{ uri: user.avatar }}
                style={styles.profileImage}
              />
            ) : (
              <UserRound size={21} color={colors.accent} />
            )}
          </Pressable>
        </View>

        {/* Welcome */}
        <View style={styles.welcome}>
          <Text style={styles.welcomeLabel}>WELCOME BACK</Text>
          <Text style={styles.welcomeTitle}>
            {user.name || 'Staff Member'}
          </Text>
          <Text style={styles.welcomeDescription}>
            Here's what's happening at your cinema today.
          </Text>
        </View>

        {/* Statistics */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>OVERVIEW</Text>
          <Text style={styles.sectionSubtitle}>LIVE STATISTICS</Text>
        </View>

        <View style={styles.statsGrid}>
          {statistics.map((item) => {
            const Icon = item.icon;

            return (
              <View key={item.label} style={styles.statCard}>
                <View style={styles.statIcon}>
                  <Icon size={20} color={colors.accent} />
                </View>

                <Text style={styles.statValue}>{item.value}</Text>
                <Text style={styles.statLabel}>{item.label}</Text>
              </View>
            );
          })}
        </View>

        {/* Booking summary */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>BOOKING SUMMARY</Text>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.summaryTop}>
            <View>
              <Text style={styles.summaryLabel}>ACTIVE SEATS BOOKED</Text>
              <Text style={styles.summaryValue}>{activeSeats}</Text>
            </View>

            <View style={styles.summaryIcon}>
              <Ticket size={22} color={colors.accent} />
            </View>
          </View>

          <View style={styles.progressLabels}>
            <Text style={styles.progressText}>
              Active: {activeBookings}
            </Text>
            <Text style={styles.progressText}>
              Cancelled: {cancelledBookings}
            </Text>
          </View>

          <View style={styles.progressBackground}>
            <View
              style={[
                styles.progressFill,
                { width: `${activePercentage}%` },
              ]}
            />
          </View>

          <Text style={styles.summaryFootnote}>
            {activePercentage}% of all bookings are active.
          </Text>
        </View>

        {/* Quick actions */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>QUICK ACCESS</Text>
        </View>

        <View style={styles.actionsGrid}>
          {quickActions.map((item) => {
            const Icon = item.icon;

            return (
              <Pressable
                key={item.label}
                style={styles.actionCard}
                onPress={() => router.push(item.route)}
              >
                <View style={styles.actionIcon}>
                  <Icon size={21} color={colors.accent} />
                </View>

                <View style={styles.actionInfo}>
                  <Text style={styles.actionTitle}>{item.label}</Text>
                  <Text style={styles.actionDescription}>
                    {item.description}
                  </Text>
                </View>

                <ChevronRight size={19} color={colors.textDim} />
              </Pressable>
            );
          })}
        </View>

        {/* Recent bookings */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>RECENT BOOKINGS</Text>
          <Text style={styles.sectionSubtitle}>
            {totalBookings} TOTAL
          </Text>
        </View>

        {recentBookings.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ticket size={28} color={colors.textDim} />
            <Text style={styles.emptyTitle}>No bookings yet</Text>
            <Text style={styles.emptyDescription}>
              Customer bookings will appear here.
            </Text>
          </View>
        ) : (
          recentBookings.map((booking) => {
            const status = getStatus(booking);

            return (
              <View key={booking.id} style={styles.bookingCard}>
                <View style={styles.bookingTop}>
                  <Text style={styles.bookingMovie}>
                    {getMovieTitle(booking.movieId)}
                  </Text>

                  <Text
                    style={[
                      styles.bookingStatus,
                      booking.status === 'CANCELLED' &&
                        styles.cancelledStatus,
                    ]}
                  >
                    {booking.status === 'CANCELLED'
                      ? 'CANCELLED'
                      : status}
                  </Text>
                </View>

                <Text style={styles.bookingDetail}>
                  {formatDate(booking.date)} · {booking.time}
                </Text>

                <Text style={styles.bookingDetail}>
                  Seats: {booking.seats.join(', ')}
                </Text>
              </View>
            );
          })
        )}

        <Text style={styles.footer}>
          MOVIE MASTERS · STAFF PORTAL
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (c) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.bg,
    },
    content: {
      padding: 20,
      paddingBottom: 40,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 30,
    },
    brand: {
      color: c.accent,
      fontSize: 21,
      fontWeight: '900',
      letterSpacing: 2,
    },
    headerSubtitle: {
      color: c.textMuted,
      fontSize: 10,
      letterSpacing: 2,
      marginTop: 5,
    },
    profileButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileImage: {
    width: '100%',
    height: '100%',
    borderRadius: 22,
    },
    welcome: {
      marginBottom: 28,
    },
    welcomeLabel: {
      color: c.accent,
      fontSize: 11,
      fontWeight: 'bold',
      letterSpacing: 2,
    },
    welcomeTitle: {
      color: c.text,
      fontSize: 28,
      fontWeight: '900',
      marginTop: 7,
    },
    welcomeDescription: {
      color: c.textMuted,
      fontSize: 13,
      marginTop: 7,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 13,
      marginTop: 10,
    },
    sectionTitle: {
      color: c.text,
      fontSize: 14,
      fontWeight: '900',
      letterSpacing: 1.5,
    },
    sectionSubtitle: {
      color: c.textDim,
      fontSize: 10,
      fontWeight: 'bold',
      letterSpacing: 1,
    },
    statsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: 10,
      marginBottom: 22,
    },
    statCard: {
      width: '48%',
      minHeight: 125,
      backgroundColor: c.card,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.border,
      padding: 15,
    },
    statIcon: {
      marginBottom: 12,
    },
    statValue: {
      color: c.text,
      fontSize: 27,
      fontWeight: '900',
    },
    statLabel: {
      color: c.textMuted,
      fontSize: 9,
      fontWeight: 'bold',
      letterSpacing: 1,
      marginTop: 5,
    },
    summaryCard: {
      backgroundColor: c.card,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.border,
      padding: 17,
      marginBottom: 22,
    },
    summaryTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    summaryLabel: {
      color: c.textMuted,
      fontSize: 10,
      fontWeight: 'bold',
      letterSpacing: 1,
    },
    summaryValue: {
      color: c.text,
      fontSize: 30,
      fontWeight: '900',
      marginTop: 7,
    },
    summaryIcon: {
      width: 43,
      height: 43,
      borderRadius: 10,
      backgroundColor: c.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    progressLabels: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 20,
      marginBottom: 9,
    },
    progressText: {
      color: c.textMuted,
      fontSize: 11,
    },
    progressBackground: {
      height: 8,
      backgroundColor: c.cardAlt,
      borderRadius: 10,
      overflow: 'hidden',
    },
    progressFill: {
      height: 8,
      backgroundColor: c.accent,
      borderRadius: 10,
    },
    summaryFootnote: {
      color: c.textDim,
      fontSize: 10,
      marginTop: 9,
    },
    actionsGrid: {
      gap: 10,
      marginBottom: 24,
    },
    actionCard: {
      minHeight: 70,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.card,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: 13,
      paddingVertical: 12,
      gap: 12,
    },
    actionIcon: {
      width: 40,
      height: 40,
      borderRadius: 9,
      backgroundColor: c.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionInfo: {
      flex: 1,
    },
    actionTitle: {
      color: c.text,
      fontSize: 13,
      fontWeight: 'bold',
    },
    actionDescription: {
      color: c.textMuted,
      fontSize: 10,
      marginTop: 4,
    },
    emptyCard: {
      backgroundColor: c.card,
      borderRadius: 10,
      padding: 25,
      alignItems: 'center',
      marginBottom: 15,
    },
    emptyTitle: {
      color: c.text,
      fontSize: 14,
      fontWeight: 'bold',
      marginTop: 12,
    },
    emptyDescription: {
      color: c.textMuted,
      fontSize: 11,
      marginTop: 5,
    },
    bookingCard: {
      backgroundColor: c.card,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: c.border,
      padding: 14,
      marginBottom: 9,
    },
    bookingTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    bookingMovie: {
      color: c.text,
      fontSize: 13,
      fontWeight: 'bold',
      flex: 1,
    },
    bookingStatus: {
      color: c.accent,
      fontSize: 9,
      fontWeight: '900',
    },
    cancelledStatus: {
      color: c.textDim,
    },
    bookingDetail: {
      color: c.textMuted,
      fontSize: 11,
      marginTop: 7,
    },
    footer: {
      color: c.textDim,
      textAlign: 'center',
      fontSize: 9,
      letterSpacing: 2,
      marginTop: 25,
    },
  });
