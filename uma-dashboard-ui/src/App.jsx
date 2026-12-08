import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import LoginPage from "./pages/LoginPage";
import LazyLoadingFallback from "./components/LazyLoadingFallback";
import HorseshoeBackground from "./components/HorseshoeBackground";
import { getAccountRole, getPlayer, selectAccountRole } from "./api/playerApi";
import { APP_BASE_URL } from "./api/appConfig";
import { getDiscordAvatarUrl, resolveSessionAvatar } from "./utils/avatar";
import useModalScrollLock from "./hooks/useModalScrollLock";
import useUiDialogs from "./hooks/useUiDialogs";
import { Reveal } from "./components/ui";
import { StaggerContainer, StaggerItem } from "./components/AnimatedStagger";
import { ArrowRight, GraduationCap, ShieldAlert, Sparkles, Trophy, UsersRound } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { DEV_LOGIN_ROLE, DEV_USE_LOCAL_BACKEND, DEV_USE_MOCK, DEV_USER, buildDevPlayer, clearDevLogin, installDevWriteGuard } from "./services/devSession";

const APP_BASE = APP_BASE_URL;
const DashboardPage = lazy(() => import("./pages/DashboardPage"));

const ROLE_CHOICES = [
  {
    id: "trainee",
    title: "Umamusume",
    thaiTitle: "อุมะมุสุเมะ",
    subtitle: "นักวิ่งแห่ง Tracen Academy",
    detail: "สร้างโปรไฟล์นักวิ่ง อัป Stats เลือกสกิล และลงแข่งเพื่อสะสม Fans",
    banner: "/role_selection_banner/umamusumes_banner.webp",
    Icon: Trophy,
  },
  {
    id: "trainer",
    title: "Trainer",
    thaiTitle: "เทรนเนอร์",
    subtitle: "ผู้ฝึกสอนและผู้จัดการทีม",
    detail: "สร้างโปรไฟล์ผู้ฝึกสอน จัดทีม Umamusume และติดตาม Fans ของทีม",
    banner: "/role_selection_banner/trainers_banner.webp",
    Icon: GraduationCap,
  },
  {
    id: "npc",
    title: "NPC",
    thaiTitle: "ตัวละคร NPC",
    subtitle: "ตัวละครสำหรับโลก Roleplay",
    detail: "สร้างตัวละครประกอบ พร้อมชื่อและรูปโปรไฟล์สำหรับใช้งานในชุมชน",
    banner: "/role_selection_banner/NPCs_Banner.webp",
    Icon: UsersRound,
  },
];

