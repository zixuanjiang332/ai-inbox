import type { ViewId } from "../App";
import type { MessageKey } from "../i18n/messages";
import { useI18n } from "../i18n/useI18n";

interface SidebarProps {
  views: ViewId[];
  activeView: ViewId;
  onChangeView: (view: ViewId) => void;
}

const viewLabelKeys: Record<ViewId, MessageKey> = {
  inbox: "app.view.inbox",
  today: "app.view.today",
  pending: "app.view.pending",
  search: "app.view.search",
  settings: "app.view.settings",
};

export default function Sidebar({ views, activeView, onChangeView }: SidebarProps) {
  const { t } = useI18n();

  return (
    <aside className="sidebar">
      <div className="brand">
        <strong>AI Inbox</strong>
        <span>{t("brand.tagline")}</span>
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
            {t(viewLabelKeys[view])}
          </button>
        ))}
      </nav>
    </aside>
  );
}
