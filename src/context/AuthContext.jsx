import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// ---- database rows -> app objects ----
const toUser = (r, isStaff) => ({ id: r.id, name: r.name, email: r.email, avatar: r.avatar, memberSince: r.member_since, isStaff });
const toBooking = (r) => ({ id: r.id, userId: r.user_id, movieId: r.movie_id, date: r.show_date, time: r.show_time, seats: r.seats, status: r.status });
const toTicket = (r) => ({
  id: r.id,
  userId: r.user_id,
  bookingId: r.booking_id,
  movieId: r.movie_id,
  date: r.show_date,
  time: r.show_time,
  seat: r.seat,
  code: r.code,
});

// ---- readable error messages ----
const friendly = (error) => {
  const message = error?.message ?? '';
  if (message.includes('Invalid login credentials')) return 'Incorrect email or password.';
  if (message.includes('already registered')) return 'An account with this email already exists.';
  if (message.includes('SEAT_TAKEN')) return 'One of those seats was just taken. Please choose other seats.';
  if (message.includes('BOOKING_NOT_FOUND')) return 'This booking can no longer be cancelled.';
  if (message.includes('Network request failed')) return 'No internet connection. Please try again.';
  return message || 'Something went wrong. Please try again.';
};

export function AuthProvider({ children }) {
  const [loading, setLoading] = useState(true); // true while the saved session is restored
  const [user, setUser] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [pendingUser, setPendingUser] = useState(null); // signup waiting for the OTP step

  const clearData = () => {
    setUser(null);
    setBookings([]);
    setTickets([]);
  };

  // RLS returns personal records for customers and all records for staff.
  const loadUserData = async (authId) => {
    const [profile, b, t, staff] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', authId).single(),
      supabase.from('bookings').select('*').order('created_at', { ascending: false }),
      supabase.from('tickets').select('*').order('created_at', { ascending: false }),
      supabase.rpc('is_staff'),
    ]);
    if (profile.error) throw profile.error;
    if (b.error) throw b.error;
    if (t.error) throw t.error;
    if (staff.error) throw staff.error;

    setBookings(b.data.map(toBooking));
    setTickets(t.data.map(toTicket));

    const appUser = toUser(profile.data, staff.data);
    setUser(appUser);

    return appUser;
  };

  // Restore the saved session when the app starts
  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session) await loadUserData(data.session.user.id);
      } catch (e) {
        await supabase.auth.signOut().catch(() => {});
        clearData();
      }
      if (active) setLoading(false);
    })();

    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') clearData();
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // ---------- Authentication ----------
  const login = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { ok: false, error: friendly(error) };
      try {
      const loggedInUser = await loadUserData(data.user.id);

      return {
        ok: true,
        isStaff: loggedInUser.isStaff,
      };
    } catch (e) {
      await supabase.auth.signOut().catch(() => {});
      return { ok: false, error: friendly(e) };
    }
  };

  const logout = async () => {
    await supabase.auth.signOut().catch(() => {});
    clearData();
  };

  // Step 1: keep the form data until the OTP step is done
  const startSignup = ({ name, email, password }) => {
    setPendingUser({ name: name.trim(), email: email.trim(), password });
  };

  // Step 2: create the account (a database trigger creates the profile)
  const completeSignup = async () => {
    if (!pendingUser) return { ok: false, error: 'Please sign up again.' };

    const { data, error } = await supabase.auth.signUp({
      email: pendingUser.email,
      password: pendingUser.password,
      options: { data: { name: pendingUser.name } },
    });
    if (error) return { ok: false, error: friendly(error) };
    if (!data.session) {
      return { ok: false, error: 'Email confirmation is still ON in Supabase. Turn it off (see README) and try again.' };
    }

    try {
      await loadUserData(data.user.id);
      setPendingUser(null);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: friendly(e) };
    }
  };

  // ---------- Profile ----------
  // changes: { name } and/or { avatar }
    const updateProfile = async (changes) => {
    const { data, error } = await supabase
      .from('profiles')
      .update(changes)
      .eq('id', user.id)
      .select()
      .single();

    if (error) return { ok: false, error: friendly(error) };

    setUser(toUser(data, user.isStaff));
    return { ok: true };
  };

  const changePassword = async (currentPassword, newPassword) => {
    // Check the current password first
    const check = await supabase.auth.signInWithPassword({ email: user.email, password: currentPassword });
    if (check.error) return { ok: false, error: 'Your current password is incorrect.' };

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, error: friendly(error) };
    return { ok: true };
  };

  // Reload everything (pull to refresh) - useful when another device made changes
  const refresh = async () => {
    try {
      await loadUserData(user.id);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: friendly(e) };
    }
  };

  // ---------- Seats and bookings ----------
  const getTakenSeats = async (movieId, date, time) => {
    const { data, error } = await supabase.rpc('taken_seats', { p_movie: movieId, p_date: date, p_time: time });
    if (error) return { ok: false, error: friendly(error) };
    return { ok: true, seats: data.map((row) => row.seat) };
  };

  const bookSeats = async ({ movieId, date, time, seats }) => {
    const { error } = await supabase.rpc('book_seats', { p_movie: movieId, p_date: date, p_time: time, p_seats: seats });
    if (error) return { ok: false, error: friendly(error), seatTaken: (error.message ?? '').includes('SEAT_TAKEN') };
    await refresh();
    return { ok: true };
  };

  const cancelBooking = async (bookingId) => {
    const { error } = await supabase.rpc('cancel_booking', { p_booking: bookingId });
    if (error) return { ok: false, error: friendly(error) };
    await refresh();
    return { ok: true };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        myBookings: bookings.filter((booking) => booking.userId === user?.id),
        myTickets: tickets.filter((ticket) => ticket.userId === user?.id),
        staffBookings: user?.isStaff ? bookings : [],
        staffTickets: user?.isStaff ? tickets : [],
        login,
        logout,
        startSignup,
        completeSignup,
        updateProfile,
        changePassword,
        refresh,
        getTakenSeats,
        bookSeats,
        cancelBooking,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}