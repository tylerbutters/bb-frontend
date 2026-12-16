import { fireEvent, render, screen } from "@testing-library/react"
import App from "./App"

beforeEach(() => {
 localStorage.clear()
 window.history.replaceState({}, "", "/stats")
})
test("opens local stats without login or account API requests", () => {
 const fetchMock = jest.spyOn(global, "fetch").mockRejectedValue(new Error("Unexpected network request"))
 render(<App />)
 expect(screen.getByRole("heading", { name: "Stats" })).toBeInTheDocument()
 expect(screen.getByText(/History is saved in this browser only/)).toBeInTheDocument()
 expect(screen.queryByRole("link", { name: "Login" })).not.toBeInTheDocument()
 fireEvent.click(screen.getAllByRole("button", { name: "History" })[0])
 expect(screen.queryByText(/Sign up to/)).not.toBeInTheDocument()
 expect(fetchMock).not.toHaveBeenCalled()
 fetchMock.mockRestore()
})
test.each(["/login", "/signup", "/account", "/admin", "/forgot-password", "/confirm-email-change"])("redirects disabled route %s", path => {
 window.history.replaceState({}, "", path)
 render(<App />)
 expect(window.location.pathname).toBe("/")
 expect(screen.getByRole("button", { name: "+ word" })).toBeInTheDocument()
})
