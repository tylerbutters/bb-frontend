import { useEffect, useState } from "react"
import type { TouchEvent, WheelEvent } from "react"
import { Link } from "react-router-dom"
import type { GameHistoryItem, GameStats, User } from "../../api/types"
import {
 hasHistoryStorageFailed,
	GAME_RECENT_FILTERS,
	GAME_STAT_FILTERS,
	getGameStatsFromHistoryItems,
	getGameStatsForFilter,
	getLocalGameHistory,
	getLocalGameStats,
	normalizeGameStats,
	parseGameRecentLimit,
} from "../../gameStatsStorage"
import { CheckCircle2, Percent, Trophy, X, XCircle } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import "./GameHistoryDrawer.css"

const HISTORY_PAGE_SIZE = 50
const HISTORY_DRAWER_ANIMATION_MS = 180

interface HistoryFilter {
	mode: string
	label: string
	difficulty: string
	recentLimit?: string
}

type HistoryStatus = "idle" | "loading" | "loadingMore" | "refreshing" | "ready" | "error"
type StatsStatus = "idle" | "loading" | "refreshing" | "ready"

function emptyHistoryStats() {
	return normalizeGameStats()
}

function formatHistoryDate(value?: string) {
	if (!value) return "Unknown date"
	const date = new Date(value)
	if (Number.isNaN(date.getTime())) return "Unknown date"

	return new Intl.DateTimeFormat("en", {
		year: "numeric",
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit",
	}).format(date)
}

function HistoryStatMetric({
	icon: Icon,
	label,
	value,
}: {
	icon: LucideIcon
	label: string
	value: string | number
}) {
	return (
		<div className="statsMetric">
			<span className="statsMetricLabel">
				<Icon className="statsMetricIcon" size={16} aria-hidden="true" />
				{label}
			</span>
			<strong>{value}</strong>
		</div>
	)
}

export function useGameHistoryDrawer(_currentUser?: User | null) {
 const [filter, setFilter] = useState<HistoryFilter | null>(null)
 const [pageCount, setPageCount] = useState(1)
 const [isClosing, setIsClosing] = useState(false)
 const [, refresh] = useState(0)
 useEffect(() => {
  const update = () => refresh(value => value + 1)
  window.addEventListener("bbHistoryChanged", update)
  return () => window.removeEventListener("bbHistoryChanged", update)
 }, [])
 function finishClosingHistory() { setFilter(null); setIsClosing(false) }
 useEffect(() => {
  if (!isClosing) return
  const timer = window.setTimeout(finishClosingHistory, HISTORY_DRAWER_ANIMATION_MS)
  return () => window.clearTimeout(timer)
 }, [isClosing])
 const recentLimit = parseGameRecentLimit(filter?.recentLimit)
 // Read one page at a time: the storage helper deliberately caps each page at 100.
 const pages = Array.from({ length: recentLimit ? 1 : pageCount }, (_, index) =>
  getLocalGameHistory("browser", { ...filter, limit: recentLimit || HISTORY_PAGE_SIZE,
   offset: index * HISTORY_PAGE_SIZE }))
 const items = pages.flatMap(page => page.items || [])
 const closeHistory = () => setIsClosing(true)
 return {
  closeHistory,
  isOpen: Boolean(filter && !isClosing),
  openHistory(next: Partial<HistoryFilter> & { label: string }) {
   setPageCount(1); setIsClosing(false)
   setFilter({ mode: "all", difficulty: "all", ...next })
  },
  drawerProps: {
   filter, recentFilters: GAME_RECENT_FILTERS,
   stats: recentLimit ? getGameStatsFromHistoryItems(items)
    : getGameStatsForFilter(getLocalGameStats("browser"), filter || {}),
   isFreeStatsLimited: false, statsStatus: "ready" as const, items, status: "ready" as const,
   message: hasHistoryStorageFailed() ? "History could not be saved. New results will be lost when you reload." : "",
   hasMore: !recentLimit && Boolean(pages[pages.length - 1]?.hasMore),
   isClosing, requiresLogin: false, onClose: closeHistory,
   onCloseAnimationEnd: finishClosingHistory,
   onDifficultyChange(difficulty: string) { setPageCount(1); setFilter(value => value && ({ ...value, difficulty })) },
   onRecentLimitChange(recentLimit: string) { setPageCount(1); setFilter(value => value && ({ ...value, recentLimit })) },
   onLoadMore() { setPageCount(value => value + 1) },
  },
 }
}

interface GameHistoryDrawerProps {
	filter?: HistoryFilter | null
	recentFilters?: typeof GAME_RECENT_FILTERS
	stats?: GameStats | null
	isFreeStatsLimited?: boolean
	statsStatus: StatsStatus
	items: GameHistoryItem[]
	status: HistoryStatus
	message: string
	hasMore: boolean
	isClosing: boolean
	requiresLogin?: boolean
	onClose: () => void
	onCloseAnimationEnd: () => void
	onDifficultyChange: (difficulty: string) => void
	onRecentLimitChange: (recentLimit: string) => void
	onLoadMore: () => void
}

