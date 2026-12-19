(()=>{try{
 const ID='G-HT87R0363B';
 window.omLoadGA4=function(){
  try{
   if(window.__omGA4Loaded)return;
   if(localStorage.getItem('omCookieChoice')!=='analytics')return;
   if(navigator.doNotTrack==='1'||window.doNotTrack==='1')return;
   window.__omGA4Loaded=true;
   window.dataLayer=window.dataLayer||[];
   window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};
   window.gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});
   window.gtag('js',new Date());
   window.gtag('config',ID,{anonymize_ip:true,allow_google_signals:false,allow_ad_personalization_signals:false});
   const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(ID);document.head.appendChild(s);
  }catch(e){}
 };
 window.omLoadGA4();
}catch(e){}})();
