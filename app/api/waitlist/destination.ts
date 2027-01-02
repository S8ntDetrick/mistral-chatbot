export function destination(profile: {signup_campaign:string|null;guide_downloaded_at:string|null}) {
  if (profile.signup_campaign === "join") return "/welcome";
  if (profile.signup_campaign === "guide" && !profile.guide_downloaded_at) return "/guide/download";
  return "/start/welcome";
}