export function GameHistoryDrawer({
	filter,
	recentFilters = GAME_RECENT_FILTERS,
	stats,
	isFreeStatsLimited = false,
	statsStatus,
	items,
	status,
	message,
	hasMore,
	isClosing,
	requiresLogin = false,
	onClose,
	onCloseAnimationEnd,
	onDifficultyChange,
	onRecentLimitChange,
	onLoadMore,
}: GameHistoryDrawerProps) {
	if (!filter) return null

	const isLoading = status === "loading"
	const isLoadingMore = status === "loadingMore"
	const isError = status === "error"
	const normalizedStats =
		isLoading || statsStatus === "loading" ? emptyHistoryStats() : normalizeGameStats(stats)

	function preventFixedDrawerScroll(event: WheelEvent | TouchEvent) {
		const scrollArea =
			event.target instanceof Element ? event.target.closest(".statsHistoryScrollArea") : null

		if (scrollArea) return

		event.preventDefault()
		event.stopPropagation()
	}

	return (
		<div className="statsHistoryOverlay">
			<aside
				className={`statsHistoryDrawer ${isClosing ? "statsHistoryDrawerClosing" : ""}`}
				aria-label={`${filter.label} history drawer`}
				onAnimationEnd={isClosing ? onCloseAnimationEnd : undefined}
				onTouchMove={preventFixedDrawerScroll}
				onWheel={preventFixedDrawerScroll}
			>
				<div className="topPanel">
					<header className="statsHistoryHeader">
						<div>
							<h2>{filter.label} history</h2>
						</div>
						<button type="button" className="statsHistoryCloseButton" onClick={onClose}>
							<X className="statsHistoryButtonIcon" size={16} aria-hidden="true" />
							<span>Close</span>
						</button>
					</header>

					{/* TODO(premium): Re-enable this upgrade notice when history limits return.
						<section className="statsHistoryUpgradeNotice" aria-label="History limit">
							<div>
								<strong>Today only</strong>
								<p>Free accounts can see today's stats and history.</p>
							</div>
							<Link className="premiumButton" to="/buy">
								Buy premium
							</Link>
						</section>
					*/}

					{!requiresLogin && (
						<>
							<div className="filterTabsContainer">
								{GAME_STAT_FILTERS.map((difficulty) => (
									<button
										key={difficulty}
										type="button"
										role="tab"
										aria-selected={filter.difficulty === difficulty}
										className={`filterTab ${
											filter.difficulty === difficulty ? "filterTabSelected" : ""
										}`}
										onClick={() => onDifficultyChange(difficulty)}
									>
										{difficulty}
									</button>
								))}
							</div>

							<div className="filterTabsContainer">
								{recentFilters.map((range) => (
									<button
										key={range.value}
										type="button"
										aria-pressed={(filter.recentLimit || "all") === range.value}
										className={`filterTab ${
											(filter.recentLimit || "all") === range.value ? "filterTabSelected" : ""
										}`}
										onClick={() => onRecentLimitChange(range.value)}
									>
										{range.label}
									</button>
								))}
							</div>

							<div
								className="statsMetrics statsHistoryStats"
								role="group"
								aria-label={`${filter.label} history stats`}
								aria-busy={statsStatus === "loading" || statsStatus === "refreshing"}
							>
								<HistoryStatMetric
									icon={Trophy}
									label="Total games"
									value={normalizedStats.totalGames}
								/>
								<HistoryStatMetric
									icon={CheckCircle2}
									label="Correct"
									value={normalizedStats.correct}
								/>
								<HistoryStatMetric icon={XCircle} label="Incorrect" value={normalizedStats.incorrect} />
								<HistoryStatMetric
									icon={Percent}
									label="Accuracy"
									value={`${normalizedStats.accuracy}%`}
								/>
							</div>
						</>
					)}
				</div>
				<div className="statsHistoryScrollArea">
					{requiresLogin && (
						<div className="statsHistorySignupPrompt">
							<p>Sign up to see game history.</p>
							<Link className="statsHistorySignupButton" to="/signup">
								Sign up
							</Link>
						</div>
					)}
					{isLoading && (
						<div className="statsHistoryLoading" role="status" aria-label="Loading history">
							<span className="statsHistorySpinner" aria-hidden="true" />
						</div>
					)}
					{!requiresLogin && isError && <p className="statsHistoryMessage">{message}</p>}
					{!requiresLogin && !isLoading && !isError && items.length === 0 && (
						<p className="statsHistoryMessage">No history for this selection yet.</p>
					)}

					{!requiresLogin && !isLoading && (
						<div className="statsHistoryList">
							{items.map((item: GameHistoryItem) => (
								<article className="statsHistoryItem" key={item.id || item.challengeId}>
									<header className="statsHistoryItemHeader">
										<div
											style={{
												display: "flex",
												flexDirection: "column",
												gap: 10,
											}}
										>
											<time dateTime={item.createdAt}>{formatHistoryDate(item.createdAt)}</time>
											<div className="statsHistoryMeta">
												<span>{item.label}</span>
												<span>{item.difficulty || "Unknown difficulty"}</span>
											</div>
										</div>
										<span
											className={`statsHistoryResult ${
												item.correct ? "statsHistoryResultCorrect" : "statsHistoryResultIncorrect"
											}`}
										>
											{item.correct ? "Correct" : "Incorrect"}
										</span>
									</header>

									<dl className="statsHistoryDetails">
										<div>
											<dt>Prompt</dt>
											<dd>{item.prompt || "Prompt was not saved for this older game"}</dd>
										</div>
										<div>
											<dt>Your answer</dt>
											<dd>{item.answer || "Answer was not saved for this older game"}</dd>
										</div>
										{item.feedback && !item.correct && (
											<div>
												<dt>Feedback</dt>
												<dd>{item.feedback}</dd>
											</div>
										)}
									</dl>
								</article>
							))}
						</div>
					)}

					{!requiresLogin && hasMore && !isLoading && !isError && (
						<button
							type="button"
							className="statsHistoryLoadMoreButton"
							onClick={onLoadMore}
							disabled={isLoadingMore}
						>
							{isLoadingMore ? "Loading..." : "Load more"}
						</button>
					)}
				</div>
			</aside>
		</div>
	)
}
