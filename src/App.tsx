import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import AboutPage from "./pages/about/AboutPage"
import SentenceBuilderPage from "./pages/sentence-builder/SentenceBuilderPage"
import SuggestionsPage from "./pages/suggestions/SuggestionsPage"
import StatsPage from "./pages/stats/StatsPage"
import AppNavbar from "./components/AppNavbar"
import AppFooter from "./components/AppFooter"
import LegalDocumentPage from "./pages/legal/LegalDocumentPage"
import ToastViewport from "./components/ToastViewport"

// Account screens are retained in pages/auth, pages/account and pages/admin for restoration.
// Stored account display state is used only by the history migration, never as authentication.
export default function App() {
 return <BrowserRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
  <ToastViewport /><AppNavbar />
  <Routes>
   <Route path="/" element={<SentenceBuilderPage />} />
   <Route path="/stats" element={<StatsPage />} />
   <Route path="/about" element={<AboutPage />} />
   <Route path="/suggestions" element={<SuggestionsPage />} />
   <Route path="/terms" element={<LegalDocumentPage documentKey="terms" />} />
   <Route path="/privacy" element={<LegalDocumentPage documentKey="privacy" />} />
   <Route path="*" element={<Navigate to="/" replace />} />
  </Routes><AppFooter />
 </BrowserRouter>
}
