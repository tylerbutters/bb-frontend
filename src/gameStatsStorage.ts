import type {
	GameHistoryItem,
	GameHistoryQuery,
	GameHistoryResponse,
	GameStatsGroup,
	GameStatsResponse,
	PromptDifficulty,
	StatsDifficulty,
	UserId,
} from "./api/types"

const STORAGE_KEY_PREFIX = "bbLocalGameResults"

type TrackedGameMode = "translate" | "conjugations" | "fix sentence" | "particles" | "reorder"

interface TrackedGameModeConfig {
	mode: TrackedGameMode
	label: string
}

interface NormalizedGameStats {
	totalGames: number
	correct: number
	incorrect: number
	accuracy: number
	[key: string]: unknown
}

type StatsLike = {
	totalGames?: unknown
	correct?: unknown
	incorrect?: unknown
	accuracy?: unknown
}

interface NormalizedGameStatsItem extends NormalizedGameStats {
	mode: TrackedGameMode
	label: string
	[key: string]: unknown
}

interface NormalizedGameStatsGroup {
	total: NormalizedGameStats
	games: NormalizedGameStatsItem[]
	[key: string]: unknown
}

interface NormalizedGameStatsResponse extends NormalizedGameStatsGroup {
	byDifficulty: Record<string, NormalizedGameStatsGroup>
	[key: string]: unknown
}

interface StatsAccumulator {
	totalGames: number
	correct: number
	incorrect: number
}

type StatsByMode = Map<string, StatsAccumulator>

interface LocalGameResult {
	challengeId: string
	mode: TrackedGameMode
	difficulty: PromptDifficulty
	prompt: string
	answer: string
	correct: boolean
	feedback: string
	recordedAt: string
}

type StoredResults = Record<string, LocalGameResult>

interface TodayFilterOptions {
	todayOnly?: boolean
	now?: Date
}

interface RecordLocalGameResultInput {
	challengeId?: string
	mode?: string
	difficulty?: string
	prompt?: string
	answer?: string
	correct?: boolean
	feedback?: string
}

export const TRACKED_GAME_MODES: TrackedGameModeConfig[] = [
	{ mode: "translate", label: "Translate" },
	{ mode: "conjugations", label: "Conjugate" },
	{ mode: "fix sentence", label: "Fix mistakes" },
	{ mode: "particles", label: "Particles" },
	{ mode: "reorder", label: "Word order" },
]
export const GAME_DIFFICULTIES: PromptDifficulty[] = ["easy", "medium", "hard"]
export const GAME_STAT_FILTERS: StatsDifficulty[] = ["all", ...GAME_DIFFICULTIES]
export const GAME_RECENT_FILTERS = [
	{ value: "all", label: "all" },
	{ value: "10", label: "past 10" },
	{ value: "20", label: "past 20" },
	{ value: "50", label: "past 50" },
]

const trackedModeLabels: Map<string, string> = new Map(
	TRACKED_GAME_MODES.map((gameMode) => [gameMode.mode, gameMode.label]),
)
const validDifficulties = new Set<string>(GAME_DIFFICULTIES)
const HISTORY_PAGE_SIZE = 50

const BROWSER_STORAGE_KEY = `${STORAGE_KEY_PREFIX}:browser`
let sessionResults: StoredResults = {}
let migrationComplete = false
let storageFailed = false

export function hasHistoryStorageFailed() { return storageFailed }

function parseResults(value: string | null): StoredResults {
 try {
  const results = value ? JSON.parse(value)?.results : null
  if (!results || typeof results !== "object" || Array.isArray(results)) return {}
  return Object.fromEntries(Object.entries(results).filter(([, value]) => {
   const result = value as LocalGameResult | null
   return result && typeof result === "object" && trackedModeLabels.has(result.mode)
    && typeof result.recordedAt === "string"
    && [result.challengeId, result.prompt, result.answer, result.feedback].every(value => typeof value === "string")
    && typeof result.correct === "boolean"
    && typeof result.difficulty === "string" && validDifficulties.has(result.difficulty)
  })) as StoredResults
 } catch { return {} }
}

