export function destination(profile: {signup_campaign:string|null}) {
  if (profile.signup_campaign === "coin") return "/coin/welcome";
  if (profile.signup_campaign === "join") return "/welcome";
  if (profile.signup_campaign === "guide") return "/guide/download";
  return "/start/welcome";
}
