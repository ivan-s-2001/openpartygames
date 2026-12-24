import { AVATARS } from "@opg/protocol";
import { Avatar, type PuppetAction } from "@opg/ui";
/** One of the original animated felt puppets, with the same identity as the lobby. */
export function Doll({slot, ghost=false, action="idle"}:{slot:number;ghost?:boolean;action?:PuppetAction}) {
 const avatar=AVATARS[slot%AVATARS.length]??AVATARS[0];
 return <div className="opg-midnight-doll" data-ghost={ghost?"":undefined}><Avatar id={avatar} size={100} puppetAction={action} style={{width:"100%",height:"100%"}}/></div>;
}