function readStoredResults(_userId: UserId): StoredResults {
 try {
  const storedValue = window.localStorage.getItem(BROWSER_STORAGE_KEY)
  const stored = parseResults(storedValue)
  try { migrationComplete = migrationComplete || JSON.parse(storedValue || "null")?.migrated === true } catch {}
  if (!migrationComplete) {
   // Copy only the last active account's local history; other profiles remain private.
   let user: { id?: UserId } | null = null
   try { user = JSON.parse(window.localStorage.getItem("bbCurrentUser") || "null") } catch {}
   const legacy = user?.id != null
    ? parseResults(window.localStorage.getItem(`${STORAGE_KEY_PREFIX}:${user.id}`)) : {}
   sessionResults = { ...legacy, ...stored, ...sessionResults }
   window.localStorage.setItem(BROWSER_STORAGE_KEY, JSON.stringify({ results: sessionResults, migrated: true }))
   storageFailed = false
   migrationComplete = true
  }
  sessionResults = { ...stored, ...sessionResults }
 } catch { storageFailed = true }
 return sessionResults
}

function writeStoredResults(_userId: UserId, results: StoredResults) {
 // Retain successful checks even if the browser blocks storage or its quota is full.
 sessionResults = results
 try {
  window.localStorage.setItem(BROWSER_STORAGE_KEY, JSON.stringify({ results, migrated: migrationComplete }))
  storageFailed = false
 } catch { storageFailed = true }
 window.dispatchEvent(new Event("bbHistoryChanged"))
}

function utcDayRange(date = new Date()) {
	const start = new Date(
		Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
	)
	const end = new Date(start.getTime() + 24 * 60 * 60 * 1000)

	return { start, end }
}

function isFromCurrentUtcDay(value: string | undefined, now = new Date()) {
	if (!value) return false
	const time = Date.parse(value)
	if (!time) return false

	const { start, end } = utcDayRange(now)
	return time >= start.getTime() && time < end.getTime()
}

function filterTodayResults(
	results: LocalGameResult[],
	{ todayOnly = false, now = new Date() }: TodayFilterOptions = {},
) {
	if (!todayOnly) return results

	return results.filter((result) => isFromCurrentUtcDay(result.recordedAt, now))
}

function calculateAccuracy(correct: number, totalGames: number) {
	if (!totalGames) return 0
	return Math.round((correct / totalGames) * 100)
}

function createStats({
	totalGames = 0,
	correct = 0,
	incorrect = 0,
}: Partial<StatsAccumulator> = {}): NormalizedGameStats {
	return {
		totalGames,
		correct,
		incorrect,
		accuracy: calculateAccuracy(correct, totalGames),
	}
}

export function normalizeGameStats(stats?: StatsLike | null): NormalizedGameStats {
	return {
		totalGames: Number(stats?.totalGames || 0),
		correct: Number(stats?.correct || 0),
		incorrect: Number(stats?.incorrect || 0),
		accuracy: Number(stats?.accuracy || 0),
	}
}

export function getGameStatsFromHistoryItems(
	items: Pick<GameHistoryItem, "correct">[] = [],
): NormalizedGameStats {
	const totalGames = items.length
	const correct = items.filter((item) => item.correct).length
	const incorrect = totalGames - correct

	return createStats({ totalGames, correct, incorrect })
}

export function getGameStatsGroupFromHistoryItems(
	items: Pick<GameHistoryItem, "mode" | "correct">[] = [],
): NormalizedGameStatsGroup {
	const statsByMode = createModeAccumulator()

	for (const item of items) {
		addStats(statsByMode, {
			mode: item.mode,
			correct: Boolean(item.correct),
		})
	}

	return createStatsGroup(statsByMode)
}

export function parseGameRecentLimit(value: string | number | null | undefined) {
	if (value === "all") return null

	const limit = Number(value)
	return Number.isFinite(limit) && limit > 0 ? limit : null
}

function normalizeDifficulty(difficulty?: string | null): PromptDifficulty | null {
	return difficulty && validDifficulties.has(difficulty) ? (difficulty as PromptDifficulty) : null
}

function createModeAccumulator(): StatsByMode {
	return new Map(
		TRACKED_GAME_MODES.map(({ mode }) => [
			mode,
			{ totalGames: 0, correct: 0, incorrect: 0 },
		]),
	)
}

