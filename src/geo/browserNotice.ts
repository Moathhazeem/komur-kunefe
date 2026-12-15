const preference = 'komur_geo_device_notices_v2';
export function deviceNoticesEnabled() {
  try { return typeof Notification !== 'undefined' && Notification.permission === 'granted' && localStorage.getItem(preference) === 'yes'; } catch { return false; }
}
export function disableDeviceNotices() { try { localStorage.removeItem(preference); } catch {} }
export async function enableDeviceNotices() {
  if (!window.isSecureContext || !('Notification' in window) || !('serviceWorker' in navigator)) return false;
  try {
    // Invoked directly by a user gesture, not when location permission is granted.
    if (await Notification.requestPermission() !== 'granted') return false;
    const registration = await navigator.serviceWorker.register('/komur-geo-sw.js', {scope:'/geo-notifications/'});
    if (!registration) return false;
    localStorage.setItem(preference,'yes');
    return true;
  } catch { return false; }
}
export async function showDeviceNotice(title:string, body:string, tag:string) {
  if (!deviceNoticesEnabled()) return false;
  try {
    const registration = await navigator.serviceWorker.getRegistration('/geo-notifications/');
    if (!registration?.active || !deviceNoticesEnabled()) return false;
    await registration.showNotification(title,{body,tag:'komur-geo-'+tag});
    return true;
  } catch { return false; }
}
