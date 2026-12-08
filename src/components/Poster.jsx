import { useState } from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Clapperboard } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { getMoviePoster } from '../services/tmdb';

// Movie poster. Shows a "NO POSTER" box when the movie has no image or it fails to load.
export default function Poster({ path, style }) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  const uri = getMoviePoster(path);

  if (!uri || failed) {
    return (
      <View
        style={[
          style,
          { backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center', gap: 8 },
        ]}
      >
        <Clapperboard size={28} color={colors.textDim} />
        <Text style={{ color: colors.textDim, fontSize: 9, fontWeight: '700', letterSpacing: 1 }}>
          NO POSTER
        </Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={style}
      contentFit="cover"
      transition={150}
      onError={() => setFailed(true)}
    />
  );
}