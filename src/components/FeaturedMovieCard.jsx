import { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Clapperboard, Star } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { getMoviePoster } from '../services/tmdb';

export default function FeaturedMovieCard({ movie, width, onPress }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const poster = getMoviePoster(movie.poster_path);

  return (
    <Pressable style={[styles.card, { width }]} onPress={onPress}>
      <View style={styles.posterWrap}>
        {poster ? (
          <Image source={{ uri: poster }} style={styles.poster} resizeMode="cover" />
        ) : (
          <View style={styles.posterFallback}>
            <Clapperboard size={32} color={colors.textDim} />
            <Text style={styles.fallbackText}>NO POSTER</Text>
          </View>
        )}

        <View style={styles.badge}>
          <View style={styles.liveDot} />
          <Text style={styles.badgeText}>NOW SHOWING</Text>
        </View>
      </View>

      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={2}>
          {movie.title}
        </Text>

        <View style={styles.meta}>
          <Text style={styles.date} numberOfLines={1}>
            {movie.ph_release_date || 'Release date unavailable'}
          </Text>

          <View style={styles.rating}>
            <Star size={12} color="#FBBF24" fill="#FBBF24" />
            <Text style={styles.ratingText}>
              {Number(movie.vote_average || 0).toFixed(1)}
            </Text>
          </View>
        </View>

        <Text style={styles.overview} numberOfLines={2}>
          {movie.overview || 'Discover this movie in cinemas.'}
        </Text>

        <View style={styles.label}>
          <Text style={styles.labelText}>VIEW MOVIE</Text>
        </View>
      </View>
    </Pressable>
  );
}

const makeStyles = (c) =>
  StyleSheet.create({
    card: {
      backgroundColor: c.bg,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: c.border,
      overflow: 'hidden',
    },
    posterWrap: {
      width: '100%',
      aspectRatio: 2 / 2.7,
      backgroundColor: c.card,
    },
    poster: { width: '100%', height: '100%' },
    posterFallback: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    fallbackText: {
      color: c.textDim,
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 1,
    },
    badge: {
      position: 'absolute',
      top: 8,
      left: 7,
      backgroundColor: 'rgba(0,0,0,0.82)',
      borderRadius: 4,
      paddingHorizontal: 6,
      paddingVertical: 5,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    liveDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: '#22C55E',
    },
    badgeText: {
      color: '#FFFFFF',
      fontSize: 7,
      fontWeight: '900',
      letterSpacing: 0.5,
    },
    info: { padding: 9 },
    title: {
      color: c.text,
      fontSize: 12,
      fontWeight: '900',
      minHeight: 34,
      lineHeight: 16,
    },
    meta: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 6,
      gap: 4,
    },
    date: { color: c.textDim, fontSize: 8, flex: 1 },
    rating: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    ratingText: { color: c.textMuted, fontSize: 9, fontWeight: '700' },
    overview: {
      color: c.textMuted,
      fontSize: 9,
      lineHeight: 13,
      marginTop: 7,
      minHeight: 26,
    },
    label: {
      marginTop: 9,
      backgroundColor: c.accent,
      borderRadius: 5,
      paddingVertical: 7,
      alignItems: 'center',
    },
    labelText: {
      color: c.onAccent,
      fontSize: 9,
      fontWeight: '900',
      letterSpacing: 1,
    },
  });