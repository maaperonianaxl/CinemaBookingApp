import { useMemo } from 'react';
import {
  ActivityIndicator, Alert, Image, Linking, Pressable,
  ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import CustomButton from '../../components/CustomButton';
import { useTheme } from '../../context/ThemeContext';
import useMovieDetails from '../hooks/useMovieDetails';
import { getMoviePoster } from '../../services/tmdb';

export default function MovieDetails() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const movieId = Array.isArray(id) ? id[0] : id;
  const { movie, releaseDate, comingSoon, loading, error, retry } = useMovieDetails(movieId);

  if (loading) {
    return (
      <View style={styles.notFound}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.notFoundText}>Loading movie details...</Text>
      </View>
    );
  }

  if (!movie) {
    return (
      <View style={styles.notFound}>
        <Text style={styles.notFoundText}>{error || 'Movie not found.'}</Text>
        <CustomButton title="BACK" onPress={() => router.back()} />
        {error ? <CustomButton title="RETRY" variant="outline" onPress={retry} /> : null}
      </View>
    );
  }

  const poster = getMoviePoster(movie.poster_path);
  const genres = movie.genres?.map((genre) => genre.name) || [];
  const cast = movie.credits?.cast?.slice(0, 8).map((person) => person.name) || [];
  const director =
    movie.credits?.crew?.find((person) => person.job === 'Director')?.name || 'Not available';
  const trailer = movie.videos?.results?.find(
    (video) => video.site === 'YouTube' && video.type === 'Trailer' && video.official
  );

  const openTrailer = async () => {
    if (!trailer?.key) {
      Alert.alert('Trailer', 'No official trailer is available.');
      return;
    }

    try {
      await Linking.openURL(`https://www.youtube.com/watch?v=${trailer.key}`);
    } catch {
      Alert.alert('Trailer', 'Could not open the trailer link.');
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {poster ? (
          <Image source={{ uri: poster }} style={styles.poster} resizeMode="cover" />
        ) : (
          <View style={styles.posterPlaceholder}>
            <Text style={styles.placeholderText}>No Poster Available</Text>
          </View>
        )}

        <View style={styles.body}>
          <Text style={styles.title}>{movie.title}</Text>

          <View style={styles.genreRow}>
            {genres.map((genre) => (
              <View key={genre} style={styles.genreChip}>
                <Text style={styles.genreChipText}>{genre}</Text>
              </View>
            ))}
          </View>

          <View style={styles.infoCard}>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>DURATION</Text>
              <Text style={styles.infoValue}>
                {movie.runtime ? `${movie.runtime} min` : 'N/A'}
              </Text>
            </View>

            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>{comingSoon ? 'RELEASES' : 'RELEASED'}</Text>
              <Text style={styles.infoValue}>{releaseDate || 'TBA'}</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>SYNOPSIS</Text>
          <Text style={styles.paragraph}>{movie.overview || 'No synopsis available.'}</Text>

          <Text style={styles.sectionTitle}>DIRECTOR</Text>
          <Text style={styles.paragraph}>{director}</Text>

          <Text style={styles.sectionTitle}>CAST</Text>
          <View style={styles.castRow}>
            {cast.map((name) => (
              <View key={name} style={styles.castChip}>
                <Text style={styles.castText}>{name}</Text>
              </View>
            ))}
          </View>

          <CustomButton title="WATCH TRAILER" variant="outline" onPress={openTrailer} />
          <CustomButton
            title={comingSoon ? 'COMING SOON' : 'BOOK TICKETS'}
            disabled={comingSoon}
            onPress={() => router.push(`/showtimes/${movieId}`)}
          />
        </View>
      </ScrollView>

      <Pressable
        style={[styles.backButton, { top: insets.top + 10 }]}
        onPress={() => router.back()}
      >
        <ArrowLeft color="#FFFFFF" size={22} />
      </Pressable>
    </View>
  );
}

const makeStyles = (c) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bg },
  content: { paddingBottom: 40 },
  poster: { width: '100%', height: 400 },
  posterPlaceholder: {
    width: '100%', height: 400, backgroundColor: c.card,
    alignItems: 'center', justifyContent: 'center',
  },
  placeholderText: { color: c.textMuted },
  backButton: {
    position: 'absolute', left: 16, width: 40, height: 40,
    borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center', justifyContent: 'center',
  },
  body: { padding: 20 },
  title: { color: c.text, fontSize: 26, fontWeight: '900' },
  genreRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  genreChip: {
    backgroundColor: c.accentSoft, borderRadius: 20,
    paddingVertical: 6, paddingHorizontal: 12,
  },
  genreChipText: { color: c.accent, fontSize: 12, fontWeight: 'bold' },
  infoCard: {
    flexDirection: 'row', backgroundColor: c.card,
    borderRadius: 8, padding: 16, marginTop: 20,
  },
  infoItem: { flex: 1 },
  infoLabel: { color: c.textDim, fontSize: 10, fontWeight: 'bold', letterSpacing: 1.5 },
  infoValue: { color: c.text, fontSize: 15, fontWeight: 'bold', marginTop: 6 },
  sectionTitle: {
    color: c.accent, fontSize: 14, fontWeight: '900',
    letterSpacing: 2, marginTop: 26, marginBottom: 10,
  },
  paragraph: { color: c.textMuted, fontSize: 14, lineHeight: 22 },
  castRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  castChip: {
    backgroundColor: c.card, borderWidth: 1, borderColor: c.border,
    borderRadius: 6, paddingVertical: 8, paddingHorizontal: 12,
  },
  castText: { color: c.text, fontSize: 13 },
  notFound: {
    flex: 1, backgroundColor: c.bg, justifyContent: 'center',
    alignItems: 'center', padding: 30, gap: 15,
  },
  notFoundText: { color: c.text, fontSize: 16, textAlign: 'center' },
});