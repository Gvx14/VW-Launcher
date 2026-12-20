import { isValidElement, type ReactNode } from "react";

const THAI = /[\u0e00-\u0e7f]/;

/** True when any text inside the node tree holds Thai letters. */
export function hasThaiNode(node: ReactNode): boolean {
  if (node === null || node === undefined || typeof node === "boolean") return false;
  if (typeof node === "string" || typeof node === "number") return THAI.test(String(node));
  if (Array.isArray(node)) return node.some(hasThaiNode);
  if (isValidElement<{ children?: ReactNode }>(node)) return hasThaiNode(node.props.children);
  return false;
}
