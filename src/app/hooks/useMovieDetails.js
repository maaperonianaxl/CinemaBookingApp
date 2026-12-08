import { useEffect, useState } from 'react';
import { getPhilippineDateTime } from '../utils/showtime';
import { fetchMovieDetails } from '../../services/tmdb';

// Loads one movie from TMDB. `movieId` is the route id, for example 'tmdb-550'.
// `comingSoon` is true until the movie's Philippine release date.
export default function useMovieDetails(movieId) {
  const tmdbId = movieId?.startsWith('tmdb-') ? movieId.slice(5) : null;

  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setMovie(null);

    if (!tmdbId) {
      setError('Invalid TMDB movie ID.');
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError('');

    fetchMovieDetails(tmdbId)
      .then((data) => {
        if (active) setMovie(data);
      })
      .catch((err) => {
        console.error('Movie details error:', err);
        if (active) setError('Unable to load movie details. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tmdbId, attempt]);

  const retry = () => setAttempt((count) => count + 1);

  const releaseDate = movie?.ph_release_date || movie?.release_date || null;
  const comingSoon = !!releaseDate && releaseDate > getPhilippineDateTime().date;

  return { movie, releaseDate, comingSoon, loading, error, retry };
}