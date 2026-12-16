import { Link } from "react-router-dom"
import "./AppNavbar.css"

export default function AppNavbar() {
 return <header className="appNavbar"><nav className="appNavbarLeftActions" aria-label="Site">
  <Link className="appNavbarLogo" to="/">Bunsho Builder</Link>
  <Link className="appNavbarLink appNavbarAboutLink" to="/about">About</Link>
  <Link className="appNavbarLink" to="/suggestions">Suggestions</Link>
 </nav><nav className="appNavbarRightActions" aria-label="Progress">
  <Link className="appNavbarLink" to="/stats">Stats</Link>
 </nav></header>
}
