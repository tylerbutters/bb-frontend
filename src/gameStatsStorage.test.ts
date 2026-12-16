import type * as StorageModule from "./gameStatsStorage"
function storage() {
 jest.resetModules()
 return require("./gameStatsStorage") as typeof StorageModule
}
const result = { challengeId: "one", mode: "translate", difficulty: "easy", prompt: "Hello", answer: "こんにちは", correct: true, feedback: "Good" }
beforeEach(() => { jest.restoreAllMocks(); localStorage.clear() })
test("persists browser history and counts only the first result for a challenge", () => {
 let store = storage()
 expect(store.recordLocalGameResult("browser", result)).toBe(true)
 expect(store.recordLocalGameResult("browser", { ...result, correct: false })).toBe(false)
 store = storage()
 expect(store.getLocalGameHistory("browser").items).toHaveLength(1)
 expect(store.getLocalGameStats("browser").total.correct).toBe(1)
})
test("copies only the previous current user's history, once, without deleting originals", () => {
 const legacy = { results: { one: { ...result, recordedAt: new Date().toISOString() } } }
 localStorage.setItem("bbCurrentUser", JSON.stringify({ id: 7 }))
 localStorage.setItem("bbLocalGameResults:7", JSON.stringify(legacy))
 localStorage.setItem("bbLocalGameResults:8", JSON.stringify({ results: { other: { ...result, challengeId: "other", recordedAt: new Date().toISOString() } } }))
 let store = storage()
 expect(store.getLocalGameHistory("browser").items).toHaveLength(1)
 expect(localStorage.getItem("bbLocalGameResults:7")).toBe(JSON.stringify(legacy))
 localStorage.setItem("bbCurrentUser", JSON.stringify({ id: 8 }))
 store = storage()
 expect(store.getLocalGameHistory("browser").items).toHaveLength(1)
})
test("handles malformed data and retains new results when writes fail", () => {
 localStorage.setItem("bbLocalGameResults:browser", '{"results":{"bad":null}}')
 const store = storage()
 expect(store.getLocalGameHistory("browser").items).toHaveLength(0)
 jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Storage full") })
 expect(store.recordLocalGameResult("browser", result)).toBe(true)
 expect(store.getLocalGameHistory("browser").items).toHaveLength(1)
 expect(store.hasHistoryStorageFailed()).toBe(true)
})
test("filters and paginates browser history", () => {
 const store = storage()
 for (let index = 0; index < 65; index++) store.recordLocalGameResult("browser", { ...result, challengeId: String(index), difficulty: index < 5 ? "hard" : "easy" })
 expect(store.getLocalGameHistory("browser", { limit: 50 }).hasMore).toBe(true)
 expect(store.getLocalGameHistory("browser", { offset: 50, limit: 50 }).items).toHaveLength(15)
 expect(store.getLocalGameHistory("browser", { difficulty: "hard" }).items).toHaveLength(5)
 expect(store.getLocalGameHistory("browser", { mode: "particles" }).items).toHaveLength(0)
})

test("keeps gameplay history in memory when reading browser storage is blocked", () => {
 const store = storage()
 jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("Storage blocked") })
 jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Storage blocked") })
 expect(store.recordLocalGameResult("browser", result)).toBe(true)
 expect(store.getLocalGameHistory("browser").items).toHaveLength(1)
 expect(store.hasHistoryStorageFailed()).toBe(true)
})
test("ignores malformed history entries rather than rendering unsafe field values", () => {
 localStorage.setItem("bbLocalGameResults:browser", JSON.stringify({ results: { bad: { ...result, prompt: {}, recordedAt: new Date().toISOString() } } }))
 expect(storage().getLocalGameHistory("browser").items).toHaveLength(0)
})

test("clears the warning once pending session results have been saved successfully", () => {
 const store = storage()
 store.getLocalGameHistory("browser")
 const write = jest.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => { throw new Error("Storage full") })
 store.recordLocalGameResult("browser", result)
 expect(store.hasHistoryStorageFailed()).toBe(true)
 write.mockRestore()
 store.recordLocalGameResult("browser", { ...result, challengeId: "two" })
 expect(store.hasHistoryStorageFailed()).toBe(false)
 expect(storage().getLocalGameHistory("browser").items).toHaveLength(2)
})
