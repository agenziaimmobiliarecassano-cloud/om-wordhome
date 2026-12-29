const net=require('net');
function cleanIp(v){let s=String(v||'').trim();if(s.startsWith('::ffff:'))s=s.slice(7);return net.isIP(s)?s:''}
// On Render, Cloudflare/Render supplies the real visitor address in
// cf-connecting-ip. X-Forwarded-For can contain client-supplied values and
// is never used. Outside Render, cf-connecting-ip is not trusted either.
function clientIp(req){
 const remote=cleanIp(req&&req.socket&&req.socket.remoteAddress);
 const trustRender=process.env.RENDER==='true'||process.env.OM_TRUST_RENDER_PROXY==='1';
 if(!trustRender)return remote;
 return cleanIp(req&&req.headers&&req.headers['cf-connecting-ip'])||remote;
}
function rateLimitIp(req){
 const ip=clientIp(req);
 if(net.isIP(ip)!==6)return ip;
 let parts=ip.toLowerCase().split('::');
 let groups;
 if(parts.length===2){
  const left=parts[0]?parts[0].split(':'):[],right=parts[1]?parts[1].split(':'):[];
  const expand=a=>a.flatMap(g=>g.includes('.')?(()=>{const o=g.split('.').map(Number);return[((o[0]<<8)|o[1]).toString(16),((o[2]<<8)|o[3]).toString(16)]})():[g]);
  const l=expand(left),r=expand(right);
  groups=[...l,...Array(8-l.length-r.length).fill('0'),...r];
 }else{
  groups=ip.toLowerCase().split(':').flatMap(g=>g.includes('.')?(()=>{const o=g.split('.').map(Number);return[((o[0]<<8)|o[1]).toString(16),((o[2]<<8)|o[3]).toString(16)]})():[g]);
 }
 return groups.slice(0,4).map(g=>parseInt(g||'0',16).toString(16)).join(':')+'::/64';
}
module.exports={clientIp,cleanIp,rateLimitIp};
