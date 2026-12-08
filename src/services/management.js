import { supabase } from '../app/lib/supabase';

// ---- readable error messages ----
const friendly = (error) => {
  const message = error?.message ?? '';

  if (message.includes('FORBIDDEN')) return 'You do not have permission to do that.';
  if (message.includes('CANNOT_CHANGE_OWN_ROLE')) return 'You cannot change your own role.';
  if (message.includes('TICKET_UNAVAILABLE')) return 'This ticket was not found or is already checked in.';
  if (message.includes('Network request failed')) return 'No internet connection. Please try again.';

  return message || 'Something went wrong. Please try again.';
};

// Calls a database function and returns { ok: true, data } or { ok: false, error }
const call = async (name, args) => {
  const { data, error } = await supabase.rpc(name, args);
  return error ? { ok: false, error: friendly(error) } : { ok: true, data };
};

// ---- Staff ----
export const findTicket = (code) => call('staff_find_ticket', { p_code: code.trim().toUpperCase() });
export const checkInTicket = (ticketId) => call('staff_check_in', { p_ticket: ticketId });
export const getTodayShowtimes = () => call('staff_today_showtimes');

// ---- Admin ----
export const getStats = () => call('admin_stats');
export const listUsers = (search = '') => call('admin_list_users', { p_search: search.trim() });
export const getRoleLog = () => call('admin_role_log');
export const setUserRole = (userId, role) => call('admin_set_role', { p_user: userId, p_role: role });