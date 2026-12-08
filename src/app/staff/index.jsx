import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CustomButton from '../../components/CustomButton';
import InputField from '../../components/InputField';
import ScreenHeader from '../../components/ScreenHeader';
import ShowtimeRow from '../../components/ShowtimeRow';
import StaffTicketCard from '../../components/StaffTicketCard';
import TicketScanner from '../../components/TicketScanner';
import { useTheme } from '../../context/ThemeContext';
import { seatRows, seatsPerRow } from '../../data/showtimes';
import { checkInTicket, findTicket, getTodayShowtimes } from '../../services/management';
import { timeToMinutes } from '../utils/showtime';

const CAPACITY = seatRows.length * seatsPerRow;

export default function StaffScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [code, setCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [searching, setSearching] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);
  const [ticket, setTicket] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [today, setToday] = useState(null); // null while loading
  const [refreshing, setRefreshing] = useState(false);

  const loadToday = async () => {
    const result = await getTodayShowtimes();

    if (!result.ok) {
      Alert.alert('Error', result.error);
      setToday([]);
      return;
    }

    setToday([...result.data].sort((a, b) => timeToMinutes(a.show_time) - timeToMinutes(b.show_time)));
  };

  useEffect(() => {
    loadToday();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadToday();
    setRefreshing(false);
  };

  const search = async (value) => {
    if (value.trim() === '') {
      Alert.alert('Error', 'Please enter a ticket code.');
      return;
    }

    setSearching(true);
    const result = await findTicket(value);
    setSearching(false);

    if (!result.ok) {
      Alert.alert('Error', result.error);
      return;
    }

    setTicket(result.data[0] ?? null);
    setNotFound(result.data.length === 0);
  };

  const handleScan = (data) => {
    setScanning(false);
    setCode(data);
    search(data);
  };

  const checkIn = async () => {
    setCheckingIn(true);
    const result = await checkInTicket(ticket.id);
    setCheckingIn(false);

    if (!result.ok) {
      Alert.alert('Error', result.error);
      return;
    }

    setTicket({ ...ticket, checked_in_at: new Date().toISOString() });
    Alert.alert('Checked in', `Seat ${ticket.seat} is checked in.`);
    loadToday();
  };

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
