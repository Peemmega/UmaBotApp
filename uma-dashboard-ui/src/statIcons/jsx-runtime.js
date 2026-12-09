import { Fragment, jsx as baseJsx, jsxs as baseJsxs } from "react/jsx-runtime";
import { iconizeProps } from "./statText";

/* Drop-in JSX runtime: files opt in with `@jsxImportSource @stat-icons` and get stat names in text turned into icons. */
export { Fragment };
export const jsx = (type, props, key) => baseJsx(type, iconizeProps(type, props), key);
export const jsxs = (type, props, key) => baseJsxs(type, iconizeProps(type, props), key);
