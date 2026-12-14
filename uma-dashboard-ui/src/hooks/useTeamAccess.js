import { useEffect, useState } from "react";
import { getMyTrainer } from "../api/teamApi";

/* Who may open the team page: a trainer (their own team) or a trainee who has a trainer.
   `refreshKey` re-checks, e.g. after the mailbox closes on an accepted invitation. */
export default function useTeamAccess(userId, role, refreshKey) {
  const [trainee, setTrainee] = useState({ userId: "", trainerId: "", trainer: null });

  useEffect(() => {
    if (role !== "trainee" || !userId) return undefined;
    const controller = new AbortController();
    getMyTrainer(userId, controller.signal)
      .then((data) => setTrainee({ userId, trainerId: String(data.trainer?.user_id || ""), trainer: data.trainer || null }))
      .catch((error) => {
        if (error.name !== "AbortError") setTrainee({ userId, trainerId: "", trainer: null });
      });
    return () => controller.abort();
  }, [userId, role, refreshKey]);

  if (role === "trainer") return { trainerId: String(userId || ""), canOpen: Boolean(userId), checking: false };
  if (role !== "trainee") return { trainerId: "", canOpen: false, checking: false };
  const checked = trainee.userId === userId;
  return { trainerId: checked ? trainee.trainerId : "", trainer: checked ? trainee.trainer : null, canOpen: checked && Boolean(trainee.trainerId), checking: !checked };
}
