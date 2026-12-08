import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import InputField from '../../components/InputField';
import ScreenHeader from '../../components/ScreenHeader';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { getRoleLog, getStats, listUsers, setUserRole } from '../../services/management';

const ROLES = ['customer', 'staff', 'admin'];

export default function AdminScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [stats, setStats] = useState(null);
  const [log, setLog] = useState([]);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [reloadKey, setReloadKey] = useState(0); // change it to reload everything
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // Overview numbers and the role log
  useEffect(() => {
    let active = true;

    Promise.all([getStats(), getRoleLog()]).then(([statsResult, logResult]) => {
      if (!active) return;

      if (!statsResult.ok || !logResult.ok) {
        setError(statsResult.error || logResult.error);
        return;
      }

      setError('');
      setStats(statsResult.data[0]);
      setLog(logResult.data);
    });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  // Users. Searching waits until the person stops typing.
  useEffect(() => {
    let active = true;

    const timer = setTimeout(async () => {
      const result = await listUsers(search);
      if (!active) return;

      if (result.ok) setUsers(result.data);
      else setError(result.error);

      setLoading(false);
      setRefreshing(false);
    }, search ? 400 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, reloadKey]);

  const onRefresh = () => {
    setRefreshing(true);
    setReloadKey((key) => key + 1);
  };

  const changeRole = (person, role) => {
    if (person.role === role) return;

    Alert.alert('Change role', `Make ${person.name} a ${role}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: async () => {
          const result = await setUserRole(person.user_id, role);
          if (!result.ok) Alert.alert('Error', result.error);
          setReloadKey((key) => key + 1);
        },
      },
    ]);
  };

  const statItems = stats && [
    ['USERS', stats.users],
    ['ACTIVE BOOKINGS', stats.active_bookings],
    ['CANCELLED', stats.cancelled_bookings],
    ['TICKETS SOLD', stats.tickets_sold],
    ['CHECKED IN', stats.tickets_checked_in],
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
      >
        <ScreenHeader title="ADMIN" />

        {loading && <ActivityIndicator color={colors.accent} size="large" style={styles.spinner} />}
        {!!error && <Text style={styles.error}>{error}</Text>}

        {statItems && (
          <>
            <Text style={styles.sectionTitle}>OVERVIEW</Text>
            <View style={styles.statGrid}>
              {statItems.map(([label, value]) => (
                <View key={label} style={styles.statCard}>
                  <Text style={styles.statNumber}>{value}</Text>
                  <Text style={styles.statLabel}>{label}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        <Text style={styles.sectionTitle}>USERS AND ROLES</Text>
        <InputField
          placeholder="Search by name or email"
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
        />
        {!search && users.length === 50 && (
          <Text style={styles.hint}>Showing the newest 50 users. Search to find others.</Text>
        )}
        {!loading && users.length === 0 && <Text style={styles.hint}>No users found.</Text>}

        {users.map((person) => {
          const isMe = person.user_id === user.id;

          return (
            <View key={person.user_id} style={styles.userCard}>
              <Text style={styles.userName}>
                {person.name}
                {isMe ? ' (you)' : ''}
              </Text>
              <Text style={styles.userEmail}>{person.email}</Text>

              <View style={styles.roleRow}>
                {ROLES.map((role) => {
                  const active = person.role === role;

                  return (
                    <Pressable
                      key={role}
                      disabled={isMe}
                      style={[styles.roleChip, active && styles.roleChipActive, isMe && styles.disabled]}
                      onPress={() => changeRole(person, role)}
                    >
                      <Text style={[styles.roleText, active && styles.roleTextActive]}>
                        {role.toUpperCase()}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}

        <Text style={styles.sectionTitle}>ROLE LOG</Text>
        {log.length === 0 && <Text style={styles.hint}>No role changes yet.</Text>}
        {log.map((entry) => (
          <View key={entry.id} style={styles.logRow}>
            <Text style={styles.logText}>
              {entry.admin_name} changed {entry.user_name}: {entry.old_role} to {entry.new_role}
            </Text>
            <Text style={styles.logTime}>{new Date(entry.created_at).toLocaleString()}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (c) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    content: { padding: 22, paddingBottom: 40 },
    spinner: { marginVertical: 35 },
    error: { color: c.accent, textAlign: 'center', marginVertical: 20 },
    hint: { color: c.textMuted, fontSize: 12, textAlign: 'center', marginBottom: 12 },
    sectionTitle: {
      color: c.accent, fontSize: 14, fontWeight: '900',
      letterSpacing: 2, marginTop: 20, marginBottom: 12,
    },
    statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    statCard: {
      width: '48%', backgroundColor: c.card, borderRadius: 8,
      padding: 16, alignItems: 'center',
    },
    statNumber: { color: c.text, fontSize: 26, fontWeight: '900' },
    statLabel: { color: c.textDim, fontSize: 10, fontWeight: 'bold', letterSpacing: 1.5, marginTop: 4 },
    userCard: { backgroundColor: c.card, borderRadius: 8, padding: 14, marginBottom: 10 },
    userName: { color: c.text, fontSize: 15, fontWeight: 'bold' },
    userEmail: { color: c.textMuted, fontSize: 12, marginTop: 2 },
    roleRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
    roleChip: {
      flex: 1, alignItems: 'center', paddingVertical: 9,
      borderWidth: 1, borderColor: c.border, borderRadius: 6,
    },
    roleChipActive: { backgroundColor: c.accent, borderColor: c.accent },
    roleText: { color: c.textMuted, fontSize: 10, fontWeight: 'bold', letterSpacing: 1 },
    roleTextActive: { color: c.onAccent },
    disabled: { opacity: 0.6 },
    logRow: { borderLeftWidth: 3, borderLeftColor: c.accent, paddingLeft: 12, marginBottom: 14 },
    logText: { color: c.text, fontSize: 13 },
    logTime: { color: c.textDim, fontSize: 11, marginTop: 3 },
  });