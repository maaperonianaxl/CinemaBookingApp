# Movie Masters

A cinema booking mobile app built with **Expo (React Native)**, **Expo Router**, **Supabase** and the **TMDB API**.
Browse real, current movies, read details, pick your own seats and manage your tickets. Movies come from
TMDB. Accounts, bookings and seat availability live in a cloud database, so they are shared across devices.

## Features

- **Accounts:** sign up (with a demo OTP step), log in, log out, saved login session
- **Staff:** staff dashboard for all bookings/tickets and reports; access to movie, showtime, seat, and own-account screens
- **Movies:** now showing / upcoming lists, search, genre filters
- **Movie details:** poster, synopsis, director, cast, release date, trailer link
- **Showtimes:** choose a real date (next 7 days) and a showtime
- **Seat picker:** an 8 x 8 seat grid, taken seats are disabled, up to 6 seats per booking
- **No double booking:** the database refuses a seat that is already sold
- **My bookings and tickets:** every booking has one ticket per seat with a ticket code
- **Cancel booking:** cancel an upcoming booking and free its seats
- **Profile:** profile photo (stored with the account), pull to refresh
- **Settings:** edit name, change password (verifies the current one), Dark / Light / System theme
- **Polish:** splash screen, loading spinners on every network action, friendly error messages

## Tech stack

| Area | Tool |
|---|---|
| App | Expo SDK 57, React Native 0.86, React 19, Expo Router (file-based routing) |
| Movie data | TMDB API (movies, details, cast, trailers, posters) |
| Backend | Supabase (Auth + Postgres + Row Level Security + SQL functions) |
| Icons | lucide-react-native |
| Seat map gestures | react-native-gesture-handler, react-native-reanimated |
| Local storage | AsyncStorage (login session, theme) |
| Builds | EAS Build (Android APK) |

## Screens and navigation

```
Welcome -> Login <-> Sign up -> OTP -> Movies
Movies -> Movie details -> Showtimes -> Seat picker -> Profile
Movies -> Profile -> Settings
```

Signed-out screens (`index`, `login`, `signup`, `otp`) and signed-in screens are separated with
Expo Router **protected routes** (`Stack.Protected`), so the app moves automatically after login or logout.

Dynamic routes (`[id]`): `movie/[id]`, `showtimes/[id]`, `seats/[id]`. The id looks like `tmdb-550`.

## Getting started

### 1. Create the Supabase project

1. Create a free project at https://supabase.com
2. Open **SQL Editor > New query**, paste the whole file `supabase/schema.sql` and click **Run**
3. Open **Authentication > Sign In / Providers > Email** and turn **OFF** "Confirm email"
   (the app has its own demo OTP step, so email confirmation is not needed)
4. Open **Project Settings > API Keys** and copy:
   - the **Project URL**
   - the **Publishable key** (starts with `sb_publishable_`)

### 2. Get a TMDB token

1. Create a free account at https://www.themoviedb.org
2. Open **Settings > API** and request an API key
3. Copy the **API Read Access Token** (the long one, not the short API key)

### 3. Configure the app

Copy `.env.example` to `.env` and paste your three values:

```
EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
EXPO_PUBLIC_TMDB_ACCESS_TOKEN=YOUR-TMDB-API-READ-ACCESS-TOKEN
```

The publishable key is designed to be public. Never put a **secret** key in the app.
The TMDB token is optional for the local booking catalogue but required for live TMDB movie sections.
Get an API Read Access Token from your TMDB account settings. `EXPO_PUBLIC_` values are included in
the app bundle, so use a backend proxy instead of embedding a secret in a production app.

### 4. Install and run

```
npm install
npx expo start -c
```

Create your own account with **Sign up** (demo OTP code: `1234`).

### Granting staff access

Invite the staff member from **Supabase Dashboard > Authentication > Users**, then copy the new
user ID. After running the updated `supabase/schema.sql`, grant staff access in the SQL Editor:

```sql
insert into private.staff_users (user_id)
values ('<AUTH_USER_UUID>')
on conflict (user_id) do nothing;

update public.profiles
set name = 'Chiikawa'
where id = '<AUTH_USER_UUID>';
```

Staff membership is stored in a private table and cannot be changed through the app. Staff can
read all bookings and tickets; they cannot edit another customer's profile or cancel their bookings.
Sign out and back in after granting or removing staff access.

## Build the Android APK

Add the Supabase values to the `preview` profile in `eas.json` (EAS does not read your local `.env`).
Add `EXPO_PUBLIC_TMDB_ACCESS_TOKEN` there too if the APK needs live TMDB movie sections; remember
that public-prefixed values are included in the app bundle.

