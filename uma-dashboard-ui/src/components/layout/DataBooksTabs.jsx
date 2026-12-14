import { dataBookTabs } from "../../design/navigation";
import { playSound } from "../../utils/soundManager";

export default function DataBooksTabs({ activePage, onChangePage, profileType = "trainee" }) {
  const canUseSkills = profileType === "trainee" || profileType === "trainer";
  const tabs = dataBookTabs.filter((tab) => tab.key !== "skills" || canUseSkills);

  return (
    <nav className="data-books-tabs" aria-label="Data Books">
      {tabs.map(({ key, label, Icon }) => (
        <button
          key={key}
          type="button"
          className={activePage === key ? "is-active" : ""}
          aria-current={activePage === key ? "page" : undefined}
          onClick={() => {
            playSound("click");
            onChangePage(key);
          }}
        >
          <Icon size={17} aria-hidden="true" />
          {label}
        </button>
      ))}
    </nav>
  );
}