function RoleSelection({ busy, error, onSelect }) {
  const [pendingRole, setPendingRole] = useState(null);
  const [holdProgress, setHoldProgress] = useState(0);
  const holdTimerRef = useRef(null);

  const clearHold = () => {
    if (holdTimerRef.current) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  useEffect(() => () => clearHold(), []);

  const cancelHold = () => {
    if (busy) return;
    clearHold();
    setHoldProgress(0);
  };

  const startHold = () => {
    if (busy || !pendingRole || holdTimerRef.current) return;

    const startedAt = Date.now();
    holdTimerRef.current = window.setInterval(() => {
      const progress = Math.min(((Date.now() - startedAt) / 2000) * 100, 100);
      setHoldProgress(progress);

      if (progress >= 100) {
        clearHold();
        void onSelect(pendingRole.id);
      }
    }, 25);
  };

  const closeConfirmation = () => {
    if (busy) return;
    clearHold();
    setHoldProgress(0);
    setPendingRole(null);
  };

  return (
    <main className="role-selection-page">
      <Reveal as="section" className="role-selection-card" aria-labelledby="role-selection-title">
        <div className="role-selection-heading">
          <span className="role-selection-crest"><Sparkles size={20} /></span>
          <div>
            {/* <span className="role-selection-kicker">Tracen Academy RP</span> */}
            <h1 id="role-selection-title">เลือกบทบาทของคุณ</h1>
          </div>
        </div>
        <p className="role-selection-intro">เลือกบทบาทที่ต้องการเล่น เพื่อเริ่มต้นสร้างข้อมูลโปรไฟล์ของคุณ</p>
        <StaggerContainer className="role-selection-grid">
          {ROLE_CHOICES.map((role) => {
            return (
              <StaggerItem as="button"
                key={role.id}
                type="button"
                className={`role-choice role-choice-${role.id}`}
                onClick={() => setPendingRole(role)}
                disabled={busy}
              >
                <span className="role-choice-banner" aria-hidden="true">
                  <img src={role.banner} alt="" />
                </span>
                <span className="role-choice-copy">
                  <strong>{role.title}</strong>
                  <b>{role.thaiTitle}</b>
                  <small>{role.subtitle}</small>
                  <span>{role.detail}</span>
                </span>
                <span className="role-choice-cta">เลือกบทบาทนี้ <ArrowRight size={17} /></span>
              </StaggerItem>
            );
          })}
        </StaggerContainer>
        <p className="role-selection-note">บทบาทจะถูกบันทึกถาวรกับบัญชี Discord นี้</p>
        {busy && <p className="role-selection-status">กำลังสร้างโปรไฟล์ของคุณ...</p>}
        {error && <p className="role-selection-error">{error}</p>}
      </Reveal>

      {pendingRole && (
        <div className="role-confirm-backdrop" role="presentation">
          <section
            className={`role-confirm-modal role-confirm-${pendingRole.id} profile-theme-${pendingRole.id}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="role-confirm-title"
          >
            <span className="role-confirm-icon"><pendingRole.Icon size={28} /></span>
            <span className="role-confirm-kicker">ยืนยันบทบาท</span>
            <h2 id="role-confirm-title">เลือกเป็น {pendingRole.thaiTitle}</h2>
            <p>
              เมื่อยืนยันแล้ว บทบาทนี้จะถูกผูกกับบัญชี Discord ของคุณ
              <strong> และไม่สามารถเปลี่ยนภายหลังได้</strong>
            </p>
            <div className="role-confirm-actions">
              <button type="button" className="role-confirm-back" onClick={closeConfirmation} disabled={busy}>
                ย้อนกลับ
              </button>
              <button
                type="button"
                className="role-confirm-hold"
                style={{ "--hold-progress": `${holdProgress}%` }}
                onPointerDown={(event) => {
                  if (event.button === 0) startHold();
                }}
                onPointerUp={cancelHold}
                onPointerLeave={cancelHold}
                onPointerCancel={cancelHold}
                onKeyDown={(event) => {
                  if (!event.repeat && (event.key === "Enter" || event.key === " ")) startHold();
                }}
                onKeyUp={cancelHold}
                disabled={busy}
              >
                <span>{holdProgress > 0 ? "กดค้างเพื่อยืนยัน..." : "กดค้าง 2 วินาทีเพื่อยืนยัน"}</span>
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function RoleUnavailable({ onLogout }) {
  return (
    <main className="role-selection-page">
      <Reveal as="section" className="role-selection-card role-unavailable" aria-labelledby="role-unavailable-title">
        <span className="role-selection-crest"><ShieldAlert size={22} /></span>
        <h1 id="role-unavailable-title">ยังไม่มียศ</h1>
        <p className="role-selection-intro">บัญชี Discord นี้ยังไม่มียศ Trainer, Umamusume หรือ NPC ในเซิร์ฟเวอร์</p>
        <p className="role-selection-note">หลังได้รับยศแล้ว ให้เข้าสู่ระบบ Discord ใหม่เพื่ออัปเดตบทบาทในเว็บ</p>
        <button type="button" className="role-unavailable-login" onClick={onLogout}>ออกจากระบบและเข้าสู่ระบบใหม่</button>
      </Reveal>
    </main>
  );
}

export default function App() {
  useModalScrollLock();
  useUiDialogs();

  const [showIntro, setShowIntro] = useState(true);
  const finishIntro = useCallback(() => setShowIntro(false), []);
  const [authLoading, setAuthLoading] = useState(!Capacitor.isNativePlatform() && !DEV_LOGIN_ROLE);
  const [loginError, setLoginError] = useState("");

  const [username, setUsername] = useState(DEV_LOGIN_ROLE ? DEV_USER.username : "");
  const [userId, setUserId] = useState(DEV_LOGIN_ROLE ? DEV_USER.id : "");
  const [avatarHash, setAvatarHash] = useState("");
  const [discordRole, setDiscordRole] = useState(DEV_USE_LOCAL_BACKEND ? DEV_LOGIN_ROLE : undefined);
  const [isDiscordRoleChecked, setIsDiscordRoleChecked] = useState(DEV_USE_LOCAL_BACKEND);

  const [player, setPlayer] = useState(DEV_USE_MOCK ? buildDevPlayer() : null);
  const [accountRole, setAccountRole] = useState(DEV_USE_MOCK ? DEV_LOGIN_ROLE : null);
  const [isRoleLoading, setIsRoleLoading] = useState(false);
  const [isRoleSaving, setIsRoleSaving] = useState(false);
  const [roleError, setRoleError] = useState("");
  const [statsSummary, setStatsSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (DEV_LOGIN_ROLE) {
      installDevWriteGuard(); // no-op unless the mock (remote-backend) mode is active
      return undefined;
    }
    const query = new URLSearchParams(window.location.search);
    setLoginError(query.get("login_error") || "");

    const queryUsername = query.get("username");
    const queryUserId = query.get("id");
    const queryAvatarHash = query.get("avatar");
    const hasQueryDiscordRole = query.has("discord_role");
    const queryDiscordRole = query.get("discord_role");

    if (Capacitor.isNativePlatform() && queryUsername && queryUserId) {
      setUsername(queryUsername);
      setUserId(queryUserId);
      setAvatarHash(queryAvatarHash || "");
      setDiscordRole(queryDiscordRole || null);
      setIsDiscordRoleChecked(hasQueryDiscordRole);

      window.history.replaceState({}, document.title, "/dashboard/home");
      return;
    }

    if (Capacitor.isNativePlatform()) return;

    let cancelled = false;
    fetch(`${APP_BASE}/api/auth/me`, { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Not authenticated");
        return response.json();
      })
      .then((user) => {
        if (cancelled) return;
        setUsername(user.username);
        setUserId(user.id);
        setAvatarHash(user.avatar || "");
        setDiscordRole(user.discord_role || null);
        setIsDiscordRoleChecked(Boolean(user.discord_role_checked));
      })
      .catch(() => {
        if (!cancelled) {
          setUsername("");
          setUserId("");
          setAvatarHash("");
          setDiscordRole(undefined);
          setIsDiscordRoleChecked(false);
        }
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (DEV_USE_MOCK || !username || !userId) return;

    let cancelled = false;
    setIsRoleLoading(true);
    setRoleError("");
    if (isDiscordRoleChecked && !discordRole) {
      setAccountRole(null);
      setIsRoleLoading(false);
      return undefined;
    }

    if (isDiscordRoleChecked) {
      selectAccountRole({ userId, username, role: discordRole })
        .then((result) => {
          if (!cancelled) setAccountRole(result.role);
        })
        .catch((err) => {
          if (!cancelled) setRoleError(String(err.message || err));
        })
        .finally(() => {
          if (!cancelled) setIsRoleLoading(false);
        });

      return () => {
        cancelled = true;
      };
    }

    getAccountRole(userId)
      .then((data) => {
        if (!cancelled) setAccountRole(data.role || null);
      })
      .catch((err) => {
        if (!cancelled) setRoleError(String(err.message || err));
      })
      .finally(() => {
        if (!cancelled) setIsRoleLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [discordRole, isDiscordRoleChecked, userId, username]);

  useEffect(() => {
    if (DEV_USE_MOCK || !username || !userId || !["trainee", "trainer"].includes(accountRole)) return;

    const cacheKey = `player:${userId}`;
    const cached = sessionStorage.getItem(cacheKey);

    if (cached) {
      try {
        setPlayer(JSON.parse(cached));
      } catch {
        sessionStorage.removeItem(cacheKey);
      }
    }

    const loadPlayer = async () => {
      try {
        setLoading(true);
        setError("");

        const data = await getPlayer(userId, username);
        setPlayer(data);
        sessionStorage.setItem(cacheKey, JSON.stringify(data));
      } catch (err) {
        console.error("PLAYER LOAD ERROR:", err);

        setError(
          `USERNAME: ${username}\n` +
          `USER ID: ${userId}\n\n` +
          `ERROR: ${String(err)}`
        );
      } finally {
        setLoading(false);
      }
    };

    const loadStats = async () => {
      try {
        const res = await fetch(`${APP_BASE}/api/bot-stats/`);
        if (!res.ok) return;

        const data = await res.json();
        setStatsSummary(data);
      } catch (err) {
        console.error("STATS LOAD ERROR:", err);

        setError(
          `STATS API ERROR\n\n` +
          `URL: ${APP_BASE}/api/bot-stats\n\n` +
          `ERROR: ${String(err)}`
        );
      }
    };

    loadPlayer();
    loadStats();
  }, [accountRole, username, userId]);

  useEffect(() => {
    if (!userId || !player) return;
    sessionStorage.setItem(`player:${userId}`, JSON.stringify(player));
  }, [player, userId]);

  const discordAvatarUrl = useMemo(
    () => getDiscordAvatarUrl(userId, avatarHash),
    [avatarHash, userId]
  );

  const avatarUrl = useMemo(
    () => resolveSessionAvatar({ player, discordAvatarUrl }),
    [discordAvatarUrl, player]
  );

  useEffect(() => {
    if (!userId) return;
    console.info("[avatar] resolved session avatar", {
      userId,
      profile_image_url: player?.profile_image_url || "",
      discord_avatar_url: discordAvatarUrl || "",
      final_img_src: avatarUrl || "",
    });
  }, [avatarUrl, discordAvatarUrl, player?.profile_image_url, userId]);

  const handleLogout = async () => {
    clearDevLogin();
    sessionStorage.removeItem(`player:${userId}`);

    setUsername("");
    setUserId("");
    setAvatarHash("");
    setDiscordRole(undefined);
    setIsDiscordRoleChecked(false);
    setPlayer(null);
    setAccountRole(null);

    if (!Capacitor.isNativePlatform()) {
      try {
        await fetch(`${APP_BASE}/api/auth/logout`, {
          method: "POST",
          credentials: "include",
          cache: "no-store",
        });
      } catch (err) {
        console.warn("Could not clear the server session before logout.", err);
      }
    }
    window.location.href = "/";
  };

  const handleRoleSelection = async (role) => {
    try {
      setIsRoleSaving(true);
      setRoleError("");
      const result = await selectAccountRole({ userId, username, role });
      localStorage.removeItem(`uma:profile-presets:${userId}`);
      sessionStorage.removeItem(`player:${userId}`);
      setAccountRole(result.role);
      if (result.player) {
        setPlayer(result.player);
        sessionStorage.setItem(`player:${userId}`, JSON.stringify(result.player));
      }
    } catch (err) {
      setRoleError(String(err.message || err));
    } finally {
      setIsRoleSaving(false);
    }
  };

  const pageContent = authLoading ? (
    <LazyLoadingFallback key="auth-loading" fullScreen />
  ) : !username ? (
    <LoginPage key="login" appBase={APP_BASE} loginError={loginError} />
  ) : isRoleLoading ? (
    <LazyLoadingFallback key="role-loading" fullScreen />
  ) : isDiscordRoleChecked && !discordRole ? (
    <RoleUnavailable onLogout={handleLogout} />
  ) : !accountRole ? (
    <RoleSelection busy={isRoleSaving} error={roleError} onSelect={handleRoleSelection} />
  ) : (
    <Suspense fallback={<LazyLoadingFallback fullScreen />}>
      <DashboardPage
        key="dashboard"
        username={username}
        userId={userId}
        avatarUrl={avatarUrl}
        player={player}
        setPlayer={setPlayer}
        accountRole={accountRole}
        statsSummary={statsSummary}
        showRaw={showRaw}
        setShowRaw={setShowRaw}
        error={error}
        loading={loading}
        onLogout={handleLogout}
      />
    </Suspense>
  );

  return (
    <>
      <HorseshoeBackground />

      <AnimatePresence mode="wait">{pageContent}</AnimatePresence>

      {showIntro && (
        <LazyLoadingFallback fullScreen onFinished={finishIntro} />
      )}
    </>
  );
}
