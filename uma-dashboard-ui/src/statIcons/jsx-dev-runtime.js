import { Fragment, jsxDEV as baseJsxDEV } from "react/jsx-dev-runtime";
import { iconizeProps } from "./statText";

export { Fragment };
export const jsxDEV = (type, props, key, isStatic, source, self) => baseJsxDEV(type, iconizeProps(type, props), key, isStatic, source, self);