function addStats(
	statsByMode: StatsByMode | undefined,
	{ mode, correct }: { mode?: string; correct: boolean },
) {
	if (!statsByMode || !mode) return

	const stats = statsByMode.get(mode)
	if (!stats) return

	stats.totalGames += 1
	if (correct) {
		stats.correct += 1
	} else {
		stats.incorrect += 1
	}
}

function createStatsGroup(statsByMode = createModeAccumulator()): NormalizedGameStatsGroup {
	const games = TRACKED_GAME_MODES.map(({ mode, label }) => ({
		mode,
		label,
		...createStats(statsByMode.get(mode)),
	}))
	const total = games.reduce(
		(summary, game) => ({
			totalGames: summary.totalGames + game.totalGames,
			correct: summary.correct + game.correct,
			incorrect: summary.incorrect + game.incorrect,
		}),
		{ totalGames: 0, correct: 0, incorrect: 0 },
	)

	return {
		total: createStats(total),
		games,
	}
}

export function normalizeGameStatsGroup(
	statsGroup?: GameStatsGroup | null,
	fallbackStatsGroup = createStatsGroup(),
): NormalizedGameStatsGroup {
	const statsByMode = new Map((statsGroup?.games || []).map((game) => [game.mode, game]))
	const fallbackByMode = new Map(
		(fallbackStatsGroup?.games || createStatsGroup().games).map((game) => [
			game.mode,
			game,
		]),
	)

	return {
		total: normalizeGameStats(statsGroup?.total || fallbackStatsGroup?.total),
		games: TRACKED_GAME_MODES.map(({ mode, label }) => {
			const fallbackGameStats = fallbackByMode.get(mode) || {
				mode,
				label,
				...createStats(),
			}
			const sourceGameStats = statsByMode.get(mode) || fallbackGameStats

			return {
				mode,
				label,
				...normalizeGameStats(sourceGameStats),
			}
		}),
	}
}

export function normalizeGameStatsResponse(
	stats?: GameStatsResponse | null,
	fallbackStats = emptyGameStatsResponse(),
): NormalizedGameStatsResponse {
	const emptyStats = emptyGameStatsResponse()
	const fallbackByDifficulty = fallbackStats.byDifficulty || emptyStats.byDifficulty
	const sourceByDifficulty = stats?.byDifficulty || {}
	const byDifficulty = Object.fromEntries(
		GAME_STAT_FILTERS.map((difficulty) => {
			const sourceStats =
				difficulty === "all"
					? sourceByDifficulty.all || {
							total: stats?.total,
							games: stats?.games,
						}
					: sourceByDifficulty[difficulty]

			return [
				difficulty,
				normalizeGameStatsGroup(
					sourceStats,
					fallbackByDifficulty[difficulty] || emptyStats.byDifficulty[difficulty],
				),
			]
		}),
	) as Record<string, NormalizedGameStatsGroup>

	return {
		...byDifficulty.all,
		byDifficulty,
	}
}

export function getGameStatsForFilter(
	stats?: GameStatsResponse | null,
	{ mode = "all", difficulty = "all" }: { mode?: string; difficulty?: string } = {},
): NormalizedGameStats {
	const normalizedStats = normalizeGameStatsResponse(stats)
	const statsGroup =
		normalizedStats.byDifficulty?.[difficulty] ||
		normalizedStats.byDifficulty?.all ||
		normalizedStats

	if (mode === "all") return normalizeGameStats(statsGroup.total)

	return normalizeGameStats(
		(statsGroup.games || []).find((gameStats) => gameStats.mode === mode),
	)
}

function challengeKey({ challengeId, mode, prompt }: RecordLocalGameResultInput) {
	return challengeId || `${mode}:${prompt}`
}

function modeLabel(mode: string) {
	return trackedModeLabels.get(mode) || mode
}

