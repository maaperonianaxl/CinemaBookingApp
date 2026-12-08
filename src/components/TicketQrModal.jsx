import { useMemo } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useTheme } from '../context/ThemeContext';
import CustomButton from './CustomButton';

// Shows a ticket as a QR code for staff to scan
export default function TicketQrModal({ ticket, title, onClose }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <Text style={styles.title} numberOfLines={2}>{title}</Text>
          <Text style={styles.seat}>SEAT {ticket.seat}</Text>

          {/* Always black on white so scanners can read it in any theme */}
          <View style={styles.qrBox}>
            <QRCode value={ticket.code} size={200} />
          </View>

          <Text style={styles.code}>{ticket.code}</Text>
          <Text style={[styles.note, ticket.checkedInAt && styles.used]}>
            {ticket.checkedInAt ? 'THIS TICKET HAS BEEN USED' : 'Show this code to the cinema staff.'}
          </Text>

          <CustomButton title="CLOSE" variant="outline" onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (c) =>
  StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 25 },
    card: { backgroundColor: c.card, borderRadius: 12, padding: 22, alignItems: 'center' },
    title: { color: c.text, fontSize: 18, fontWeight: '900', textAlign: 'center' },
    seat: { color: c.accent, fontSize: 22, fontWeight: '900', letterSpacing: 2, marginVertical: 10 },
    qrBox: { backgroundColor: '#FFFFFF', padding: 14, borderRadius: 8 },
    code: { color: c.textDim, fontSize: 13, fontWeight: 'bold', letterSpacing: 2, marginTop: 14 },
    note: { color: c.textMuted, fontSize: 12, marginTop: 6, textAlign: 'center' },
    used: { color: c.accent, fontWeight: 'bold' },
  });