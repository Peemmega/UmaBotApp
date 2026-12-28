import useTeamAccess from "../hooks/useTeamAccess";
import { gameNavItems } from "../design/navigation";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import useVisiblePolling from "../hooks/useVisiblePolling";
import { AnimatePresence } from "framer-motion";
import "../styles/dashboard.css";
import "../styles/mailbox.css";

import MailboxModal from "../components/MailboxModal";
import RaceRegistrationDialog from "../components/RaceRegistrationDialog";
import TeamInvitationDialog from "../components/TeamInvitationDialog";
import RenameModal from "../components/RenameModal";
import PageTransition from "../components/PageTransition";
import { mountBackgroundMusic } from "../utils/musicManager";
import { AppShell, DataBooksTabs, GameNav, TopBar } from "../components/layout";
import { resolveRaceAvatar } from "../utils/avatar";
import LazyLoadingFallback from "../components/LazyLoadingFallback";
import { BOT_API_BASE, uploadPresetProfileImage } from "../api/playerApi";
import {
  loadProfilePresets,
  saveProfilePresets,
} from "../data/profilePresets";

const ProfilePage = lazy(() => import("./dashboard/ProfilePage"));
const TutorialsPage = lazy(() => import("./dashboard/TutorialsPage"));
const TrainingPage = lazy(() => import("./dashboard/TrainingPage"));
const SkillsPage = lazy(() => import("./dashboard/SkillsPage"));
const CharactersPage = lazy(() => import("./dashboard/CharactersPage"));
const QAPage = lazy(() => import("./dashboard/QAPage"));
const RacesPage = lazy(() => import("./dashboard/RacesPage"));
const ToolsPage = lazy(() => import("./dashboard/ToolsPage"));
const RoomBookingPage = lazy(() => import("./dashboard/RoomBookingPage"));
const RaceReplayPage = lazy(() => import("./dashboard/RaceReplayPage"));
const NewsPage = lazy(() => import("./dashboard/NewsPage"));
const NewsDetailsPage = lazy(() => import("./dashboard/NewsDetailsPage"));
const HomePage = lazy(() => import("./dashboard/HomePage"));
const SystemGuidePage = lazy(() => import("./dashboard/SystemGuidePage"));
import { getSystemTopic } from "../data/systemGuide";
import { getNewsKind } from "../utils/newsItems";
import { getRaceDetailPath, getRaceRouteFromPath as parseRaceRoute } from "../utils/raceRoutes";

const TeamPage = lazy(() => import("./dashboard/TeamPage"));
const TeamsPage = lazy(() => import("./dashboard/TeamsPage"));
const VALID_PAGES = [
  "team",
  "teams",
  "home",
  "profile",
  "chars",
  "races",
  "skills",
  "tools",
  "room-bookings",
  "tutorials",
  "training",
  "qa",
  "race-replay",
  "news",
];
const DATA_BOOK_PAGES = ["chars", "skills", "races", "teams"];
const ignoreProfileUpdate = () => {};

function getNewsRouteFromPath() {
  const segments = window.location.pathname.split("/").filter(Boolean);
  if (segments.length < 4 || segments[0] !== "dashboard" || segments[1] !== "news") return null;
  const kind = segments.at(-1);
  if (!["event", "race", "news", "patch"].includes(kind)) return null;
  try {
    return { name: decodeURIComponent(segments.slice(2, -1).join("/")), kind };
  } catch {
    return null;
  }
}

function getCharacterRouteFromPath() {
  const segments = window.location.pathname.split("/").filter(Boolean);
  if (segments.length < 4 || segments[0] !== "dashboard" || segments[1] !== "chars") return null;
  try {
    return { id: decodeURIComponent(segments[2]), type: decodeURIComponent(segments.slice(3).join("/")) };
  } catch {
    return null;
  }
}

function getRaceRouteFromPath() {
  return parseRaceRoute(window.location.pathname);
}

function getTraineeProfileRouteFromPath() {
  const segments = window.location.pathname.split("/").filter(Boolean);
  if (segments.length !== 4 || segments[0] !== "dashboard" || segments[1] !== "profile" || segments[2] !== "trainee") return null;
  try {
    return { id: decodeURIComponent(segments[3]) };
  } catch {
    return null;
  }
}

function getSystemTopicFromPath() {
  const match = window.location.pathname.match(/^\/dashboard\/system\/([^/]+)\/?$/);
  return match && getSystemTopic(match[1]) ? match[1] : null;
}

