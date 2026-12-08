import { useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useTheme } from '../context/ThemeContext';
import CustomButton from './CustomButton';

// Camera preview that reads one QR code and returns its text through onScan
export default function TicketScanner({ onScan, onClose }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [permission, requestPermission] = useCameraPermissions();
  const handled = useRef(false);

  // Still checking the camera permission
  if (!permission) return null;

  const handleScan = ({ data }) => {
    // The camera reports the same code many times, only use the first one
    if (handled.current) return;
    handled.current = true;
    onScan(data);
  };

  return (
    <View>
      {permission.granted ? (
        <View style={styles.camera}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={handleScan}
          />
          <View style={styles.frame} pointerEvents="none" />
        </View>
      ) : (
        <View style={styles.message}>
          <Text style={styles.messageText}>Camera permission is needed to scan tickets.</Text>
          <CustomButton title="ALLOW CAMERA" onPress={requestPermission} />
        </View>
      )}

      <CustomButton title="CANCEL" variant="outline" onPress={onClose} />
    </View>
  );
}

const makeStyles = (c) =>
  StyleSheet.create({
    camera: {
      height: 300,
      borderRadius: 8,
      overflow: 'hidden',
      backgroundColor: '#000000',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 20,
    },
    frame: {
      width: 190,
      height: 190,
      borderWidth: 3,
      borderColor: c.accent,
      borderRadius: 12,
    },
    message: { backgroundColor: c.card, borderRadius: 8, padding: 18, marginTop: 20 },
    messageText: { color: c.textMuted, textAlign: 'center' },
  });