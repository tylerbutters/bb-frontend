import { useState } from "react"
import type { GameStats, StatsDifficulty } from "../../api/types"
import {
 hasHistoryStorageFailed,
	GAME_RECENT_FILTERS,
	GAME_STAT_FILTERS,
	getGameStatsGroupFromHistoryItems,
	getLocalGameHistory,
	getLocalGameStats,
	normalizeGameStats,
	parseGameRecentLimit,
} from "../../gameStatsStorage"
import { GameHistoryDrawer, useGameHistoryDrawer } from "./GameHistoryDrawer"
import "../auth/AuthPage.css"
import "./StatsPage.css"
import { BarChart3, CheckCircle2, History, Percent, Trophy, XCircle } from "lucide-react"
import type { LucideIcon } from "lucide-react"

function StatMetric({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string | number }) {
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

function StatPanel({
	title,
	stats,
	onHistoryClick,
}: {
	title: string
	stats?: GameStats | null
	onHistoryClick: () => void
}) {
	const normalizedStats = normalizeGameStats(stats)

	return (
		<section className="statsPanel" aria-label={`${title} stats`}>
			<div className="statsPanelHeader">
				<div className="statsPanelTitle">
					<span className="statsPanelIcon" aria-hidden="true">
						<BarChart3 size={18} strokeWidth={2.4} />
					</span>
					<h2>{title}</h2>
				</div>
				<button
					type="button"
					className="statsHistoryButton"
					aria-label="History"
					onClick={onHistoryClick}
				>
					<History size={20} aria-hidden="true" />
				</button>
			</div>
			<div className="statsMetrics">
				<StatMetric icon={Trophy} label="Total games" value={normalizedStats.totalGames} />
				<StatMetric icon={CheckCircle2} label="Correct" value={normalizedStats.correct} />
				<StatMetric icon={XCircle} label="Incorrect" value={normalizedStats.incorrect} />
				<StatMetric icon={Percent} label="Accuracy" value={`${normalizedStats.accuracy}%`} />
			</div>
		</section>
	)
}

export default function StatsPage() {
 const [selectedDifficulty, setSelectedDifficulty] = useState<StatsDifficulty>("all")
 const [selectedRecentRange, setSelectedRecentRange] = useState("all")
 const gameHistory = useGameHistoryDrawer()
 const selectedRecentLimit = parseGameRecentLimit(selectedRecentRange)
 const stats = getLocalGameStats("browser")
 const recentStats = getGameStatsGroupFromHistoryItems(getLocalGameHistory("browser", {
  difficulty: selectedDifficulty, limit: selectedRecentLimit || 50,
 }).items)
 const visibleStats = selectedRecentLimit ? recentStats : stats.byDifficulty[selectedDifficulty]

	const statsPageClassName = `app accountPage statsPage ${
		gameHistory.isOpen ? "statsPageHistoryOpen" : ""
	}`

	return (
		<div className={statsPageClassName}>
			<main className="accountContent statsContent" aria-labelledby="stats-heading">
				<h1 id="stats-heading">Stats</h1>
     <p>History is saved in this browser only. It does not sync between devices and is removed when browser data is cleared.</p>
     {hasHistoryStorageFailed() && <p role="status">History could not be saved. New results will be lost when you reload.</p>}
				{/* TODO(premium): Re-enable this upgrade notice when stats limits return.
					<section className="statsUpgradeNotice" aria-label="Stats limit">
						<div>
							<strong>Today only</strong>
							<p>Free accounts can see today's stats and history.</p>
						</div>
						<Link className="premiumButton" to="/buy">
							Buy premium
						</Link>
					</section>
				*/}
				<div className="statsFilters">
					<div className="filterTabsContainer" role="tablist" aria-label="Stats difficulty">
						{GAME_STAT_FILTERS.map((difficulty) => (
							<button
								key={difficulty}
								type="button"
								role="tab"
								aria-selected={selectedDifficulty === difficulty}
								className={`filterTab ${
									selectedDifficulty === difficulty ? "filterTabSelected" : ""
								}`}
								onClick={() => setSelectedDifficulty(difficulty)}
							>
								{difficulty}
							</button>
						))}
					</div>
					<div className="filterTabsContainer" aria-label="Stats range">
						{GAME_RECENT_FILTERS.map((range) => (
							<button
								key={range.value}
								type="button"
								className={`filterTab ${
									selectedRecentRange === range.value ? "filterTabSelected" : ""
								}`}
								aria-pressed={selectedRecentRange === range.value}
								onClick={() => setSelectedRecentRange(range.value)}
							>
								{range.label}
							</button>
						))}
					</div>
				</div>
				<StatPanel
					title="All games"
					stats={visibleStats.total}
					onHistoryClick={() =>
						gameHistory.openHistory({
							mode: "all",
							label: "All games",
							difficulty: selectedDifficulty,
							recentLimit: selectedRecentRange,
						})
					}
				/>
				<div className="statsGameGrid">
					{visibleStats.games.map((game) => (
						<StatPanel
							key={game.mode}
							title={game.label}
							stats={game}
							onHistoryClick={() =>
								gameHistory.openHistory({
									mode: game.mode,
									label: game.label,
									difficulty: selectedDifficulty,
									recentLimit: selectedRecentRange,
								})
							}
						/>
					))}
				</div>
			</main>
			<GameHistoryDrawer {...gameHistory.drawerProps} />
		</div>
	)
}