function getPageFromPath() {
  if (getSystemTopicFromPath()) return "system-guide";
  if (getNewsRouteFromPath()) return "news-detail";
  if (getCharacterRouteFromPath()) return "chars";
  if (getRaceRouteFromPath()) return "races";
  if (getTraineeProfileRouteFromPath()) return "profile";
  const normalizedPath = window.location.pathname.replace(/\/+$/, "");
  const page = normalizedPath.split("/").pop();
  return VALID_PAGES.includes(page) ? page : "home";
}

function getInitialPageFromPath() {
  return getPageFromPath();
}

export default function DashboardPage({
  username,
  userId,
  avatarUrl,
  player,
  setPlayer,
  accountRole,
  error,
  onLogout,
}) {
  useEffect(() => mountBackgroundMusic(), []);
  const [isEditStatsOpen, setIsEditStatsOpen] = useState(false);
  const [isMailboxOpen, setIsMailboxOpen] = useState(false);
  const [registrationMail, setRegistrationMail] = useState(null);
  const [invitationMail, setInvitationMail] = useState(null);
  const [teamRevision, setTeamRevision] = useState(0); // bumps when an invitation is answered
  const [unreadCount, setUnreadCount] = useState(0);
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [isPresetRenameOpen, setIsPresetRenameOpen] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState(() =>
    typeof Notification === "undefined" ? "unsupported" : Notification.permission
  );
  const previousUnreadCount = useRef(null);
  const [activePage, setActivePage] = useState(getInitialPageFromPath);
  const [newsRoute, setNewsRoute] = useState(getNewsRouteFromPath);
  const [characterRoute, setCharacterRoute] = useState(getCharacterRouteFromPath);
  const [raceRoute, setRaceRoute] = useState(getRaceRouteFromPath);
  const [traineeProfileRoute, setTraineeProfileRoute] = useState(getTraineeProfileRouteFromPath);
  const [systemTopic, setSystemTopic] = useState(getSystemTopicFromPath);
  const [skillLoadoutVersion, setSkillLoadoutVersion] = useState(0);
  const [profiles, setProfiles] = useState(() => loadProfilePresets(userId, username));
  const [loadedProfileKey, setLoadedProfileKey] = useState("");
  // App resolves and persists the account's role before mounting the dashboard.
  // Use that role as the single source for the web theme and profile data.
  const activeProfileType = accountRole;
  // re-checked on page changes and when the mailbox closes, where invitations are accepted
  const teamAccess = useTeamAccess(userId, accountRole, `${activePage}:${isMailboxOpen}:${teamRevision}`);

  useEffect(() => {
    const nextProfiles = loadProfilePresets(userId, username);
    setProfiles(nextProfiles);
    setLoadedProfileKey("");
    if (!userId || !accountRole) return undefined;

    const controller = new AbortController();
    const profileKey = `${userId}:${accountRole}`;

    async function loadRoleProfile() {
      try {
        const response = await fetch(
          `${BOT_API_BASE}/profiles/preset/${encodeURIComponent(userId)}?profile_type=${encodeURIComponent(accountRole)}`,
          { signal: controller.signal, cache: "no-store" }
        );
        if (!response.ok) throw new Error("Could not load the active role profile.");
        const data = await response.json();
        if (controller.signal.aborted) return;

        if (data.profile) {
          setProfiles((current) => ({
            ...current,
            [accountRole]: {
              ...current[accountRole],
              type: accountRole,
              name: data.profile.name || current[accountRole]?.name || accountRole,
              imageUrl: data.profile.image_url ?? current[accountRole]?.imageUrl ?? "",
            },
          }));
        }
        setLoadedProfileKey(profileKey);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          console.warn("Could not load the active role profile.", loadError);
        }
      }
    }

    loadRoleProfile();
    return () => controller.abort();
  }, [accountRole, userId, username]);

  useEffect(() => {
    if (!userId) return;
    saveProfilePresets(userId, profiles);
    if (accountRole !== "trainer" && accountRole !== "npc") return;
    if (loadedProfileKey !== `${userId}:${accountRole}`) return;

    const profile = profiles[accountRole];
    const imageUrl = String(profile?.imageUrl || "");
    let cancelled = false;

    async function persistProfilePreset() {
      // Upgrade a legacy Base64 image in localStorage on the next visit. This
      // prevents an older browser cache from writing the large value back.
      if (imageUrl.startsWith("data:image/")) {
        const response = await fetch(imageUrl);
        const imageBlob = await response.blob();
        const migrated = await uploadPresetProfileImage(
          userId,
          accountRole,
          new File([imageBlob], "profile.webp", { type: imageBlob.type || "image/webp" })
        );
        if (!cancelled) {
          setProfiles((current) => ({
            ...current,
            [accountRole]: {
              ...current[accountRole],
              imageUrl: migrated.image_url,
            },
          }));
        }
        return;
      }

      await fetch(`${BOT_API_BASE}/profiles/preset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: String(userId),
          profile_type: accountRole,
          name: profile?.name || accountRole,
          image_url: imageUrl,
        }),
      });
    }

    persistProfilePreset().catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [accountRole, loadedProfileKey, profiles, userId]);

  const activeProfile = profiles[activeProfileType] || profiles.trainee;
  const activeProfileName = activeProfile?.name
    || (activeProfileType === "trainee" ? player?.username || username : activeProfileType);

  const changePage = (page) => {
    if (page.startsWith("system/")) {
      const topicId = page.slice("system/".length);
      if (!getSystemTopic(topicId)) return;
      setNewsRoute(null);
      setCharacterRoute(null);
      setTraineeProfileRoute(null);
      setSystemTopic(topicId);
      setActivePage("system-guide");
      window.history.pushState({}, "", `/dashboard/system/${topicId}`);
      window.scrollTo(0, 0);
      return;
    }
    if (!VALID_PAGES.includes(page)) return;

    setSystemTopic(null);
    setNewsRoute(null);
    setCharacterRoute(null);
    setRaceRoute(null);
    setTraineeProfileRoute(null);
    setActivePage(page);
    window.history.pushState({}, "", `/dashboard/${page}`);
  };

  const openNewsDetail = (item) => {
    const name = String(item?.name || item?.title || item?.id || "").trim();
    if (!name) return;
    const kind = getNewsKind(item);
    setNewsRoute({ name, kind, item, fromPage: activePage === "news-detail" ? "news" : activePage });
    setTraineeProfileRoute(null);
    setActivePage("news-detail");
    window.history.pushState({}, "", `/dashboard/news/${encodeURIComponent(name)}/${kind}`);
  };

  const openCharacterDetail = (character) => {
    const id = String(character?.id || character?.userId || "").trim();
    const type = String(character?.type || "").trim();
    if (!id || !type) return;
    setCharacterRoute({ id, type, character, fromPage: "chars" });
    setTraineeProfileRoute(null);
    setActivePage("chars");
    window.history.pushState({}, "", `/dashboard/chars/${encodeURIComponent(id)}/${encodeURIComponent(type)}`);
    window.scrollTo(0, 0);
  };

  const openRaceDetail = (raceId) => {
    const id = String(raceId || "").trim();
    if (!id) return;
    setRaceRoute({ id });
    setActivePage("races");
    window.history.pushState({}, "", getRaceDetailPath(id));
    window.scrollTo(0, 0);
  };

  const closeRaceDetail = () => {
    setRaceRoute(null);
    window.history.pushState({}, "", "/dashboard/races");
    window.scrollTo(0, 0);
  };

  const openTraineeProfile = (member) => {
    const id = String(member?.user_id || member?.id || "").trim();
    if (!id) return;
    setNewsRoute(null);
    setCharacterRoute(null);
    setTraineeProfileRoute({ id, username: member.username || member.name || "" });
    setActivePage("profile");
    window.history.pushState({}, "", `/dashboard/profile/trainee/${encodeURIComponent(id)}`);
    window.scrollTo(0, 0);
  };

  const renderMiddlePage = () => {
    switch (activePage) {
      case "system-guide":
        return <SystemGuidePage topicId={systemTopic} onNavigate={changePage} onBack={() => {
          changePage("home");
          window.history.replaceState({}, "", "/dashboard/home#race-system");
        }} />;
      case "home":
        return <HomePage username={activeProfileName} onNavigate={changePage} onOpenNews={openNewsDetail} onOpenCharacter={openCharacterDetail} />;

      case "team":
        return <TeamPage userId={userId} role={activeProfileType} access={teamAccess} onOpenTraineeProfile={openTraineeProfile} />;

      case "tutorials":
        return <TutorialsPage />;

      case "training":
        return <TrainingPage userId={userId} avatarSrc={resolveRaceAvatar(player, avatarUrl)} onNavigate={changePage} />;

      case "skills":
        return (
          <SkillsPage
            userId={userId}
            username={player?.username || username}
            onSkillEquipped={() => {
              setSkillLoadoutVersion((v) => v + 1);
            }}
          />
        );

      case "chars":
        return <CharactersPage
          userId={userId}
          player={player}
          profiles={profiles}
          activeProfileType={activeProfileType}
          characterRoute={characterRoute}
          onOpenCharacter={openCharacterDetail}
          onBack={() => {
            setCharacterRoute(null);
            window.history.replaceState({}, "", "/dashboard/chars");
          }}
        />;

      case "teams":
        return <TeamsPage theme={activeProfileType} />;

      case "races":
        return <RacesPage userId={userId} profileType={activeProfileType} raceId={raceRoute?.id} onOpenRace={openRaceDetail} onBack={closeRaceDetail} />;

      case "qa":
        return <QAPage />;

      case "tools":
        return <ToolsPage />;

      case "room-bookings":
        return <RoomBookingPage userId={userId} accountRole={activeProfileType} username={username} />;

      case "news":
        return <NewsPage onOpenNews={openNewsDetail} />;

      case "news-detail":
        return <NewsDetailsPage
          name={newsRoute?.name}
          kind={newsRoute?.kind}
          initialItem={newsRoute?.item}
          userId={userId}
          profileType={activeProfileType}
          onBack={() => {
            const page = VALID_PAGES.includes(newsRoute?.fromPage) ? newsRoute.fromPage : "news";
            setNewsRoute(null);
            setActivePage(page);
            window.history.replaceState({}, "", `/dashboard/${page}`);
          }}
        />;

      case "race-replay":
        return <RaceReplayPage raceId={new URLSearchParams(window.location.search).get("race")} onBack={() => {
          const raceId = window.history.state?.fromRace;
          if (raceId) openRaceDetail(raceId);
          else changePage("races");
        }} />;

      case "profile":
      default:
        if (traineeProfileRoute) {
          return (
            <ProfilePage
              key={`trainee-${traineeProfileRoute.id}`}
              username={traineeProfileRoute.username || "Trainee"}
              userId={traineeProfileRoute.id}
              viewerUserId={userId}
              avatarUrl=""
              player={null}
              setPlayer={ignoreProfileUpdate}
              profileType={activeProfileType}
              readOnly
              onBack={() => {
                setTraineeProfileRoute(null);
                setActivePage("team");
                window.history.replaceState({}, "", "/dashboard/team");
                window.scrollTo(0, 0);
              }}
              error={null}
              isEditStatsOpen={false}
              setIsEditStatsOpen={() => {}}
              setIsRenameOpen={() => {}}
            />
          );
        }
        return (
          <ProfilePage
            username={username}
            userId={userId}
            avatarUrl={avatarUrl}
            player={player}
            setPlayer={setPlayer}
            profile={activeProfile}
            profileType={activeProfileType}
            onSaveProfile={(changes) => {
              setProfiles((current) => ({
                ...current,
                [activeProfileType]: {
                  ...current[activeProfileType],
                  ...changes,
                },
              }));
            }}
            onRequestRename={() => setIsPresetRenameOpen(true)}
            error={error}
            isEditStatsOpen={isEditStatsOpen}
            setIsEditStatsOpen={setIsEditStatsOpen}
            setIsRenameOpen={setIsRenameOpen}
            skillLoadoutVersion={skillLoadoutVersion}
          />
        );
    }
  };

  const loadUnreadCount = async () => {
    try {
      const res = await fetch(
        `${BOT_API_BASE}/mailbox/${userId}?profile_type=${activeProfileType}`
      );

      const data = await res.json();
      const unread = data.filter((m) => !m.is_read).length;
      const previous = previousUnreadCount.current;
      setUnreadCount(unread);
      previousUnreadCount.current = unread;
      if (previous !== null && unread > previous && Notification.permission === "granted") {
        const notification = new Notification("UmaDnD — New mail", {
          body: `You have ${unread} unread message${unread === 1 ? "" : "s"}.`,
          icon: "/uma-icon.webp",
        });
        notification.onclick = () => {
          window.focus();
          setIsMailboxOpen(true);
          notification.close();
        };
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const entryPath = window.location.pathname.replace(/\/+$/, "") || "/";
    if (entryPath === "/" || entryPath === "/dashboard") {
      window.history.replaceState(
        {},
        "",
        `/dashboard/home${window.location.search}${window.location.hash}`
      );
    }

    const handlePopState = () => {
      setActivePage(getPageFromPath());
      setNewsRoute(getNewsRouteFromPath());
      setCharacterRoute(getCharacterRouteFromPath());
      setRaceRoute(getRaceRouteFromPath());
      setTraineeProfileRoute(getTraineeProfileRouteFromPath());
      setSystemTopic(getSystemTopicFromPath());
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  useEffect(() => {
    if (!userId) return;

    previousUnreadCount.current = null;
    loadUnreadCount();
  }, [activeProfileType, userId]);

  useVisiblePolling(loadUnreadCount, 60000, Boolean(userId));

  const enableNotifications = async () => {
    if (typeof Notification === "undefined") return;
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
  };

  const modals = (
    <>
      {isMailboxOpen && (
        <MailboxModal
          userId={userId}
          profileType={activeProfileType}
          onClose={() => {
            setIsMailboxOpen(false);
            loadUnreadCount();
          }}
          onMailChanged={loadUnreadCount}
          onOpenRegistration={(mail) => {
            setIsMailboxOpen(false);
            setIsEditStatsOpen(false);
            setIsRenameOpen(false);
            setIsPresetRenameOpen(false);
            window.dispatchEvent(new Event("uma:close-overlays"));
            setRegistrationMail(mail);
          }}
          onOpenInvitation={(mail) => {
            setIsMailboxOpen(false);
            setInvitationMail(mail);
          }}
        />
      )}

      {invitationMail && (
        <TeamInvitationDialog
          mail={invitationMail}
          userId={userId}
          theme={activeProfileType}
          onClose={() => setInvitationMail(null)}
          onResponded={async () => {
            await fetch(`${BOT_API_BASE}/mailbox/${invitationMail.id}/read`, { method: "POST" }).catch(() => {});
            setTeamRevision((value) => value + 1);
            await loadUnreadCount();
          }}
          onOpenTeam={() => {
            setInvitationMail(null);
            changePage("team");
          }}
        />
      )}

      {registrationMail && (
        <RaceRegistrationDialog
          mail={registrationMail}
          userId={userId}
          theme={activeProfileType}
          onClose={() => setRegistrationMail(null)}
          onCompleted={loadUnreadCount}
        />
      )}

      {isRenameOpen && (
        <RenameModal
          userId={userId}
          currentName={player?.username || username}
          onClose={() => setIsRenameOpen(false)}
          onSave={(newName) => {
            setPlayer((prev) => ({
              ...prev,
              username: newName,
            }));
            setIsRenameOpen(false);
          }}
        />
      )}

      {isPresetRenameOpen && (
        <RenameModal
          currentName={activeProfile?.name || ""}
          saveLocally
          onClose={() => setIsPresetRenameOpen(false)}
          onSave={(name) => {
            setProfiles((current) => ({
              ...current,
              [activeProfileType]: { ...current[activeProfileType], name },
            }));
            setIsPresetRenameOpen(false);
          }}
        />
      )}
    </>
  );

  const isDataBookPage = DATA_BOOK_PAGES.includes(activePage);
  const navPage = isDataBookPage || activePage === "race-replay" ? "chars"
    : activePage === "system-guide" ? "home"
    : activePage === "news-detail" ? "news"
    : activePage;

  return (
    <AppShell
      profileType={activeProfileType}
      topBar={
        <TopBar
          onHomeClick={() => changePage("home")}
          unreadCount={unreadCount}
          onMailClick={() => setIsMailboxOpen(true)}
          onLogout={onLogout}
          notificationPermission={notificationPermission}
          onEnableNotifications={enableNotifications}
          nav={<GameNav activePage={navPage} onChangePage={changePage} items={teamAccess.canOpen ? gameNavItems : gameNavItems.filter((item) => item.key !== "team")} />}
        />
      }
      modals={modals}
    >
      {isDataBookPage && <DataBooksTabs activePage={activePage} onChangePage={changePage} profileType={activeProfileType} />}
      <AnimatePresence mode="wait">
        <PageTransition key={activePage === "system-guide" ? `${activePage}/${systemTopic}` : activePage}>
          <Suspense fallback={<LazyLoadingFallback />}>
            {renderMiddlePage()}
          </Suspense>
        </PageTransition>
      </AnimatePresence>
    </AppShell>
  );
}
