import * as Notifications from 'expo-notifications';

/** Remove only local service reminders on sign-out; unrelated app alerts remain. */
export async function clearMaintenanceNotifications(){
  const scheduled=await Notifications.getAllScheduledNotificationsAsync().catch(()=>[]);
  for(const item of scheduled){
    if(String(item.content.data?.target_path||'').startsWith('/maintenance?'))
      await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(()=>undefined);
  }
  const presented=await Notifications.getPresentedNotificationsAsync().catch(()=>[]);
  for(const item of presented){
    if(String(item.request.content.data?.target_path||'').startsWith('/maintenance?'))
      await Notifications.dismissNotificationAsync(item.request.identifier).catch(()=>undefined);
  }
}
