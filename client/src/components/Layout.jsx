import { useState, useMemo } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import {
  Send, Download, Radio, Network, MessageSquare, Users, Key,
  Github, Zap, Home, BookOpen, Fingerprint, FileKey
} from "lucide-react";
import { CATEGORIES, TOPICS } from "../topics";

const ICON_MAP = {
  Send, Download, Radio, Network, MessageSquare, Users, Key, Zap, BookOpen, Fingerprint, FileKey
};

const DIFFICULTY_COLORS = {
  Beginner:     "#10b981",
  Intermediate: "#f59e0b",
  Advanced:     "#ef4444",
};

export default function Layout() {
  const location = useLocation();
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState(false);

  const filteredTopics = useMemo(() => {
    if (!query.trim()) return null;
    const q = query.toLowerCase();
    return TOPICS.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.shortDesc.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q))
    );
  }, [query]);

  const isActive = (path) =>
    path === "/" ? location.pathname === "/" : location.pathname === path;

  return (
    <div className={`app-container${collapsed ? " sidebar-collapsed" : ""}`}>
      <aside className={`sidebar${collapsed ? " collapsed" : ""}`}>
        {/* Brand */}
        <div className="sidebar-brand-row">
          <Link to="/" className="sidebar-brand">
            <div className="brand-icon-wrap">
              <Zap size={18} color="#fff" />
            </div>
            <div className="brand-text">
              <span className="brand-name">DevPlayground</span>
              <span className="brand-tagline">Interactive Tutorials</span>
            </div>
          </Link>
          <button
            className="sidebar-toggle-btn"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <svg
              width="16" height="16" viewBox="0 0 16 16" fill="none"
              style={{ transform: collapsed ? "rotate(180deg)" : "none", transition: "transform 0.25s" }}
            >
              <path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>

        {/* Search */}
        <div className="sidebar-search">
          <input
            className="sidebar-search-input"
            type="text"
            placeholder="Search topics..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {/* Nav */}
        <nav className="sidebar-nav">
          {/* Home always visible */}
          {!filteredTopics && (
            <div className="nav-group" style={{ marginBottom: "0.625rem" }}>
              <Link
                to="/"
                className={`nav-item ${isActive("/") ? "active" : ""}`}
              >
                <Home size={15} className="nav-item-icon" />
                <span className="nav-item-label">Home</span>
              </Link>
            </div>
          )}

          {/* Category groups or search results */}
          {filteredTopics ? (
            <div className="nav-group">
              <div className="nav-group-header">
                <span>Search results</span>
              </div>
              {filteredTopics.length === 0 ? (
                <div style={{ padding: "0.5rem 1.1rem", fontSize: "0.78rem", color: "var(--sidebar-text-muted)" }}>
                  No topics found
                </div>
              ) : (
                filteredTopics.map((topic) => {
                  const Icon = ICON_MAP[topic.icon] || BookOpen;
                  const cat = CATEGORIES.find((c) => c.id === topic.categoryId);
                  const diffColor = DIFFICULTY_COLORS[topic.difficulty];
                  return (
                    <Link
                      key={topic.id}
                      to={topic.path}
                      onClick={() => setQuery("")}
                      className={`nav-item ${isActive(topic.path) ? "active" : ""}`}
                    >
                      <Icon size={14} className="nav-item-icon" style={{ color: cat?.accent }} />
                      <span className="nav-item-label">{topic.title}</span>
                      <span
                        className="nav-item-badge"
                        style={{ background: diffColor + "22", color: diffColor }}
                      >
                        {topic.difficulty[0]}
                      </span>
                    </Link>
                  );
                })
              )}
            </div>
          ) : (
            CATEGORIES.map((cat) => {
              const categoryTopics = TOPICS.filter((t) => t.categoryId === cat.id);
              return (
                <div key={cat.id} className="nav-group">
                  <div className="nav-group-header">
                    <span
                      className="nav-group-dot"
                      style={{ background: cat.accent }}
                    />
                    {cat.label}
                  </div>
                  {categoryTopics.map((topic) => {
                    const Icon = ICON_MAP[topic.icon] || BookOpen;
                    const diffColor = DIFFICULTY_COLORS[topic.difficulty];
                    return (
                      <Link
                        key={topic.id}
                        to={topic.path}
                        className={`nav-item ${isActive(topic.path) ? "active" : ""}`}
                      >
                        <Icon size={14} className="nav-item-icon" />
                        <span className="nav-item-label">{topic.title}</span>
                        <span
                          className="nav-item-badge"
                          style={{ background: diffColor + "22", color: diffColor }}
                        >
                          {topic.difficulty.slice(0, 3)}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              );
            })
          )}
        </nav>

        {/* Footer */}
        <div className="sidebar-footer">
          <a
            href="https://github.com"
            target="_blank"
            rel="noreferrer"
            className="sidebar-footer-link"
          >
            <Github size={14} />
            <span>View on GitHub</span>
          </a>
        </div>
      </aside>

      <main className="main-content">
        <div className="page-shell">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
