interface SidebarProps {
  activeView: string;
  onChangeView: (view: string) => void;
}

const views = ["Inbox", "Today", "Pending", "Search", "Settings"];

export default function Sidebar({ activeView, onChangeView }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <strong>AI Inbox</strong>
        <span>Local-first Windows inbox</span>
      </div>
      <nav className="nav-list">
        {views.map((view) => (
          <button
            aria-current={activeView === view ? "page" : undefined}
            className={activeView === view ? "active" : ""}
            key={view}
            type="button"
            onClick={() => onChangeView(view)}
          >
            {view}
          </button>
        ))}
      </nav>
    </aside>
  );
}
