/* Placeholder data until the Goraku contract and its indexer exist. */

// Dummy global leaderboard data
export const DUMMY_LEADERBOARD = [
  { player: 'cryptoninja', highscore: 892, total_points: 14250, avg_points: 100.4, game_count: 142, status: 'active' },
  { player: 'pixelmaster', highscore: 1245, total_points: 12680, avg_points: 142.5, game_count: 89, status: 'active' },
  { player: 'arcadeking', highscore: 1567, total_points: 28420, avg_points: 140.0, game_count: 203, status: 'active' },
  { player: 'retrowave', highscore: 678, total_points: 7370, avg_points: 110.0, game_count: 67, status: 'closed' },
  { player: 'neonsamurai', highscore: 934, total_points: 15600, avg_points: 100.0, game_count: 156, status: 'active' },
  { player: 'bitrunner', highscore: 1823, total_points: 32760, avg_points: 140.0, game_count: 234, status: 'closed' },
  { player: 'glitchwave', highscore: 456, total_points: 5400, avg_points: 120.0, game_count: 45, status: 'active' },
  { player: 'synthknight', highscore: 1102, total_points: 21360, avg_points: 120.0, game_count: 178, status: 'active' },
]

// Dummy events leaderboard data (with event names)
export const DUMMY_EVENTS = [
  { player: 'eventmaster', highscore: 1450, total_points: 8500, avg_points: 170.0, game_count: 50, status: 'active', event: 'Summer Championship' },
  { player: 'tourneyking', highscore: 1320, total_points: 7200, avg_points: 144.0, game_count: 50, status: 'active', event: 'Summer Championship' },
  { player: 'arcadeking', highscore: 1180, total_points: 6800, avg_points: 136.0, game_count: 50, status: 'active', event: 'Weekly Challenge #12' },
  { player: 'cryptoninja', highscore: 980, total_points: 5500, avg_points: 110.0, game_count: 50, status: 'closed', event: 'Spring Tournament' },
  { player: 'neonsamurai', highscore: 750, total_points: 4200, avg_points: 84.0, game_count: 50, status: 'closed', event: 'Weekly Challenge #11' },
]

// Dummy past seasons for global-closed
export const DUMMY_PAST_SEASONS = [
  { key: 'season5', label: 'Season 5 (Dec 2024)' },
  { key: 'season4', label: 'Season 4 (Nov 2024)' },
  { key: 'season3', label: 'Season 3 (Oct 2024)' },
  { key: 'season2', label: 'Season 2 (Sep 2024)' },
  { key: 'season1', label: 'Season 1 (Aug 2024)' },
]

// Dummy active events
export const DUMMY_ACTIVE_EVENTS_LIST = [
  { key: 'summer-championship', label: 'Summer Championship' },
  { key: 'weekly-12', label: 'Weekly Challenge #12' },
]

// Dummy closed events
export const DUMMY_CLOSED_EVENTS_LIST = [
  { key: 'spring-tournament', label: 'Spring Tournament' },
  { key: 'weekly-11', label: 'Weekly Challenge #11' },
  { key: 'weekly-10', label: 'Weekly Challenge #10' },
  { key: 'winter-cup', label: 'Winter Cup 2024' },
  { key: 'weekly-9', label: 'Weekly Challenge #9' },
  { key: 'new-year-bash', label: 'New Year Bash' },
]

export const DUMMY_GAME_MODES = [
  { value: 'global-season', label: 'Global Season (12.5 HIVE)' },
  { value: 'summer-championship', label: 'Summer Championship (25.0 HIVE)' },
  { value: 'weekly-12', label: 'Weekly Challenge #12 (5.0 HIVE)' },
]

export const DUMMY_USER_STATS = {
  gameTokens: 100,
  daysInSeason: '3 days 12 hours',
  seasonPot: '12.001 HIVE',
}
