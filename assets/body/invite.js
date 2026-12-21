export function bodyInvite(origin, code) {
  const path = origin === "https://cereora.com" ? "/cereora-runtime/body" : "/body";
  return origin + path + "#/body/" + code;
}
