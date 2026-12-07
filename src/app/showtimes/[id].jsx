import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import CustomButton from '../../components/CustomButton';
import { useTheme } from '../../context/ThemeContext';
import { showtimes } from '../../data/showtimes';
import useMovieDetails from '../hooks/useMovieDetails';
import { getMoviePoster } from '../../services/tmdb';
import { getShowDates } from '../utils/dates';
import { getPhilippineDateTime, hasShowtimePassed } from '../utils/showtime';

export default function Showtimes() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const movieId = Array.isArray(id) ? id[0] : id;
  const { movie, loading, error } = useMovieDetails(movieId);

  const [currentPH, setCurrentPH] = useState(getPhilippineDateTime);
  const dates = useMemo(() => getShowDates(7), []);
  const [selectedDate, setSelectedDate] = useState(dates[0].value);
  const [selectedTime, setSelectedTime] = useState('');

  // Keep the Philippine clock updated so past showtimes disappear.
  useEffect(() => {
    const updateClock = () => setCurrentPH(getPhilippineDateTime());
    const interval = setInterval(updateClock, 30000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') updateClock();
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, []);

  // Only show future showtimes.
  const availableShowtimes = useMemo(
    () => showtimes.filter((slot) => !hasShowtimePassed(selectedDate, slot, currentPH)),
    [selectedDate, currentPH]
  );

  // A selected time that has since passed counts as not selected.
  const time = availableShowtimes.includes(selectedTime) ? selectedTime : '';

  const chooseSeats = () => {
    if (!time) return;

    const latest = getPhilippineDateTime();

    if (hasShowtimePassed(selectedDate, time, latest)) {
      setCurrentPH(latest);
      Alert.alert(
        'Showtime Unavailable',
        'This showtime has already started or passed. Please choose another showtime.'
      );
      return;
    }

    router.navigate({
      pathname: '/seats/[id]',
      params: { id: movieId, date: selectedDate, time },
    });
  };

  if (loading) {
    return (
      <View style={styles.notFound}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.notFoundText}>Loading showtimes...</Text>
      </View>
    );
  }

  if (!movie) {
    return (
      <View style={styles.notFound}>
        <Text style={styles.notFoundText}>{error || 'Movie not found.'}</Text>
        <CustomButton title="BACK" onPress={() => router.back()} />
      </View>
    );
  }

  const poster = getMoviePoster(movie.poster_path);
  const genre = movie.genres?.map((g) => g.name).join(', ') || 'N/A';
  const duration = movie.runtime ? `${movie.runtime} min` : 'N/A';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()} style={styles.back}>
        <ArrowLeft color={colors.accent} size={25} />
      </Pressable>

      <Text style={styles.heading}>SELECT SHOWTIME</Text>
      <Text style={styles.subtitle}>Choose your date and time, then pick your seats.</Text>

      <View style={styles.movieCard}>
        {poster ? (
          <Image source={{ uri: poster }} style={styles.poster} resizeMode="cover" />
        ) : (
          <View style={styles.posterPlaceholder}>
            <Text style={styles.details}>No poster available</Text>
          </View>
        )}

        <Text style={styles.movieLabel}>NOW BOOKING</Text>
        <Text style={styles.movieTitle}>{movie.title}</Text>
        <Text style={styles.details}>{genre}</Text>
        <Text style={styles.details}>Duration: {duration}</Text>
      </View>

      <Text style={styles.sectionTitle}>SELECT DATE</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dateContainer}
      >
        {dates.map((date) => {
          const active = selectedDate === date.value;

          return (
            <Pressable
              key={date.value}
              style={[styles.dateButton, active && styles.selectedButton]}
              onPress={() => {
                setSelectedDate(date.value);
                setSelectedTime('');
              }}
            >
              <Text style={[styles.buttonText, active && styles.selectedText]}>{date.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={styles.sectionTitle}>AVAILABLE SHOWTIMES</Text>

      {availableShowtimes.length > 0 ? (
        <View style={styles.timeContainer}>
          {availableShowtimes.map((item) => (
            <Pressable
              key={item}
              style={[styles.timeButton, time === item && styles.selectedButton]}
              onPress={() => setSelectedTime(item)}
            >
              <Text style={[styles.buttonText, time === item && styles.selectedText]}>{item}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text style={styles.noShowtimes}>
          No remaining showtimes for this date. Please select another date.
        </Text>
      )}

      <CustomButton title="CHOOSE SEATS" onPress={chooseSeats} disabled={!time} />
    </ScrollView>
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
      paddingTop: 55,
      paddingBottom: 40,
    },
    back: {
      marginBottom: 20,
      alignSelf: 'flex-start',
    },
    heading: {
      color: c.text,
      fontSize: 26,
      fontWeight: '900',
      letterSpacing: 2,
    },
    subtitle: {
      color: c.textMuted,
      marginTop: 8,
      marginBottom: 25,
    },
    movieCard: {
      backgroundColor: c.card,
      borderLeftWidth: 4,
      borderLeftColor: c.accent,
      padding: 18,
      borderRadius: 5,
    },
    poster: {
      width: '100%',
      height: 200,
      borderRadius: 6,
      marginBottom: 14,
    },
    posterPlaceholder: {
      width: '100%',
      height: 200,
      backgroundColor: c.border,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 14,
    },
    movieLabel: {
      color: c.accent,
      fontWeight: 'bold',
      fontSize: 11,
      marginBottom: 10,
      letterSpacing: 1,
    },
    movieTitle: {
      color: c.text,
      fontSize: 21,
      fontWeight: 'bold',
      marginBottom: 10,
    },
    details: {
      color: c.textMuted,
      fontSize: 13,
      marginTop: 4,
    },
    sectionTitle: {
      color: c.accent,
      fontSize: 16,
      fontWeight: '900',
      letterSpacing: 1,
      marginTop: 30,
      marginBottom: 15,
    },
    dateContainer: {
      gap: 10,
    },
    dateButton: {
      paddingVertical: 14,
      paddingHorizontal: 16,
      alignItems: 'center',
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.borderStrong,
      borderRadius: 5,
    },
    timeContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
    },
    timeButton: {
      paddingVertical: 14,
      paddingHorizontal: 18,
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.borderStrong,
      borderRadius: 5,
    },
    selectedButton: {
      backgroundColor: c.accent,
      borderColor: c.accent,
    },
    buttonText: {
      color: c.text,
      fontWeight: 'bold',
    },
    selectedText: {
      color: c.onAccent,
    },
    noShowtimes: {
      color: c.textMuted,
      fontSize: 13,
      lineHeight: 21,
      marginBottom: 15,
    },
    notFound: {
      flex: 1,
      backgroundColor: c.bg,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 30,
      gap: 15,
    },
    notFoundText: {
      color: c.text,
      fontSize: 18,
      textAlign: 'center',
    },
  });