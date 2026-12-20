// Cereora routes new game pages through its managed app. The plain Node
// server serves /draw directly. Keep the invitation code in the fragment.
export function drawInvite(origin,code){
  const entry=origin==="https://cereora.com"?"/cereora-runtime/draw":"/draw";
  return origin+entry+"#/draw/"+code;
}