function normalizeHistoryItem(result: LocalGameResult, key: string): GameHistoryItem {
	return {
		id: key,
		challengeId: result.challengeId || key,
		mode: result.mode,
		label: modeLabel(result.mode),
		difficulty: normalizeDifficulty(result.difficulty),
		prompt: result.prompt || "",
		answer: result.answer || "",
		correct: Boolean(result.correct),
		feedback: result.feedback || "",
		createdAt: result.recordedAt || "",
	}
}

export function emptyGameStatsResponse(): NormalizedGameStatsResponse {
	const byDifficulty = Object.fromEntries(
		GAME_STAT_FILTERS.map((difficulty) => [difficulty, createStatsGroup()]),
	) as Record<string, NormalizedGameStatsGroup>

	return {
		...byDifficulty.all,
		byDifficulty,
	}
}

export function getLocalGameStats(
	userId: UserId,
	options: TodayFilterOptions = {},
): NormalizedGameStatsResponse {
	const results = filterTodayResults(Object.values(readStoredResults(userId)), options)
	const statsByFilter = new Map(
		GAME_STAT_FILTERS.map((difficulty) => [difficulty, createModeAccumulator()]),
	)

	for (const result of results) {
		if (!trackedModeLabels.has(result.mode)) continue

		const difficulty = normalizeDifficulty(result.difficulty)
		const rowStats = {
			mode: result.mode,
			correct: Boolean(result.correct),
		}

		addStats(statsByFilter.get("all"), rowStats)
		if (difficulty) addStats(statsByFilter.get(difficulty), rowStats)
	}

	const byDifficulty = Object.fromEntries(
		GAME_STAT_FILTERS.map((difficulty) => [
			difficulty,
			createStatsGroup(statsByFilter.get(difficulty)),
		]),
	) as Record<string, NormalizedGameStatsGroup>

	return {
		...byDifficulty.all,
		byDifficulty,
	}
}

export function hasRecordedStats(stats?: GameStatsResponse | null) {
	return Number(stats?.total?.totalGames || stats?.byDifficulty?.all?.total?.totalGames || 0) > 0
}

export function recordLocalGameResult(
	userId: UserId,
	{ challengeId, mode, difficulty = "easy", prompt, answer, correct, feedback }: RecordLocalGameResultInput,
) {
	if (!userId || !mode || !trackedModeLabels.has(mode)) return false

	const key = challengeKey({ challengeId, mode, prompt })
	if (!key) return false

	const results = readStoredResults(userId)
	if (results[key]) return false

	results[key] = {
		challengeId: challengeId || "",
		mode: mode as TrackedGameMode,
		difficulty: normalizeDifficulty(difficulty) || "easy",
		prompt: prompt || "",
		answer: answer || "",
		correct: Boolean(correct),
		feedback: feedback || "",
		recordedAt: new Date().toISOString(),
	}
	writeStoredResults(userId, results)

	return true
}

export function getLocalGameHistory(
	userId: UserId,
	{ mode = "all", difficulty = "all", limit = HISTORY_PAGE_SIZE, offset = 0 }: GameHistoryQuery = {},
	options: TodayFilterOptions = {},
): GameHistoryResponse {
	const normalizedLimit = Math.min(Math.max(Number(limit) || HISTORY_PAGE_SIZE, 1), 100)
	const normalizedOffset = Math.max(Number(offset) || 0, 0)
	const items = Object.entries(readStoredResults(userId))
		.filter(
			([, result]) =>
				!options.todayOnly || isFromCurrentUtcDay(result.recordedAt, options.now),
			)
			.map(([key, result]) => normalizeHistoryItem(result, key))
			.filter((item) => trackedModeLabels.has(item.mode || ""))
		.filter((item) => mode === "all" || item.mode === mode)
		.filter((item) => difficulty === "all" || item.difficulty === difficulty)
		.sort((firstItem, secondItem) => {
			const firstTime = Date.parse(firstItem.createdAt || "") || 0
			const secondTime = Date.parse(secondItem.createdAt || "") || 0
			return secondTime - firstTime
		})
	const pageItems = items.slice(normalizedOffset, normalizedOffset + normalizedLimit)
	const nextOffset = normalizedOffset + normalizedLimit

	return {
		items: pageItems,
		hasMore: nextOffset < items.length,
		nextOffset: nextOffset < items.length ? nextOffset : null,
	}
}
