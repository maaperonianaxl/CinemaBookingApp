import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Check, ChevronDown, Clapperboard, User } from 'lucide-react-native';

import FeaturedMovieCard from '../components/FeaturedMovieCard';
import TMDBMovieCard from '../components/TMDBMovieCard';
import { fetchMovieCategories, hasTMDBAccessToken } from '../services/tmdb';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const GENRES = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy',
  80: 'Crime', 99: 'Documentary', 18: 'Drama', 10751: 'Family',
  14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music',
  9648: 'Mystery', 10749: 'Romance', 878: 'Science Fiction',
  53: 'Thriller', 10752: 'War', 37: 'Western',
};

const GENRE_IDS = Object.fromEntries(
  Object.entries(GENRES).map(([id, name]) => [name, Number(id)])
);

const GENRE_NAMES = ['All', ...Object.values(GENRES).sort()];

const normalize = (value) => String(value || '').trim().toLowerCase();

// Today's date in the Philippines, as 'YYYY-MM-DD'
const todayPH = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

const daysAgo = (date, days) => {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() - days);
  return result.toISOString().slice(0, 10);
};

const matchesGenre = (movie, genre) =>
  genre === 'All' || movie.genre_ids?.includes(GENRE_IDS[genre]);

const matchesSearch = (movie, search) => {
  if (!search) return true;

  const genreNames = (movie.genre_ids || []).map((id) => GENRES[id]);

  return [movie.title, movie.overview, ...genreNames].some((value) =>
    normalize(value).includes(search)
  );
};

