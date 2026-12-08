import { createContext, useContext } from "react";

/* The learner's own profile picture, used to mark "you" on the training lane maps. Empty means use the style's mob portrait. */
export const TrainingAvatarContext = createContext("");
export const useTrainingAvatar = () => useContext(TrainingAvatarContext);
