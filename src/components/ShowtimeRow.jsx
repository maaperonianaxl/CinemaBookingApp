import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import useMovieDetails from '../app/hooks/useMovieDetails';

// One showtime for staff: movie, time and how full it is
export default function ShowtimeRow({ item, capacity }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { movie } = useMovieDetails(item.movie_id);

  const percent = Math.min(100, Math.round((item.seats_sold / capacity) * 100));

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Text style={styles.time}>{item.show_time}</Text>
        <Text style={styles.title} numberOfLines={1}>
          {movie?.title || item.movie_id}
        </Text>
      </View>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${percent}%` }]} />
      </View>

      <Text style={styles.meta}>
        {item.seats_sold} / {capacity} seats sold, {item.checked_in} checked in
      </Text>
    </View>
  );
}

const makeStyles = (c) =>
  StyleSheet.create({
    card: { backgroundColor: c.card, borderRadius: 8, padding: 14, marginBottom: 10 },
    top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    time: { color: c.accent, fontSize: 13, fontWeight: '900', letterSpacing: 1 },
    title: { color: c.text, fontSize: 15, fontWeight: 'bold', flex: 1 },
    track: { height: 8, backgroundColor: c.cardAlt, borderRadius: 4, overflow: 'hidden', marginTop: 12 },
    fill: { height: '100%', backgroundColor: c.accent },
    meta: { color: c.textMuted, fontSize: 12, marginTop: 8 },
  });