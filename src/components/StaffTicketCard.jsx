import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import useMovieDetails from '../app/hooks/useMovieDetails';
import { formatDate } from '../app/utils/dates';
import { getPhilippineDateTime } from '../app/utils/showtime';
import CustomButton from './CustomButton';

const GREEN = '#22C55E';

// A ticket found by staff, with its status and a CHECK IN button
export default function StaffTicketCard({ ticket, onCheckIn, checkingIn }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { movie } = useMovieDetails(ticket.movie_id);

  const used = !!ticket.checked_in_at;
  const isToday = ticket.show_date === getPhilippineDateTime().date;

  let status = { text: 'VALID FOR TODAY', color: GREEN };
  if (used) status = { text: 'ALREADY CHECKED IN', color: colors.accent };
  else if (!isToday) status = { text: 'NOT FOR TODAY', color: colors.accent };

  return (
    <View style={styles.card}>
      <Text style={[styles.status, { color: status.color }]}>{status.text}</Text>

      <Text style={styles.movie}>{movie?.title || ticket.movie_id}</Text>
      <Text style={styles.seat}>SEAT {ticket.seat}</Text>

      <Text style={styles.detail}>
        {formatDate(ticket.show_date)} at {ticket.show_time}
      </Text>
      <Text style={styles.detail}>Booked by {ticket.holder_name}</Text>
      <Text style={styles.code}>{ticket.code}</Text>

      <CustomButton
        title="CHECK IN"
        onPress={onCheckIn}
        loading={checkingIn}
        disabled={used || !isToday}
      />
    </View>
  );
}

const makeStyles = (c) =>
  StyleSheet.create({
    card: {
      backgroundColor: c.card,
      borderLeftWidth: 4,
      borderLeftColor: c.accent,
      borderRadius: 8,
      padding: 18,
      marginTop: 25,
    },
    status: { fontSize: 12, fontWeight: '900', letterSpacing: 2, marginBottom: 12 },
    movie: { color: c.text, fontSize: 20, fontWeight: '900' },
    seat: { color: c.accent, fontSize: 26, fontWeight: '900', letterSpacing: 2, marginVertical: 10 },
    detail: { color: c.textMuted, fontSize: 14, marginTop: 4 },
    code: { color: c.textDim, fontSize: 12, fontWeight: 'bold', letterSpacing: 1, marginTop: 10 },
  });