import { Link } from "react-router-dom";
import {
  Send, Download, Radio, Network, MessageSquare, Users, Key,
  BookOpen, ArrowRight, Clock, Zap, Layers, ChevronRight, Fingerprint, FileKey
} from "lucide-react";
import { CATEGORIES, TOPICS, DIFFICULTY_META, getTopicsByCategory } from "../topics";

const ICON_MAP = {
  Send, Download, Radio, Network, MessageSquare, Users, Key, Zap, BookOpen, Fingerprint, FileKey
};

function DifficultyBadge({ level }) {
  const meta = DIFFICULTY_META[level] || DIFFICULTY_META.Beginner;
  return (
    <span
      className="difficulty-badge"
      style={{ background: meta.bg, color: meta.color }}
    >
      {level}
    </span>
  );
}

function TagPill({ label }) {
  return <span className="tag-pill">{label}</span>;
}

function TopicCard({ topic, accentColor, accentBg }) {
  const Icon = ICON_MAP[topic.icon] || BookOpen;
  return (
    <Link to={topic.path} className="topic-card" style={{ "--card-accent": accentColor }}>
      <div
        className="topic-card-icon"
        style={{ background: accentBg, color: accentColor }}
      >
        <Icon size={18} />
      </div>
      <h3>{topic.title}</h3>
      <p className="topic-card-desc">{topic.shortDesc}</p>
      <div className="topic-card-meta">
        <DifficultyBadge level={topic.difficulty} />
        {topic.tags.slice(0, 2).map((tag) => (
          <TagPill key={tag} label={tag} />
        ))}
      </div>
      <div className="topic-card-footer">
        <span className="topic-card-cta">
          Start <ChevronRight size={13} />
        </span>
        <span className="topic-card-duration">
          <Clock size={11} />
          {topic.duration}
        </span>
      </div>
    </Link>
  );
}

export default function Home() {
  const totalTopics = TOPICS.length;
  const totalCategories = CATEGORIES.length;

  return (
    <div>
      {/* Stats bar */}
      <div className="stats-bar">
        <div className="stat-pill">
          <span className="stat-pill-dot" style={{ background: "#4f46e5" }} />
          {totalTopics} Modules
        </div>
        <div className="stat-pill">
          <span className="stat-pill-dot" style={{ background: "#10b981" }} />
          {totalCategories} Categories
        </div>
        <div className="stat-pill">
          <span className="stat-pill-dot" style={{ background: "#f59e0b" }} />
          Hands-on Labs
        </div>
        <div className="stat-pill">
          <span className="stat-pill-dot" style={{ background: "#8b5cf6" }} />
          Live Backend
        </div>
      </div>

      {/* Hero */}
      <div className="home-hero">
        <div className="home-hero-eyebrow">
          <Zap size={11} />
          Interactive Developer Playground
        </div>
        <h1>
          Learn backend concepts <span>by building them</span>
        </h1>
        <p>
          A hands-on playground for Webhooks, Real-time communication, SSO, and OAuth.
          Every module has a live backend you can poke — no setup required.
        </p>
      </div>

      {/* Category sections */}
      {CATEGORIES.map((cat) => {
        const topics = getTopicsByCategory(cat.id);
        return (
          <section key={cat.id} className="category-section">
            <div className="category-section-header">
              <div
                className="category-icon-badge"
                style={{ background: cat.accentBg, color: cat.accent }}
              >
                <Layers size={16} />
              </div>
              <div>
                <h2>{cat.label}</h2>
                <p>{cat.description}</p>
              </div>
              <span className="category-count">{topics.length} modules</span>
            </div>

            <div className="topic-grid">
              {topics.map((topic) => (
                <TopicCard
                  key={topic.id}
                  topic={topic}
                  accentColor={cat.accent}
                  accentBg={cat.accentBg}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
