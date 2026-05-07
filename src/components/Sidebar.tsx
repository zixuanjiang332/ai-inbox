import { CalendarCheck, Inbox, Search, Settings, Sparkles, TimerReset } from "lucide-react";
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

const viewIcons = {
  inbox: Inbox,
  today: CalendarCheck,
  pending: TimerReset,
  search: Search,
  settings: Settings,
} satisfies Record<ViewId, typeof Inbox>;

export default function Sidebar({ views, activeView, onChangeView }: SidebarProps) {
  const { t } = useI18n();

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <Sparkles size={18} />
        </div>
        <div>
          <strong>AI Inbox</strong>
          <span>{t("brand.tagline")}</span>
        </div>
      </div>
      <nav className="nav-list">
        {views.map((view) => {
          const Icon = viewIcons[view];
          const label = t(viewLabelKeys[view]);

          return (
            <button
              aria-current={activeView === view ? "page" : undefined}
              aria-label={label}
              className={activeView === view ? "active" : ""}
              key={view}
              type="button"
              onClick={() => onChangeView(view)}
            >
              <Icon aria-hidden="true" focusable="false" size={17} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