export default function Movies() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [search, setSearch] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [genreModalVisible, setGenreModalVisible] = useState(false);
  const [today, setToday] = useState(todayPH());
  const [categories, setCategories] = useState({
    popular: [], nowPlaying: [], upcoming: [], topRated: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Load movies now and again whenever the app comes back to the foreground.
  // A newer request makes older ones ignore their result.
  useEffect(() => {
    let latest = 0;

    const loadMovies = async () => {
      const request = ++latest;
      setLoading(true);
      setError(null);

      try {
        const data = await fetchMovieCategories();
        if (request === latest) setCategories(data);
      } catch (err) {
        console.error('Failed to fetch TMDB movies:', err);
        if (request === latest) setError('Unable to load movies. Please try again later.');
      } finally {
        if (request === latest) setLoading(false);
      }
    };

    loadMovies();

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setToday(todayPH());
        loadMovies();
      }
    });

    return () => {
      latest++;
      subscription.remove();
    };
  }, []);

  // Pull down to reload. Skips the cache and keeps the current lists if it fails.
  const onRefresh = async () => {
    setRefreshing(true);

    try {
      setCategories(await fetchMovieCategories({ force: true }));
      setToday(todayPH());
      setError(null);
    } catch (err) {
      console.error('Failed to refresh TMDB movies:', err);
      Alert.alert('Error', 'Unable to reload movies. Please try again.');
    } finally {
      setRefreshing(false);
    }
  };

  // Typing a genre name in the search box acts like picking that genre
  const normalizedSearch = normalize(search);
  const searchGenre = GENRE_NAMES.find(
    (genre) => genre !== 'All' && genre.toLowerCase() === normalizedSearch
  );
  const activeGenre = searchGenre || selectedGenre;
  const cutoffDate = daysAgo(today, 30);

  const lists = useMemo(() => {
    // Movies without a poster are left out so the lists never show empty cards
    const show = (list) =>
      list.filter(
        (movie) =>
          movie.poster_path &&
          matchesGenre(movie, activeGenre) &&
          matchesSearch(movie, normalizedSearch)
      );
    const released = (list) =>
      list.filter((movie) => movie.release_date && movie.release_date <= today);

    return {
      nowPlaying: show(
        categories.nowPlaying.filter(
          (movie) => movie.ph_release_date >= cutoffDate && movie.ph_release_date <= today
        )
      ),
      upcoming: show(categories.upcoming.filter((movie) => movie.ph_release_date > today)),
      popular: show(released(categories.popular)),
      topRated: show(released(categories.topRated)),
    };
  }, [categories, activeGenre, normalizedSearch, today, cutoffDate]);

  const openMovie = (movie) => router.push(`/movie/tmdb-${movie.id}`);

  // Shows the loading spinner, the error, or the content
  const renderContent = (list, content) => {
    if (loading) return <ActivityIndicator color={colors.accent} size="large" style={styles.spinner} />;
    if (error) return <Text style={styles.emptyText}>{error}</Text>;
    if (!list.length) return <Text style={styles.emptyText}>No movies found.</Text>;
    return content;
  };

  const renderRow = (title, list) => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>

      {renderContent(
        list,
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.movieRow}
        >
          {list.map((movie) => (
            <TMDBMovieCard key={movie.id} movie={movie} onPress={() => openMovie(movie)} />
          ))}
        </ScrollView>
      )}
    </View>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.accent}
          colors={[colors.accent]}
        />
      }
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.logo}>CINEMA</Text>
          <Text style={styles.headerSubtitle}>YOUR MOVIE DESTINATION</Text>
        </View>

        <Pressable style={styles.profileButton} onPress={() => router.push('/profile')}>
          {user?.avatar ? (
            <Image source={{ uri: user.avatar }} style={styles.profileImage} />
          ) : (
            <User size={20} color={colors.accent} />
          )}
        </Pressable>
      </View>

      <View style={styles.welcome}>
        <Text style={styles.welcomeTitle}>
          {user?.name
            ? `WELCOME BACK, ${user.name.split(' ')[0].toUpperCase()}!`
            : 'FIND YOUR NEXT MOVIE'}
        </Text>
        <Text style={styles.welcomeSubtitle}>
          Discover movies and plan your next cinema experience.
        </Text>
      </View>

      <TextInput
        style={styles.searchInput}
        placeholder="Search movies or genres..."
        placeholderTextColor={colors.textDim}
        value={search}
        onChangeText={setSearch}
      />

      <View style={styles.genreContainer}>
        <Text style={styles.filterLabel}>BROWSE BY GENRE</Text>

        <Pressable style={styles.genreDropdown} onPress={() => setGenreModalVisible(true)}>
          <Text style={styles.genreDropdownText}>{activeGenre}</Text>
          <ChevronDown size={20} color={colors.accent} />
        </Pressable>
      </View>

      <Modal
        visible={genreModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setGenreModalVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setGenreModalVisible(false)}>
          <Pressable style={styles.dropdownModal} onPress={() => {}}>
            <Text style={styles.modalTitle}>SELECT GENRE</Text>

            <ScrollView style={styles.genreList}>
              {GENRE_NAMES.map((genre) => {
                const selected = selectedGenre === genre;

                return (
                  <Pressable
                    key={genre}
                    style={styles.genreOption}
                    onPress={() => {
                      setSelectedGenre(genre);
                      setSearch('');
                      setGenreModalVisible(false);
                    }}
                  >
                    <Text style={[styles.genreOptionText, selected && styles.selectedGenreText]}>
                      {genre}
                    </Text>
                    {selected && <Check size={18} color={colors.accent} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <View style={styles.featuredSection}>
        <View style={styles.featuredHeadingRow}>
          <Clapperboard size={21} color={colors.accent} />
          <Text style={styles.featuredTitle}>NOW SHOWING</Text>
        </View>
        <Text style={styles.featuredSubtitle}>CURRENTLY PLAYING IN CINEMAS</Text>

        {renderContent(
          lists.nowPlaying,
          <View style={styles.featuredGrid}>
            {lists.nowPlaying.map((movie) => (
              <FeaturedMovieCard
                key={movie.id}
                movie={movie}
                width={(width - 40 - 12) / 2}
                onPress={() => openMovie(movie)}
              />
            ))}
          </View>
        )}
      </View>

      <View style={styles.divider} />

      {renderRow('UPCOMING MOVIES', lists.upcoming)}
      {renderRow('POPULAR MOVIES', lists.popular)}
      {renderRow('TOP RATED MOVIES', lists.topRated)}
    </ScrollView>
  );
}

const makeStyles = (c) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    content: { padding: 20, paddingBottom: 45 },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 35,
      marginBottom: 25,
    },
    logo: { fontSize: 29, fontWeight: '900', color: c.accent, letterSpacing: 3 },
    headerSubtitle: { color: c.textMuted, fontSize: 9, letterSpacing: 2, marginTop: 4 },
    profileButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.accent,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    profileImage: { width: '100%', height: '100%' },
    welcome: { marginBottom: 20 },
    welcomeTitle: {
      color: c.text,
      fontSize: 20,
      fontWeight: '900',
      letterSpacing: 0.5,
      marginBottom: 7,
    },
    welcomeSubtitle: { color: c.textMuted, fontSize: 13, lineHeight: 20 },
    searchInput: {
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 8,
      padding: 15,
      color: c.text,
      fontSize: 14,
      marginBottom: 22,
    },

    // Genre dropdown
    genreContainer: { marginBottom: 12 },
    filterLabel: {
      color: c.textMuted,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 1.5,
      marginBottom: 9,
    },
    genreDropdown: {
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.borderStrong,
      borderRadius: 8,
      paddingHorizontal: 15,
      paddingVertical: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    genreDropdownText: { color: c.text, fontSize: 14, fontWeight: '600' },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.65)',
      justifyContent: 'center',
      padding: 25,
    },
    dropdownModal: {
      backgroundColor: c.card,
      borderRadius: 12,
      padding: 18,
      maxHeight: '75%',
      borderWidth: 1,
      borderColor: c.border,
    },
    modalTitle: {
      color: c.accent,
      fontSize: 16,
      fontWeight: '900',
      letterSpacing: 2,
      marginBottom: 12,
    },
    genreList: { maxHeight: 400 },
    genreOption: {
      minHeight: 48,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 8,
    },
    genreOptionText: { color: c.text, fontSize: 14 },
    selectedGenreText: { color: c.accent, fontWeight: 'bold' },

    // Now Showing
    featuredSection: { marginTop: 25 },
    featuredHeadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    featuredTitle: { color: c.accent, fontSize: 19, fontWeight: '900', letterSpacing: 1.5 },
    featuredSubtitle: {
      color: c.textDim,
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 1.5,
      marginTop: 5,
      marginBottom: 14,
    },
    featuredGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 13,
    },

    // Horizontal rows
    divider: { height: 1, backgroundColor: c.border, marginTop: 32, marginBottom: 18 },
    section: { marginTop: 28 },
    sectionTitle: {
      color: c.accent,
      fontSize: 18,
      fontWeight: '900',
      letterSpacing: 1.5,
      marginBottom: 8,
    },
    movieRow: { paddingTop: 8, paddingBottom: 5 },
    spinner: { marginVertical: 35 },
    emptyText: { color: c.textMuted, textAlign: 'center', padding: 20 },
  });