```json
{
  "build": {
    "preview": {
      "distribution": "internal",
      "android": { "buildType": "apk" },
      "env": {
        "EXPO_PUBLIC_SUPABASE_URL": "https://YOUR-PROJECT-REF.supabase.co",
        "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY": "sb_publishable_xxxxxxxx",
        "EXPO_PUBLIC_TMDB_ACCESS_TOKEN": "your_tmdb_read_access_token"
      }
    }
  }
}
```

If the repository is public, set these with `eas env:create` instead of writing them in `eas.json`.

Then run:

```
npx expo-doctor
eas build -p android --profile preview
```

## Project structure

```
assets/images/            app icons
supabase/schema.sql       database tables, security rules and functions
src/
  app/                    screens (Expo Router)
    _layout.jsx           providers, splash screen, protected routes
    index.jsx             welcome
    login.jsx  signup.jsx  otp.jsx
    movies.jsx            movie lists, search, genre filter
    movie/[id].jsx        movie details
    showtimes/[id].jsx    date and time
    seats/[id].jsx        seat picker
    profile.jsx           profile, bookings, tickets, cancel
    settings.jsx          edit profile, password, theme
    staff/                staff dashboard and reports
  components/             reusable UI (buttons, inputs, cards)
  context/                AuthContext (Supabase), ThemeContext (dark/light)
  data/showtimes.js       showtimes and seat layout
  hooks/useMovieDetails.js  loads one movie from TMDB
  services/tmdb.js        TMDB API calls with caching
```

## Database design

| Table | Purpose |
|---|---|
| `profiles` | one row per user: name, email, avatar, member since (created by a trigger on sign up) |
| `bookings` | one row per booking: user, movie, date, time, seats, status (`ACTIVE` / `CANCELLED`) |
| `tickets` | one row per seat. `UNIQUE (movie_id, show_date, show_time, seat)` prevents double booking |

- **Row Level Security:** a user can only read their own profile, bookings and tickets.
- **`book_seats()`** creates the booking and all its tickets in one transaction (all or nothing).
- **`cancel_booking()`** deletes the booking's tickets (freeing the seats) and marks it `CANCELLED`.
- **`taken_seats()`** returns the taken seats of a showtime so every user sees the same seat map.

Movies are not stored in the database. A booking only keeps the TMDB movie id (for example `tmdb-550`),
and the title is loaded from TMDB when needed. Bookings made with the old local ids (`1` to `6`) still show
their titles.

## Requirements checklist

| Requirement | Where |
|---|---|
| Expo Router setup | `src/app/_layout.jsx`, file-based routes, protected routes |
| Data files | `src/data/showtimes.js` (showtimes, seat layout), `src/services/tmdb.js` (movie data) |
| Dynamic route `[id]` | `movie/[id]`, `showtimes/[id]`, `seats/[id]` |
| Navigation between screens | `router.push`, `replace`, `back`, `navigate`, `dismissAll` |
| Display of dynamic data | movies and details from TMDB, seat map, bookings and tickets from Supabase |

## Screenshots

Add your screenshots to `docs/screenshots/` using these names (see `docs/DEMO_SCRIPT.md` for the shot list):

| File | Screen |
|---|---|
| `01-welcome.png` | Welcome |
| `02-login.png` | Login |
| `03-movies.png` | Movie list |
| `04-details.png` | Movie details |
| `05-showtimes.png` | Showtimes |
| `06-seats.png` | Seat picker |
| `07-profile.png` | Profile with bookings and tickets |
| `08-settings.png` | Settings |
| `09-light-theme.png` | Light theme |

## Notes and limitations

- The OTP step is a demo (`1234`), no real message is sent.
- Movie lists need an internet connection. They are cached for 5 minutes.
- Profile photos are stored as small compressed images inside the `profiles` table. A larger app would use Supabase Storage.
- Showtimes are the same for every movie and every day. The seat map is per movie, date and time.
- There is no limit on seats per booking (the database accepts 1 to 150).
- No payment step.

## Credits

This product uses the TMDB API but is not endorsed or certified by TMDB.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Missing Supabase settings" | Create `.env` (see `.env.example`) and restart with `npx expo start -c` |
| "Invalid path specified in request URL" | Set `EXPO_PUBLIC_SUPABASE_URL` to the project root (`https://YOUR-PROJECT-REF.supabase.co`), without `/rest/v1/`, then restart with `npx expo start -c` |
| "TMDB access token is missing" | Add `EXPO_PUBLIC_TMDB_ACCESS_TOKEN` to `.env` from your TMDB API settings, then restart with `npx expo start -c` |
| "Email confirmation is still ON" | Turn off **Confirm email** in Supabase Authentication settings |
| Works in Expo but not in the APK | Add the three `env` values to the `preview` profile in `eas.json`, then build again |
| Login works but no data loads | Run `supabase/schema.sql` again and check for SQL errors |
| "Unable to resolve ..." in the cloud build | File names are case-sensitive on the build server. Match the letter case exactly |