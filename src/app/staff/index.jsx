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
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
      >
        <ScreenHeader title="TICKET CHECK" />

        {scanning ? (
          <TicketScanner onScan={handleScan} onClose={() => setScanning(false)} />
        ) : (
          <>
            <InputField
              label="Ticket code"
              placeholder="Example: MM1A2B3A5"
              value={code}
              onChangeText={setCode}
              autoCapitalize="characters"
              autoCorrect={false}
            />
            <CustomButton title="FIND TICKET" onPress={() => search(code)} loading={searching} />
            <CustomButton title="SCAN QR CODE" variant="outline" onPress={() => setScanning(true)} />
          </>
        )}

        {notFound && <Text style={styles.empty}>No ticket found with this code.</Text>}

        {ticket && <StaffTicketCard ticket={ticket} onCheckIn={checkIn} checkingIn={checkingIn} />}

        <Text style={styles.sectionTitle}>TODAY'S SHOWTIMES</Text>

        {today === null && <ActivityIndicator color={colors.accent} style={styles.spinner} />}
        {today?.length === 0 && <Text style={styles.empty}>No tickets sold for today yet.</Text>}
        {today?.map((item) => (
          <ShowtimeRow key={`${item.movie_id}-${item.show_time}`} item={item} capacity={CAPACITY} />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (c) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    content: { padding: 22, paddingBottom: 40 },
    empty: { color: c.textMuted, textAlign: 'center', marginTop: 20 },
    spinner: { marginTop: 20 },
    sectionTitle: {
      color: c.accent, fontSize: 14, fontWeight: '900',
      letterSpacing: 2, marginTop: 35, marginBottom: 12,
    },
  });