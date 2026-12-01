import { useEffect, useState } from "react";

/** 读取当前 hash 路由（去掉开头 #），静态部署友好。 */
export function useHashRoute(): string {
  const [route, setRoute] = useState(() => window.location.hash.replace(/^#/, "") || "/");

  useEffect(() => {
    const onChange = () => setRoute(window.location.hash.replace(/^#/, "") || "/");
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return route;
}

/** 跳转 hash 路由。 */
export function navigate(hash: string) {
  window.location.hash = hash;
}
